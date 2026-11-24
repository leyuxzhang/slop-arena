# Project plan: "Slop Arena", ranking the most AI-looking web UIs

Working title only. Other ideas: *Le Slop d'Or*, *Dégradé Violet*, *AI or Die*.

**Concept.** Users see two website screenshots side by side and click the one that looks
*more horribly AI-generated*. Every click is a vote. The votes produce a leaderboard on the
home page. Each leaderboard entry opens a detail page.

---

## 1. Getting the screenshots

### 1.1 What counts as an "AI-looking" UI
We need a shared definition, both for picking candidates and for adding fun tags on
detail pages:

- Purple-to-blue gradients, gradient-coloured headline text, glowing blobs on dark backgrounds
- A centred hero with a pill badge ("✨ Nouveau : propulsé par l'IA")
- Emojis used as icons (🚀 ⚡ ✨), or the same line-icon set everywhere
- Three identical rounded "feature cards" in a grid, plus a fake pricing table
- Buzzword copy: *révolutionnez, boostez, en quelques clics, seamless, unleash, empower*
- Testimonials with AI-generated faces, "Trusted by 10,000+ teams" with no logos
- Default component-library look (shadcn/ui + Tailwind + the Inter font), untouched

### 1.2 Where candidates come from (France first)

**Step A: find sites with real but modest traffic.**
Google publishes the **Chrome UX Report (CrUX)**, which lists every website that enough real
Chrome users visit. It is broken down **by country** and gives each site a popularity
*bucket* (top 1k, 5k, 10k, 50k, 100k, 500k, 1M). The open-source project
[`zakird/crux-top-lists`](https://github.com/zakird/crux-top-lists) republishes these lists as
plain CSV files, so we can download them without a Google Cloud account.

- Being in CrUX at all means the site has **consistent visitors**.
- Keeping only sites ranked **between ~50k and 1M in France** removes the famous ones.

**Step B: keep the ones that look AI-built.**
A small Python script downloads only the homepage HTML of those sites (politely: slow rate,
honours `robots.txt`) and gives each one an "AI-look score" from simple signals:

| Signal | Examples (to confirm on real pages) |
|---|---|
| AI site-builder fingerprints | Lovable (`gpteng.co` script, `data-lov-*` attributes), Bolt, v0, Base44, Framer AI, Hostinger AI builder (`zyrosite`), Wix AI |
| Generic stack fingerprints | Tailwind classes + shadcn/ui patterns + Inter font |
| Copy | Buzzword count (FR and EN), emoji count in headings |

**Step C: extra sources that are easy to search by hand**
- Search engines: `site:lovable.app`, `site:vercel.app`, `site:netlify.app`, `site:framer.website` combined with French words (*"propulsé par l'IA"*, *"en quelques clics"*)
- Launch sites: Product Hunt, BetaList, Indie Hackers, Reddit (r/SideProject, r/vibecoding, r/france)
- Later: a **"Submit a horror"** form on our own site (moderated). This becomes the main source once people play.

**Step D: AI pre-screen, then a human final pick.**
A vision model (e.g. Claude) rates each candidate screenshot from 1 to 10 for "AI-ness" and
suggests tags. You make the final pick in a simple review folder. Target **60–100 UIs** for
launch, because fewer than that makes the game repetitive.

### 1.3 Taking the screenshots
A Python script using **Playwright**, a library that drives a real, invisible Chrome browser:
- Viewport 1440×900 (desktop). Captures the first screen only, which is what people judge.
- Clicks *"Tout refuser"* / *"Continuer sans accepter"* on cookie banners automatically, since nearly every French site has one.
- Waits for fonts and animations to settle, then saves a **WebP** image (~150 KB) and a small thumbnail.
- Writes a `sites.json` with URL, name, country, category, date captured and tags.

### 1.4 Legal and ethics (France)
- Mocking a company's site could be called *dénigrement* (commercial disparagement). Keep the tone clearly humorous, judge **design only**, never claim facts about the business.
- Blur any personal data (faces of real people, names, phone numbers).
- Add a visible **"Remove my site"** contact or form and honour requests quickly.
- Prefer small companies and products. Avoid sites of private individuals (personal portfolios, CVs).

---

## 2. Website architecture

```
 Browser (React app)
   │  ① "give me a pair"   ② "I vote left"   ③ "give me the leaderboard"
   ▼
 Cloudflare Worker  (small API written with Hono, a tiny web framework)
   │                         │
   ▼                         ▼
 D1 database (SQLite)      R2 storage (the screenshot images)
 sites, votes, ratings
```

### 2.1 Pages
| Page | Content |
|---|---|
| `/` Home | Leaderboard (rank, thumbnail, name, score, number of votes) plus a big **Play** button |
| `/play` | One pair at a time, 10 pairs per session, plus "Both are awful (tie)" and "Skip" buttons. Ends with a fun recap ("you agree with the crowd 70% of the time") |
| `/ui/:id` | Full screenshot, score history, win rate, tags ("gradient violet", "emoji abuse"), link to the live site |
| `/submit` (v2) | Suggest a URL, goes to a moderation queue |

### 2.2 Data (database tables)
- **sites**: id, name, url, country, category, image_key, thumb_key, tags, rating, votes_count, wins_count, active
- **votes**: id, session_id, left_id, right_id, result (left / right / tie), created_at, ip_hash
- The **votes table is the source of truth**. Ratings can always be recomputed from it.

### 2.3 Ranking algorithm
- **v1, Elo**: after each vote the winner gains points and the loser loses some, more when the result is surprising. Simple and live.
- **v2, Bradley-Terry**: every 15 minutes a scheduled job refits a Bradley-Terry model on all votes (the approach LMSYS Chatbot Arena moved to). It is order-independent and gives confidence intervals. Show ± ranges, and mark items with fewer than ~30 votes as "provisional".
- **Pair selection (active sampling)**: ~70% of pairs match items with close ratings or high uncertainty (most informative), ~30% are random or new items (exploration). Never repeat a pair within a session.

### 2.4 Anti-abuse (light, appropriate for a joke site)
- Anonymous session id stored in the browser. No account, no tracking cookies, so **no cookie banner needed** under CNIL rules.
- Rate limit per session and per hashed IP. Ignore duplicate votes on the same pair.
- **Cloudflare Turnstile** (free, invisible CAPTCHA alternative) if bots show up.

### 2.5 Tech stack summary
| Piece | Choice | Why |
|---|---|---|
| Frontend | React + Vite + TypeScript + Tailwind | The stack AI coding assistants write most reliably. Huge ecosystem. (Ironically, we must avoid making *our* site look AI-made.) |
| Backend | Hono on Cloudflare Workers | Tiny, fast, same language (TypeScript) as the frontend, no server to manage |
| Database | Cloudflare D1 (SQLite) | Plain SQL, free tier far above our needs |
| Images | Cloudflare R2 | 10 GB free and **no bandwidth fees**, which matters for an image-heavy site |
| Scraping / screenshots | Python + Playwright + httpx | You already know Python. This runs on your laptop, not on the website |
| Code hosting | GitHub | Version history, and Cloudflare deploys automatically from it |

---

## 3. Serving the website

### 3.1 Local testing (free, your laptop)
`npm run dev` starts the whole site locally. Cloudflare's tooling (Wrangler) simulates
D1 and R2 on your machine, so nothing goes online.

### 3.2 Free online testing
- Cloudflare free plan gives a public URL like `slop-arena.<you>.workers.dev`.
- Connect the GitHub repo so every `git push` redeploys automatically. Each branch gets its own **preview URL** to share with friends before going "live".
- Free limits (verify current numbers at setup): ~100k API requests/day, D1 5 GB, R2 10 GB with free egress. That is enough for thousands of daily players.

### 3.3 Cheap production later
| Item | Cost |
|---|---|
| Own domain (`.fr` or `.com`) via OVH, Gandi or Cloudflare Registrar | ~€8–15 / year |
| Cloudflare Workers Paid, only if free limits are exceeded | $5 / month |
| Claude API for pre-screening candidates (one-off batches) | a few € |

**Alternatives considered:**
- *Vercel + Supabase*: Vercel's free plan is non-commercial only, and Supabase pauses idle free projects.
- *A VPS (Hetzner/OVH, ~€4/month)*: cheap but you'd manage a Linux server yourself.
- *Netlify*: fine for static sites, weaker for the database part.

---

## 4. Roadmap
1. **Setup**: GitHub + Cloudflare accounts, install Node.js and Python.
2. **Data**: download the CrUX FR list, filter, score, screenshot, hand-pick 60–100 UIs.
3. **Site v1**: home leaderboard, play page, detail page, Elo, running locally.
4. **Deploy** to `workers.dev` and test with friends.
5. **v2**: domain, Turnstile, Bradley-Terry job, submission form, share images for social media.

## 5. Open decisions for you
- Show the site's real name and link, or anonymise ("a SaaS for dentists, Lyon")? Real names are funnier, anonymised is safer.
- Site language: French, English, or both?
- Desktop screenshots only, or also mobile?
