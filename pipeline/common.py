"""Shared settings and small helpers used by every pipeline step."""
from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Iterable, Iterator
from urllib.parse import urlparse

PIPELINE_DIR = Path(__file__).resolve().parent
DATA_DIR = PIPELINE_DIR / "data"
SHOTS_DIR = DATA_DIR / "shots"

CANDIDATES_FILE = DATA_DIR / "candidates.csv"   # step 1 output
SCORES_FILE = DATA_DIR / "scores.jsonl"          # step 2 output
SHOTS_INDEX = SHOTS_DIR / "index.jsonl"          # step 3 output
REVIEW_FILE = DATA_DIR / "review.html"           # step 4 output
MANUAL_URLS_FILE = PIPELINE_DIR / "manual_urls.txt"

# Generic, honest bot name. No personal details.
USER_AGENT = "Mozilla/5.0 (compatible; SlopArenaBot/0.1; design-research crawler)"


def ensure_dirs() -> None:
    DATA_DIR.mkdir(exist_ok=True)
    SHOTS_DIR.mkdir(exist_ok=True)


def read_jsonl(path: Path) -> Iterator[dict]:
    if not path.exists():
        return
    with path.open(encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line:
                try:
                    yield json.loads(line)
                except json.JSONDecodeError:
                    continue  # a half-written last line after a crash


def append_jsonl(path: Path, rows: Iterable[dict]) -> None:
    with path.open("a", encoding="utf-8") as f:
        for row in rows:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")


def host_of(url: str) -> str:
    return (urlparse(url).hostname or "").lower()


def slugify(url: str) -> str:
    """https://www.exemple-site.fr -> exemple-site-fr"""
    host = host_of(url)
    if host.startswith("www."):
        host = host[4:]
    return re.sub(r"[^a-z0-9]+", "-", host).strip("-")


def read_manual_urls() -> list[str]:
    """URLs you found by hand (one per line, # for comments)."""
    if not MANUAL_URLS_FILE.exists():
        return []
    urls = []
    for line in MANUAL_URLS_FILE.read_text(encoding="utf-8").splitlines():
        line = line.split("#", 1)[0].strip()
        if not line:
            continue
        if not line.startswith("http"):
            line = "https://" + line
        urls.append(line.rstrip("/"))
    return urls
