"""Step 3: take screenshots of the best-scoring sites with a real (invisible) Chrome.

For each site it saves, in data/shots/<slug>/:
    hero.webp   first screen, 1440x900: what players see in the game
    thumb.webp  480px-wide thumbnail for the leaderboard
    full.webp   the whole page (capped height) for the detail page

Cookie banners: it first tries to click "refuse" buttons ("Tout refuser",
"Continuer sans accepter"...). If none is found, it hides the banners of the
common consent tools with CSS. It never clicks "accept".

Usage:
    python pipeline/03_screenshot.py                       # top 150 by score + manual URLs
    python pipeline/03_screenshot.py --top 50 --min-score 4
    python pipeline/03_screenshot.py --url https://exemple.fr   # one site, for testing
    python pipeline/03_screenshot.py --redo                # retake existing screenshots
"""
from __future__ import annotations

import argparse
import asyncio
import io
import re
import shutil
from datetime import datetime, timezone

from PIL import Image
from playwright.async_api import Page, async_playwright

from common import (SCORES_FILE, SHOTS_DIR, SHOTS_INDEX, USER_AGENT, append_jsonl,
                    ensure_dirs, read_jsonl, read_manual_urls, slugify)

VIEWPORT = {"width": 1440, "height": 900}
FULL_PAGE_MAX_HEIGHT = 6000
THUMB_WIDTH = 480
SITE_TIMEOUT_S = 90

# Buttons that refuse cookies (FR first, then EN). Matched as whole button text.
REFUSE_TEXTS = [
    "tout refuser", "refuser tout", "refuser", "je refuse", "refuser et fermer",
    "tout rejeter", "rejeter tout", "rejeter", "refuser les cookies", "refuser les cookies optionnels",
    "continuer sans accepter", "continuer sans accepter →", "non merci",
    "uniquement les cookies nécessaires", "cookies nécessaires uniquement",
    "reject all", "reject", "decline", "decline all", "only necessary", "necessary only",
]
REFUSE_RE = re.compile(r"^\s*(" + "|".join(re.escape(t) for t in REFUSE_TEXTS) + r")\s*$", re.I)

# Containers of the consent tools common in France, hidden if no refuse button worked.
HIDE_BANNERS_CSS = """
#didomi-host, .didomi-popup-container, #axeptio_overlay, #axeptio_main_button,
#tarteaucitronRoot, #tarteaucitronAlertBig, #onetrust-consent-sdk, #CybotCookiebotDialog,
#usercentrics-root, #cmpwrapper, .sd-cmp, #sd-cmp, #cookie-law-info-bar, .cky-consent-container,
#cmplz-cookiebanner-container, .cmplz-cookiebanner, #iubenda-cs-banner, .qc-cmp2-container,
#gdpr-cookie-message, .cookie-banner, .cookie-consent, #cookie-banner, #cookie-consent,
[aria-label*="cookie" i][role="dialog"], [id*="cookie" i][class*="banner" i]
{ display: none !important; visibility: hidden !important; }
html, body { overflow: auto !important; }
"""


async def refuse_cookies(page: Page) -> str:
    """Try to click a 'refuse' button in the page or its iframes. Returns what happened."""
    for frame in page.frames:
        try:
            buttons = frame.get_by_role("button", name=REFUSE_RE)
            if await buttons.count() == 0:
                buttons = frame.locator("a, span[role=button], div[role=button]").filter(has_text=REFUSE_RE)
            if await buttons.count() > 0:
                await buttons.first.click(timeout=2000)
                await page.wait_for_timeout(800)
                return "refused"
        except Exception:
            continue
    await page.add_style_tag(content=HIDE_BANNERS_CSS)
    # Generic fallback: hide any fixed/sticky box that talks about cookies.
    hidden = await page.evaluate(r"""() => {
        let n = 0;
        for (const el of document.querySelectorAll('body *')) {
            const pos = getComputedStyle(el).position;
            if (pos !== 'fixed' && pos !== 'sticky') continue;
            const t = (el.innerText || '').slice(0, 3000);
            if (t.length < 3000 && /cookie|traceur|consentement|confidentialit/i.test(t)) {
                el.style.setProperty('display', 'none', 'important'); n++;
            }
        }
        return n;
    }""")
    return f"hidden_css+{hidden}"


CLOSE_BUTTON_SELECTORS = ", ".join([
    '[aria-label*="close" i]', '[aria-label*="fermer" i]', '[title*="fermer" i]', '[title*="close" i]',
    '[class*="close" i]:not(html):not(body)', '[class*="dismiss" i]',
    'button:text-is("×")', 'button:text-is("✕")', 'button:text-is("X")',
    'button:text-is("Non merci")', 'button:text-is("No thanks")', 'a:text-is("Non merci")',
])

# Hides what is left: dialogs, big fixed boxes with a form or promo wording, and
# the dark/blurred backdrops behind them. Never touches the page's top bar.
HIDE_POPUPS_JS = r"""() => {
    const vw = innerWidth, vh = innerHeight, hidden = [];
    const promo = /newsletter|inscri|abonn|subscribe|sign up|offre|offert|cadeau|gift|code promo|discount|réduction|%\s*(off|de)|bienvenue|welcome|discord|notification/i;
    const hide = el => { el.style.setProperty('display', 'none', 'important'); hidden.push(el.tagName); };
    for (const el of document.querySelectorAll('body *')) {
        const cs = getComputedStyle(el);
        if (cs.position !== 'fixed' || cs.display === 'none' || cs.visibility === 'hidden') continue;
        const r = el.getBoundingClientRect();
        const area = (Math.min(r.right, vw) - Math.max(r.left, 0)) * (Math.min(r.bottom, vh) - Math.max(r.top, 0)) / (vw * vh);
        if (area <= 0) continue;
        const isTopBar = r.top <= 1 && r.height < 160;
        if (isTopBar) continue;
        const isDialog = el.matches('[role=dialog], [aria-modal=true], dialog[open]');
        const text = (el.innerText || '').slice(0, 2000);
        const isPromoBox = area > 0.08 && area < 0.9 && (el.querySelector('input[type=email], input[type=text], form') || promo.test(text));
        const bg = cs.backgroundColor.match(/rgba?\(([^)]+)\)/);
        const alpha = bg ? (bg[1].split(',')[3] ?? '1') * 1 : 0;
        const isBackdrop = area > 0.85 && text.trim().length < 40 && !el.querySelector('img, video, canvas')
            && ((alpha > 0.05 && alpha < 0.95) || cs.backdropFilter !== 'none');
        if (isDialog || isPromoBox || isBackdrop) hide(el);
    }
    document.documentElement.style.setProperty('overflow', 'auto', 'important');
    document.body.style.setProperty('overflow', 'auto', 'important');
    return hidden.length;
}"""


async def dismiss_popups(page: Page) -> str:
    """Close newsletter / promo / welcome popups: Escape key, then close buttons, then hide."""
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(400)
    clicked = 0
    buttons = page.locator(CLOSE_BUTTON_SELECTORS)
    for i in range(min(await buttons.count(), 8)):
        b = buttons.nth(i)
        try:
            if not await b.is_visible():
                continue
            box = await b.bounding_box()
            # small button inside a fixed popup only: avoids clicking real page links
            in_fixed = await b.evaluate("el => { for (let e = el; e; e = e.parentElement) if (getComputedStyle(e).position === 'fixed') return true; return false; }")
            if box and box["width"] < 120 and box["height"] < 120 and in_fixed:
                await b.click(timeout=1500)
                clicked += 1
                await page.wait_for_timeout(400)
        except Exception:
            continue
    hidden = await page.evaluate(HIDE_POPUPS_JS)
    return f"closed{clicked}+hidden{hidden}"


async def settle(page: Page) -> None:
    """Let fonts load and entrance animations finish (AI sites love fade-ins)."""
    try:
        await page.wait_for_load_state("networkidle", timeout=8000)
    except Exception:
        pass
    await page.evaluate("document.fonts && document.fonts.ready")
    await page.wait_for_timeout(2500)


async def trigger_scroll_animations(page: Page) -> None:
    """Scroll down then back up so scroll-triggered content appears in the full-page shot."""
    await page.evaluate("""async () => {
        const step = window.innerHeight * 0.8;
        const max = Math.min(document.body.scrollHeight, %d);
        for (let y = 0; y < max; y += step) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 250)); }
        window.scrollTo(0, 0);
    }""" % FULL_PAGE_MAX_HEIGHT)
    await page.wait_for_timeout(1200)


def save_webp(png: bytes, path, quality: int, width: int | None = None, max_height: int | None = None) -> None:
    img = Image.open(io.BytesIO(png)).convert("RGB")
    if max_height and img.height > max_height:
        img = img.crop((0, 0, img.width, max_height))
    if width and img.width > width:
        img = img.resize((width, round(img.height * width / img.width)), Image.LANCZOS)
    img.save(path, "WEBP", quality=quality, method=6)


async def shoot(browser, site: dict) -> dict:
    url = site["final_url"] if site.get("final_url") else site["origin"]
    slug = slugify(site["origin"])
    out_dir = SHOTS_DIR / slug
    record = {"slug": slug, "origin": site["origin"], "url": url, "score": site.get("score"),
              "rank": site.get("rank"), "country": site.get("country"),
              "captured_at": datetime.now(timezone.utc).isoformat(timespec="seconds")}
    ctx = await browser.new_context(viewport=VIEWPORT, device_scale_factor=1, locale="fr-FR",
                                    timezone_id="Europe/Paris", user_agent=USER_AGENT + " Chrome/131")
    page = await ctx.new_page()
    try:
        resp = await page.goto(url, wait_until="load", timeout=30000)
        if resp and resp.status >= 400:
            return {**record, "status": f"http_{resp.status}"}
        await settle(page)
        record["cookies"] = await refuse_cookies(page)
        await settle(page)
        record["popups"] = await dismiss_popups(page)
        await page.wait_for_timeout(600)
        record["title"] = (await page.title())[:200]
        record["final_url"] = page.url

        out_dir.mkdir(parents=True, exist_ok=True)
        hero = await page.screenshot(type="png")
        save_webp(hero, out_dir / "hero.webp", quality=82)
        save_webp(hero, out_dir / "thumb.webp", quality=75, width=THUMB_WIDTH)

        await trigger_scroll_animations(page)
        height = await page.evaluate("document.documentElement.scrollHeight")
        clip = {"x": 0, "y": 0, "width": VIEWPORT["width"], "height": min(max(height, 1), FULL_PAGE_MAX_HEIGHT)}
        full = await page.screenshot(type="png", full_page=True, clip=clip, timeout=30000)
        save_webp(full, out_dir / "full.webp", quality=72, max_height=FULL_PAGE_MAX_HEIGHT)
        record["status"] = "ok"
    except Exception as e:
        record["status"] = f"error:{type(e).__name__}:{str(e)[:120]}"
    finally:
        await ctx.close()
    return record


async def run(sites: list[dict], concurrency: int) -> None:
    sem = asyncio.Semaphore(concurrency)
    async with async_playwright() as pw:
        browser = await pw.chromium.launch()

        async def worker(i, site):
            async with sem:
                try:  # hard limit so one misbehaving site can't block the whole run
                    rec = await asyncio.wait_for(shoot(browser, site), timeout=SITE_TIMEOUT_S)
                except asyncio.TimeoutError:
                    rec = {"slug": slugify(site["origin"]), "origin": site["origin"], "status": "timeout"}
            append_jsonl(SHOTS_INDEX, [rec])
            print(f"  [{i + 1}/{len(sites)}] {rec['status']:<12} {site['origin']}", flush=True)

        await asyncio.gather(*(worker(i, s) for i, s in enumerate(sites)))
        await browser.close()


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--top", type=int, default=100,
                   help="make sure the N best-scoring sites are captured (sites that failed before are replaced)")
    p.add_argument("--min-score", type=float, default=3.0)
    p.add_argument("--url", action="append", help="screenshot this URL only (repeatable)")
    p.add_argument("--concurrency", type=int, default=4)
    p.add_argument("--redo", action="store_true", help="retake sites already captured")
    args = p.parse_args()
    ensure_dirs()

    latest: dict[str, str] = {}  # origin -> status of its most recent attempt
    for r in read_jsonl(SHOTS_INDEX):
        latest[r["origin"]] = r.get("status", "")
    ok = {o for o, st in latest.items() if st == "ok"}
    failed = {o for o, st in latest.items() if st != "ok"}

    if args.url:
        sites = [{"origin": u.rstrip("/"), "manual": True} for u in args.url]
        if not args.redo:
            sites = [s for s in sites if s["origin"] not in ok]
    else:
        scored = [r for r in read_jsonl(SCORES_FILE) if "score" in r]
        manual = {u for u in read_manual_urls()}
        picked = [r for r in scored if r.get("manual") or r["origin"] in manual]
        ranked = sorted((r for r in scored if r not in picked and r["score"] >= args.min_score
                         and not r.get("blocked")), key=lambda r: r["score"], reverse=True)
        if args.redo:
            auto = ranked[: args.top]
        else:
            # Walk down the ranking until we have `top` sites captured (or to capture).
            # Sites that failed before (timeouts...) are skipped and replaced by the next ones.
            auto, have = [], 0
            for r in ranked:
                if have >= args.top:
                    break
                if r["origin"] in failed:
                    continue
                have += 1
                if r["origin"] not in ok:
                    auto.append(r)
            picked = [r for r in picked if r["origin"] not in ok]
        sites = picked + auto

    if args.redo:
        for s in sites:
            shutil.rmtree(SHOTS_DIR / slugify(s["origin"]), ignore_errors=True)

    print(f"Taking screenshots of {len(sites)} sites")
    if sites:
        asyncio.run(run(sites, args.concurrency))


if __name__ == "__main__":
    main()
