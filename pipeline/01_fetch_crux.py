"""Step 1: download the list of websites French Chrome users actually visit,
keep the "known but not famous" ones, and save a random sample as candidates.

Source: Chrome UX Report (CrUX), republished as CSV by github.com/zakird/crux-top-lists.
Each row is `origin,rank` where rank is a popularity bucket: 1000, 5000, 10000,
50000, 100000, 500000, 1000000 (= "in the top N for this country").

Usage:
    python pipeline/01_fetch_crux.py                      # defaults
    python pipeline/01_fetch_crux.py --sample 5000 --min-rank 100000
"""
from __future__ import annotations

import argparse
import csv
import gzip
import io
import json
import random
import urllib.request

from common import CANDIDATES_FILE, USER_AGENT, ensure_dirs, host_of

API = "https://api.github.com/repos/zakird/crux-top-lists/contents/data/country/{cc}"

# Sites we never want: public services, banks, adult/gambling.
# (Login/API subdomains are already removed by is_homepage_like.)
EXCLUDED_SUFFIXES = (".gouv.fr", ".gov", ".edu", ".ac.fr", ".bank", ".banque")
EXCLUDED_SUBSTRINGS = ("porn", "xxx", "escort", "casino", "hentai")
EXCLUDED_TOKENS = {"sex", "bet", "adult", "cam", "cams", "poker", "intranet", "extranet"}


def latest_snapshot_url(country: str) -> str:
    req = urllib.request.Request(API.format(cc=country), headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=30) as r:
        files = json.load(r)
    csvs = sorted((f for f in files if f["name"].endswith(".csv.gz")), key=lambda f: f["name"])
    if not csvs:
        raise SystemExit(f"No snapshot found for country '{country}'")
    print(f"Latest snapshot for {country.upper()}: {csvs[-1]['name']}")
    return csvs[-1]["download_url"]


def is_homepage_like(host: str) -> bool:
    """Keep `site.fr` and `www.site.fr`, drop deep subdomains like `espace-client.site.fr`."""
    labels = host.split(".")
    if labels[0] == "www":
        labels = labels[1:]
    return len(labels) == 2


def keep(host: str) -> bool:
    if not host or not is_homepage_like(host):
        return False
    if host.endswith(EXCLUDED_SUFFIXES):
        return False
    name = host.removeprefix("www.").split(".")[0]   # "mon-site" in mon-site.fr
    if any(s in name for s in EXCLUDED_SUBSTRINGS):
        return False
    return not (set(name.split("-")) & EXCLUDED_TOKENS)


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--country", default="fr", help="2-letter country code (default: fr)")
    p.add_argument("--min-rank", type=int, default=50_000, help="drop sites more popular than this bucket")
    p.add_argument("--max-rank", type=int, default=1_000_000)
    p.add_argument("--sample", type=int, default=20_000, help="how many random sites to keep (0 = all)")
    p.add_argument("--seed", type=int, default=42)
    args = p.parse_args()

    ensure_dirs()
    url = latest_snapshot_url(args.country)
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=120) as r:
        raw = r.read()

    rows, seen = [], set()
    with gzip.open(io.BytesIO(raw), "rt", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            rank = int(row["rank"])
            # rank is the bucket's upper bound: 100000 means "top 50k-100k"
            if not (args.min_rank < rank <= args.max_rank):
                continue
            host = host_of(row["origin"])
            if not keep(host) or host.removeprefix("www.") in seen:
                continue
            seen.add(host.removeprefix("www."))
            rows.append({"origin": row["origin"], "rank": rank, "country": args.country})

    print(f"{len(rows):,} sites in rank buckets ({args.min_rank:,}, {args.max_rank:,}] after filtering")
    random.Random(args.seed).shuffle(rows)
    if args.sample:
        rows = rows[: args.sample]

    with CANDIDATES_FILE.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["origin", "rank", "country"])
        w.writeheader()
        w.writerows(rows)
    print(f"Saved {len(rows):,} candidates -> {CANDIDATES_FILE}")


if __name__ == "__main__":
    main()
