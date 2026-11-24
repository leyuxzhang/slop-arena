# Slop Arena

A game that ranks the most "AI-looking" website designs: players see two screenshots
and pick the one that looks more horribly AI-made. See [PLAN.md](PLAN.md) for the full plan.

Current state:
- **Screenshot pipeline** (`pipeline/`): done. 95 hand-picked sites.
- **Website** (`web/`): v1 online (ranking, game with rounds, site pages, reports, English/French).

---

## Screenshot pipeline

Four small Python scripts, run in order. Each one reads the previous one's output
from `pipeline/data/`. That folder is not meant for Git: it holds downloaded data and images.

| Step | Script | What it does | Output |
|---|---|---|---|
| 1 | `01_fetch_crux.py` | Downloads Google's list of sites French Chrome users visit (CrUX), keeps the "known but not famous" ones (rank 50k–1M), picks a random sample | `data/candidates.csv` |
| 2 | `02_score_homepages.py` | Downloads each homepage's HTML (one request per site, robots.txt respected) and computes an **AI-look score** | `data/scores.jsonl` |
| 3 | `03_screenshot.py` | Opens the 100 best-scoring sites in an invisible Chrome, refuses cookie banners, closes promo/newsletter popups, saves screenshots | `data/shots/<site>/hero.webp`, `thumb.webp`, `full.webp` |
| 4 | `04_build_review.py` | Builds a review page where you keep or reject each site, rename it and add tags | `data/review.html` → you export `selection.json` |
| 5 | `05_export_to_web.py` | Copies the kept sites' screenshots into the website and writes the database content | `web/public/shots/`, `web/seed/sites.sql` |

### One-time setup (already done on this machine)
```powershell
python -m venv .venv
.venv\Scripts\python -m pip install httpx selectolax playwright pillow
.venv\Scripts\python -m playwright install chromium
```
`.venv` is a private Python environment for this project, so these libraries
don't mix with your other Python projects (same idea as a conda env).

### Running it
```powershell
.venv\Scripts\python pipeline\01_fetch_crux.py --sample 8000
```
```powershell
.venv\Scripts\python pipeline\02_score_homepages.py
```
```powershell
.venv\Scripts\python pipeline\03_screenshot.py --top 100 --min-score 3
```
```powershell
.venv\Scripts\python pipeline\04_build_review.py
```
Then open `pipeline\data\review.html` in your browser. It shows the 100 best-scoring sites
(change with `--top`). Older screenshots of sites that are now blocked or below the score bar are hidden.

Rough timings: step 2 runs at about 15 sites/s (8,000 sites ≈ 10 min). Step 3 takes about 8 s per site
with 4 in parallel (100 sites ≈ 4 min). Any site that takes over 90 s is marked `timeout` and replaced
by the next-best site, so you still end up with 100 screenshots. Use `--redo` to retry everything.
Steps 2 and 3 are **resumable**: if you stop them (Ctrl+C), rerunning continues where they stopped.
Growing the sample (e.g. `--sample 8000` after `--sample 2000`) keeps the same first sites, so only new ones are fetched.

### Adding sites by hand
Put URLs in `pipeline/manual_urls.txt` (one per line). They are always scored and
screenshotted, whatever their score. Test one site quickly with:
```powershell
.venv\Scripts\python pipeline\03_screenshot.py --url https://exemple.fr
```

### How the AI-look score works
Each homepage is checked for signals in two groups. Every signal is saved separately
in `scores.jsonl` so the weights can be tuned later.

**Design signals (core score)**
- **AI site-builder traces**: Lovable, v0, Bolt, Base44, Mixo, Durable (+3 to +5), Hostinger AI / Framer / 10Web (+2)
- **Empty app shell built with Vite** (+2): the typical output of AI app builders
- **Default "AI" styling** in Tailwind classes: gradient text, purple-to-blue gradients, blur effects, shadcn/ui

**Secondary signals**: the Inter font, Lucide icons, emojis in headings, buzzwords ("révolutionnez",
"en quelques clics", "seamless"...). These are common on any modern site, so **they only count when
at least one design signal is present**. Before this rule, many ordinary small-business sites passed on wording alone.

**Blocked sites** get a score of 0 and are never screenshotted: adult, gambling and piracy content,
detected from the page text (the `blocked` field says why). This also catches hacked sites stuffed with casino spam.

On the 2,000-site run, about 1.3% of sites scored ≥ 3 and 0.4% scored ≥ 5.

**Known limits:** the score finds *candidates*, not verdicts. Sites made with AI builders don't always
look bad, and many AI-looking sites leave no trace in their HTML. That's why step 4 is a human review.
A possible later upgrade: have a vision model (e.g. Claude) pre-rate the screenshots.

### What to reject during review
- Piracy, adult or gambling sites, and anything showing copyrighted posters or content
- Sites whose screenshot shows a real person's face prominently (or plan to blur it)
- Personal sites of private individuals. Prefer businesses, products and associations.
- Broken screenshots (blank page, error page, a cookie banner that slipped through)

---

## Website (`web/`)

### Run it on your computer
One-time: Node.js is installed in `%LOCALAPPDATA%\Programs\nodejs` (portable version, no admin rights needed)
and added to your PATH. Open a **new** terminal so it is picked up. Then, in `web\`:
```powershell
npm install
```
```powershell
npm run db:migrate:local
```
```powershell
npm run db:seed:local
```
```powershell
npm run dev
```
Then open the address it prints (usually http://localhost:5173). The local database lives in
`web\.wrangler\` and is separate from the real one online.

**Changing the set of sites**: review again, export `selection.json`, run `pipeline\05_export_to_web.py`,
then `npm run db:seed:local`. Existing sites keep their votes. Sites you dropped are hidden, not deleted.

### How it is built (and why)
| Piece | What it is | Why this choice |
|---|---|---|
| **React + Vite + TypeScript** (`src/`) | The pages you see. React builds the interface from small components, Vite is the build tool, TypeScript is JavaScript with types (catches mistakes before running). | The most common setup today, so AI assistants write it well and help is easy to find. |
| **Tailwind** (`src/index.css`) | Styling written as short class names directly in the page code. | Fast to change. Shared styles (buttons, cards, pills, gradient text) are defined once in `index.css`. |
| **The look** | Deliberately "vibe-coded AI startup": Inter font, Lucide icons, purple-to-pink gradients, glow, glass header, emoji headings, light/dark mode. | It's part of the joke: our own detector would flag this site. The font is bundled with the site (no Google Fonts call), so there's still no third-party request. |
| **Hono on Cloudflare Workers** (`worker/`) | The API: picks pairs, records votes, serves the ranking. A "Worker" is a small program Cloudflare runs close to each visitor, without a server to manage. | Free tier is generous (100k requests/day), and the same code runs locally and online. |
| **D1** (`migrations/`) | Cloudflare's SQLite database: tables `sites`, `votes`, `reports`. | Plain SQL, free tier (5 GB), lives next to the Worker. |
| **Screenshots as static files** (`public/shots/`) | The images are shipped with the website itself. | 95 sites ≈ 33 MB, well under the limits. Cloudflare's file storage (R2) only becomes useful with thousands of sites. |

**Languages**: the site exists in English and French. All texts are in `web/src/i18n.tsx` (one block per language).
The language follows the visitor's browser on the first visit and can be switched with the FR/EN button in the header.
To change a wording, edit it there. TypeScript refuses to build if a text exists in one language but not the other.

One Worker serves everything: `/api/...` goes to our code, every other address (pages, images) is a plain file.

### How the game works
- **Rating (Elo, `worker/elo.ts`)**: every site starts at 1500. The site you pick gains points and the other loses the same
  amount; beating a highly-ranked site is worth more. Every vote is stored, so ratings can be recomputed later with a better
  model (Bradley-Terry) without losing anything.
- **Choosing pairs (`worker/pairs.ts`)**: the first site is one with few votes so far; its opponent is a site with a
  similar rating 70% of the time, a random one 30% of the time. Close matches teach us the most.
- **Anti-cheat (`worker/ticket.ts`)**: each pair comes with a signed "ticket"; a vote is only counted with a valid, unused
  ticket for that exact pair, and each anonymous player is limited to 40 votes per minute.
- **Privacy**: no accounts, no cookies, no analytics. The browser keeps a random id in localStorage for rate limiting only.
  No cookie banner is needed.
- **Takedowns**: each site page has a "Report this site" form. Reports go to the `reports` table. To check them and hide a site:
```powershell
npx wrangler d1 execute slop-arena --remote --command "SELECT r.created_at, s.slug, r.reason, r.note FROM reports r JOIN sites s ON s.id = r.site_id ORDER BY r.id DESC"
```
```powershell
npx wrangler d1 execute slop-arena --remote --command "UPDATE sites SET hidden = 1 WHERE slug = 'example-fr'"
```
(Use `--local` instead of `--remote` for the copy on your computer.)

### Online version
Live at **https://slop-arena.38bg.workers.dev** (Cloudflare free plan, database in Western Europe).

**Publishing an update** after changing the code, from `web\`:
```powershell
npm run deploy
```
**Changing the set of sites online**: run `pipeline\05_export_to_web.py`, then `npm run deploy` (new screenshots) and `npm run db:seed:remote` (database).

The online database is separate from the local one: votes cast on your computer never go online.
The vote-signing secret (`VOTE_SECRET`) is stored only on Cloudflare. To replace it: `npx wrangler secret put VOTE_SECRET`.

Later: put the code on GitHub and connect it in the Cloudflare dashboard so every push deploys automatically,
and add your own domain (~€10/year) to replace the workers.dev address.
