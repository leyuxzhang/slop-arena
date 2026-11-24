"""Step 2: download each candidate's homepage HTML (one request per site, robots.txt
respected) and compute an "AI-look score" from simple, explainable signals.

Every signal is also saved as a separate feature in scores.jsonl, so you can
re-weight them later (or train a small classifier once you have labels).

The script is resumable: stop it any time (Ctrl+C) and rerun, done sites are skipped.

Usage:
    python pipeline/02_score_homepages.py                 # all candidates + manual_urls.txt
    python pipeline/02_score_homepages.py --limit 500     # quick trial
"""
from __future__ import annotations

import argparse
import asyncio
import csv
import re
import time
from urllib.robotparser import RobotFileParser

import httpx
from selectolax.lexbor import LexborHTMLParser as HTMLParser

from common import (CANDIDATES_FILE, SCORES_FILE, USER_AGENT, append_jsonl,
                    ensure_dirs, read_jsonl, read_manual_urls)

MAX_BYTES = 2_000_000

# --- Signals -----------------------------------------------------------------
# Fingerprints left in the HTML by site builders. Weight = how strongly it implies
# "AI-generated". Patterns are matched on lowercased HTML. Some are best guesses:
# check them against real pages and adjust.
BUILDERS: dict[str, tuple[float, list[str]]] = {
    "lovable":   (5, [r"cdn\.gpteng\.co", r"gptengineer", r"lovable generated project",
                      r"data-lov-", r"lovable\.dev", r"\.lovable\.app"]),
    "v0":        (5, [r'name="generator" content="v0', r"\bv0\.dev\b", r"\bv0\.app\b"]),
    # (?<![a-z]) avoids Wix's internal "thunderbolt.new..." flags
    "bolt":      (5, [r"(?<![a-z])bolt\.new\b", r"\.bolt\.host"]),
    # Wix (Base44's owner) lists ".base44.com" in its own scripts, so only match hosted apps
    "base44":    (5, [r"\.base44\.app", r"cdn\.base44"]),
    "mixo":      (4, [r"mixo\.io"]),
    "durable":   (4, [r"durable\.co"]),
    "replit":    (3, [r"\.replit\.app"]),
    "hostinger": (2, [r"zyrosite", r"zyro\.com", r"hostinger website builder"]),
    "10web":     (2, [r"10web"]),
    "framer":    (2, [r'name="generator" content="framer', r"framerusercontent\.com"]),
    "wix":       (0, [r'name="generator" content="wix']),       # recorded, not scored
    "webflow":   (0, [r'name="generator" content="webflow']),
    "wordpress": (0, [r'name="generator" content="wordpress']),
}

# Tailwind class patterns typical of default AI output.
STYLE_SIGNALS: dict[str, tuple[float, str]] = {
    "gradient_text":   (2.0, r"bg-clip-text[^\"']*text-transparent|text-transparent[^\"']*bg-clip-text"),
    "purple_gradient": (1.5, r"from-(?:purple|violet|indigo|fuchsia|pink)-\d+[^\"']*to-(?:blue|purple|pink|cyan|indigo|violet)-\d+"),
    "any_gradient":    (0.5, r"bg-gradient-to-[trbl]{1,2}\b"),
    "backdrop_blur":   (0.5, r"backdrop-blur"),
    "inter_font":      (0.5, r"family=inter\b|font-family:\s*['\"]?inter\b|/inter[-_]"),
    "lucide_icons":    (0.5, r"lucide"),
    "shadcn_vars":     (0.5, r"--radius:|hsl\(var\(--primary\)\)|data-radix-"),
}

BUZZWORDS = [
    # French
    "révolutionn", "boostez", "propulsé par l'ia", "propulsée par l'ia", "grâce à l'ia",
    "en quelques clics", "sans effort", "simplifiez", "transformez", "libérez",
    "nouvelle génération", "tout-en-un", "en un clin d'œil", "passez au niveau supérieur",
    "solution innovante", "expérience unique", "sans prise de tête", "en toute simplicité",
    # English
    "revolutioniz", "seamless", "unleash", "empower", "supercharge", "effortless",
    "next-gen", "ai-powered", "game-changer", "game changer", "elevate your",
    "unlock the", "streamline", "cutting-edge", "transform your", "in seconds",
    "all-in-one", "built for the future",
]

EMOJI_RE = re.compile("[\U0001F300-\U0001FAFF☀-➿⭐✨]")
VITE_SPA_RE = re.compile(r'<div id="(?:root|app)">\s*</div>.*?/assets/index-[\w-]+\.js', re.S)


# Sites we never want in the game. A site is blocked when its text contains at least
# `min_hits` different terms of a category (regexes, matched on lowercased visible text).
# \b = word boundary, so "porn" doesn't match "Pornic" (a French town) or Romanian "pornire".
BLOCKLIST: dict[str, tuple[int, list[str]]] = {
    "adult": (1, [r"\bporn\b", r"\bporno\b", r"pornhub", r"\bhentai\b", r"\bnsfw\b", "成人",
                  r"contenu pour adultes", r"adult content", r"\bcamgirls?\b", r"escort girls?\b",
                  r"onlyfans", r"\bmym\.fans\b", r"порно"]),
    # "xxx" is also used as a placeholder ("tél : 06 xx xx..."), so it needs a second term
    "adult_weak": (2, [r"\bxxx\b", r"\bsexy\b", r"\bnudes?\b", r"\bmilf\b", r"\bsex\b", r"\bsexe\b", r"\b18\+"]),
    # 2 hits needed: "casino" alone is also a French supermarket chain
    "gambling": (2, ["casino", "machines à sous", "slot machine", "slots", "jackpot", "paris sportifs",
                     "sportsbook", "betting", "bookmaker", "nhà cái", "cá cược", "nổ hũ", "bahis",
                     "free spins", "tours gratuits", "roulette en ligne", "poker en ligne",
                     "букмекер", "ставки", "казино", "apuestas", "scommesse", "zakłady"]),
    "piracy": (1, [r"\b(?:watch|stream)\b[^.]{0,40}\bfree\b", "free movies", "watch free", "streaming gratuit", "film complet gratuit",
                   "manga online free", "read manga", "scan vf", "scans vf", "raw scans", "123movies",
                   # not bare "torrent": it's also the French word for a mountain stream
                   "torrent download", "télécharger torrent", "torrents gratuits", "mod apk", "regarder gratuitement", "voir film gratuit"]),
}

# Signals that are common on *any* modern site: they only count when the page
# also shows a real "AI design" signal (builder trace, Vite shell or strong style).
WEAK_STYLE = {"inter_font", "lucide_icons"}


def blocked_reason(text: str) -> str | None:
    for category, (min_hits, terms) in BLOCKLIST.items():
        hits = [t for t in terms if re.search(t, text)]
        if len(hits) >= min_hits:
            return f"{category}: {', '.join(hits[:3])}"
    return None


def extract_features(html: str) -> dict:
    low = html.lower()
    feats: dict = {"builders": [], "style": [], "buzzwords": []}
    core = 0.0      # design / builder evidence
    secondary = 0.0  # fonts, icons, emojis, wording

    for name, (weight, patterns) in BUILDERS.items():
        if any(re.search(p, low) for p in patterns):
            feats["builders"].append(name)
            core += weight

    feats["vite_spa"] = bool(VITE_SPA_RE.search(low))
    if feats["vite_spa"]:
        core += 2  # empty shell + Vite bundle: the default output of most AI app builders

    for name, (weight, pattern) in STYLE_SIGNALS.items():
        if re.search(pattern, low):
            feats["style"].append(name)
            if name in WEAK_STYLE:
                secondary += weight
            else:
                core += weight

    tree = HTMLParser(html)
    tree.strip_tags(["script", "style", "noscript", "template", "svg"])  # keep only visible text
    title = tree.css_first("title")
    feats["title"] = title.text(strip=True)[:200] if title else ""
    desc = tree.css_first('meta[name="description"]')
    feats["description"] = (desc.attributes.get("content") or "")[:300] if desc else ""
    html_tag = tree.css_first("html")
    feats["lang"] = (html_tag.attributes.get("lang") or "") if html_tag else ""

    headings = " ".join(n.text(strip=True) for n in tree.css("h1, h2, h3"))
    emoji_count = len(EMOJI_RE.findall(headings))
    feats["heading_emojis"] = emoji_count
    secondary += min(emoji_count, 3) * 1.0

    body = tree.body.text(separator=" ", strip=True) if tree.body else ""
    text = f"{feats['title']} {feats['description']} {headings} {body[:20000]}".lower()
    feats["buzzwords"] = [w for w in BUZZWORDS if w in text]
    secondary += min(len(feats["buzzwords"]), 4) * 0.5

    feats["text_chars"] = len(body)
    feats["core_score"] = round(core, 2)
    feats["secondary_score"] = round(secondary, 2)
    feats["score"] = round(core + (secondary if core > 0 else 0), 2)
    feats["blocked"] = blocked_reason(text)
    if feats["blocked"]:
        feats["score"] = 0.0
    return feats


# --- Fetching ----------------------------------------------------------------
async def robots_allows(client: httpx.AsyncClient, origin: str) -> bool:
    try:
        r = await client.get(f"{origin}/robots.txt", timeout=8)
    except httpx.HTTPError:
        return True  # no reachable robots.txt = no restriction
    if r.status_code >= 400:
        return True
    rp = RobotFileParser()
    rp.parse(r.text.splitlines())
    return rp.can_fetch("SlopArenaBot", f"{origin}/")


async def process(client: httpx.AsyncClient, row: dict) -> dict:
    origin = row["origin"]
    out = {"origin": origin, "rank": row.get("rank"), "country": row.get("country"),
           "manual": row.get("manual", False)}
    try:
        if not await robots_allows(client, origin):
            return {**out, "status": "robots_disallow"}
        async with client.stream("GET", origin + "/") as r:
            ctype = r.headers.get("content-type", "")
            if "html" not in ctype:
                return {**out, "status": f"not_html:{ctype[:40]}"}
            chunks, size = [], 0
            async for chunk in r.aiter_bytes():
                chunks.append(chunk)
                size += len(chunk)
                if size > MAX_BYTES:
                    break
            html = b"".join(chunks).decode(r.encoding or "utf-8", errors="replace")
            out.update(status=r.status_code, final_url=str(r.url))
        if out["status"] >= 400:
            return out
        out.update(extract_features(html))
    except Exception as e:  # network errors, bad certificates, broken HTML...
        out["status"] = f"error:{type(e).__name__}"
    return out


async def run(rows: list[dict], concurrency: int) -> None:
    sem = asyncio.Semaphore(concurrency)
    limits = httpx.Limits(max_connections=concurrency * 2)
    headers = {"User-Agent": USER_AGENT, "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.5"}
    done = scored = 0
    start = time.time()
    async with httpx.AsyncClient(headers=headers, follow_redirects=True, timeout=12, limits=limits) as client:

        async def worker(row):
            nonlocal done, scored
            async with sem:
                res = await process(client, row)
            append_jsonl(SCORES_FILE, [res])
            done += 1
            scored += "score" in res
            if done % 200 == 0 or done == len(rows):
                rate = done / max(time.time() - start, 1e-6)
                print(f"  {done:,}/{len(rows):,} done ({scored:,} scored) - {rate:.1f} sites/s", flush=True)

        await asyncio.gather(*(worker(r) for r in rows))


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--limit", type=int, default=0, help="only process the first N candidates")
    p.add_argument("--concurrency", type=int, default=40)
    p.add_argument("--show", type=int, default=25, help="print the N best scores at the end")
    args = p.parse_args()
    ensure_dirs()

    rows = [{"origin": u, "manual": True} for u in read_manual_urls()]
    if CANDIDATES_FILE.exists():
        with CANDIDATES_FILE.open(encoding="utf-8") as f:
            crux = list(csv.DictReader(f))
        rows += crux[: args.limit] if args.limit else crux
    elif not rows:
        raise SystemExit("No candidates yet: run 01_fetch_crux.py or fill manual_urls.txt")

    already = {r["origin"] for r in read_jsonl(SCORES_FILE)}
    todo = [r for r in rows if r["origin"] not in already]
    print(f"{len(rows):,} candidates, {len(already):,} already done, {len(todo):,} to fetch")
    if todo:
        asyncio.run(run(todo, args.concurrency))

    results = [r for r in read_jsonl(SCORES_FILE) if "score" in r]
    results.sort(key=lambda r: r["score"], reverse=True)
    print(f"\nTop {args.show} by AI-look score:")
    for r in results[: args.show]:
        tags = ",".join(r["builders"] + r["style"] + (["vite_spa"] if r["vite_spa"] else []))
        print(f"  {r['score']:5.1f}  {r['origin']:<45} {tags}")


if __name__ == "__main__":
    main()
