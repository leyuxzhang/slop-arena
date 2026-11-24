"""Step 4: build a local review page (data/review.html) to hand-pick the final UIs.

Open the page in your browser, click "Keep" on the ones that look gloriously
AI-made, optionally fix the display name and add tags, then press
"Export selection": it downloads selection.json. Put that file in
pipeline/data/. It is the input for seeding the website later.

Your choices are remembered in the browser while you review (you can close
the tab and come back).

Usage:
    python pipeline/04_build_review.py
"""
from __future__ import annotations

import argparse
import html
import json

from common import REVIEW_FILE, SCORES_FILE, SHOTS_INDEX, read_jsonl, read_manual_urls

PAGE = """<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>Slop Arena - review</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  :root { --bg:#111; --card:#1c1c1c; --fg:#eee; --muted:#999; --keep:#2e7d32; --rej:#555; }
  body { margin:0; font:14px/1.4 system-ui, sans-serif; background:var(--bg); color:var(--fg); }
  header { position:sticky; top:0; background:#000; padding:12px 16px; display:flex; gap:16px;
           align-items:center; z-index:2; flex-wrap:wrap; }
  header b { font-size:16px; }
  button { cursor:pointer; border:0; border-radius:6px; padding:6px 12px; font:inherit; }
  .grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(320px, 1fr)); gap:16px; padding:16px; }
  .card { background:var(--card); border-radius:10px; overflow:hidden; border:3px solid transparent; }
  .card.keep { border-color:var(--keep); }
  .card.reject { opacity:.35; }
  .card img { width:100%; display:block; aspect-ratio:16/10; object-fit:cover; object-position:top; background:#222; }
  .meta { padding:10px; display:grid; gap:6px; }
  .meta a { color:#8ab4f8; word-break:break-all; }
  .feat { color:var(--muted); font-size:12px; }
  .row { display:flex; gap:6px; }
  input { width:100%; box-sizing:border-box; background:#000; color:var(--fg); border:1px solid #333;
          border-radius:4px; padding:4px 6px; font:inherit; }
  .k { background:var(--keep); color:#fff; } .r { background:var(--rej); color:#fff; }
  select { background:#000; color:var(--fg); border:1px solid #333; border-radius:4px; padding:4px; }
</style></head><body>
<header>
  <b>Slop Arena - review</b>
  <span id="count"></span>
  <label>Show <select id="filter"><option value="all">all</option><option value="todo">not reviewed</option>
    <option value="keep">kept</option><option value="reject">rejected</option></select></label>
  <button class="k" id="export">Export selection</button>
</header>
<div class="grid" id="grid"></div>
<script>
const SITES = __DATA__;
const KEY = "slop-review-v1";
let state = {};
try { state = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} };
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

function render() {
  const f = document.getElementById("filter").value;
  const grid = document.getElementById("grid");
  grid.innerHTML = "";
  for (const s of SITES) {
    const st = state[s.slug] || {};
    const decision = st.decision || "todo";
    if (f !== "all" && f !== decision) continue;
    const card = document.createElement("div");
    card.className = "card " + (decision === "todo" ? "" : decision);
    card.innerHTML = `
      <a href="shots/${s.slug}/full.webp" target="_blank"><img loading="lazy" src="shots/${s.slug}/thumb.webp"></a>
      <div class="meta">
        <div><b>${s.score ?? "manual"}</b> &middot; <a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.origin)}</a></div>
        <div class="feat">${esc(s.signals)}</div>
        <input placeholder="Display name" value="${esc(st.name ?? s.title)}" data-f="name">
        <input placeholder="Tags: gradient violet, emoji abuse..." value="${esc(st.tags ?? "")}" data-f="tags">
        <div class="row"><button class="k">Keep</button><button class="r">Reject</button></div>
      </div>`;
    card.querySelector(".k").onclick = () => { state[s.slug] = {...st, decision: "keep"}; save(); render(); };
    card.querySelector(".r").onclick = () => { state[s.slug] = {...st, decision: "reject"}; save(); render(); };
    card.querySelectorAll("input").forEach(inp => inp.onchange = () => {
      state[s.slug] = {...(state[s.slug] || {}), [inp.dataset.f]: inp.value}; save();
    });
    grid.appendChild(card);
  }
  const kept = SITES.filter(s => state[s.slug]?.decision === "keep").length;
  const seen = SITES.filter(s => state[s.slug]?.decision).length;
  document.getElementById("count").textContent = `${kept} kept / ${seen} reviewed / ${SITES.length} total`;
}

document.getElementById("filter").onchange = render;
document.getElementById("export").onclick = () => {
  const out = SITES.filter(s => state[s.slug]?.decision === "keep").map(s => ({
    slug: s.slug, url: s.url, origin: s.origin, country: s.country, crux_rank: s.rank,
    ai_score: s.score, name: state[s.slug].name || s.title,
    tags: (state[s.slug].tags || "").split(",").map(t => t.trim()).filter(Boolean),
    captured_at: s.captured_at,
  }));
  const blob = new Blob([JSON.stringify(out, null, 2)], {type: "application/json"});
  const a = Object.assign(document.createElement("a"), {href: URL.createObjectURL(blob), download: "selection.json"});
  a.click();
};
render();
</script></body></html>
"""


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--min-score", type=float, default=3.0,
                   help="hide screenshots whose current score is below this (manual URLs always shown)")
    p.add_argument("--top", type=int, default=100, help="show only the N best-scoring sites (0 = all)")
    args = p.parse_args()

    features = {r["origin"]: r for r in read_jsonl(SCORES_FILE)}
    manual = set(read_manual_urls())
    shots: dict[str, dict] = {}
    for r in read_jsonl(SHOTS_INDEX):
        if r.get("status") == "ok":
            shots[r["slug"]] = r  # latest capture wins

    sites, skipped = [], 0
    for s in shots.values():
        f = features.get(s["origin"], {})
        is_manual = s["origin"] in manual or f.get("manual")
        # scores may have changed since the screenshot was taken: use the current ones
        if not is_manual and (f.get("blocked") or f.get("score", 0) < args.min_score):
            skipped += 1
            continue
        s["score"] = f.get("score", s.get("score"))
        signals = f.get("builders", []) + f.get("style", []) + (["vite_spa"] if f.get("vite_spa") else [])
        signals += [f"emoji x{f['heading_emojis']}"] if f.get("heading_emojis") else []
        signals += [f'"{w}"' for w in f.get("buzzwords", [])]
        sites.append({**s, "title": html.unescape(s.get("title", "")), "signals": " · ".join(signals)})
    sites.sort(key=lambda s: (s.get("score") is not None, s.get("score") or 0), reverse=True)
    if args.top:
        manual_sites = [s for s in sites if s["origin"] in manual]
        auto_sites = [s for s in sites if s["origin"] not in manual]
        skipped += max(len(auto_sites) - args.top, 0)
        sites = manual_sites + auto_sites[: args.top]

    data = json.dumps(sites, ensure_ascii=False).replace("</", "<\\/")
    REVIEW_FILE.write_text(PAGE.replace("__DATA__", data), encoding="utf-8")
    print(f"Review page with {len(sites)} sites -> {REVIEW_FILE}  ({skipped} older screenshots hidden: score too low or blocked)")


if __name__ == "__main__":
    main()
