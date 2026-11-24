-- Sites competing in the arena. Ratings start at 1500 (Elo convention).
CREATE TABLE sites (
  id          INTEGER PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE,     -- folder name of its screenshots
  name        TEXT NOT NULL,            -- display name chosen during review
  url         TEXT NOT NULL,
  origin      TEXT NOT NULL,
  country     TEXT,
  crux_rank   INTEGER,                  -- popularity bucket in Google's CrUX list
  ai_score    REAL,                     -- score from the pipeline's HTML check
  tags        TEXT NOT NULL DEFAULT '[]',
  captured_at TEXT,
  rating      REAL NOT NULL DEFAULT 1500,
  wins        INTEGER NOT NULL DEFAULT 0, -- times picked as "more AI-looking"
  losses      INTEGER NOT NULL DEFAULT 0,
  hidden      INTEGER NOT NULL DEFAULT 0, -- 1 = removed from the game (takedown, dropped from selection)
  added_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- One row per vote. Kept forever so ratings can be recomputed later
-- (e.g. with Bradley-Terry instead of Elo) without losing anything.
CREATE TABLE votes (
  id         INTEGER PRIMARY KEY,
  ticket     TEXT NOT NULL UNIQUE,      -- each shown pair can be voted on once
  session    TEXT NOT NULL,             -- random anonymous id of the player's browser
  winner_id  INTEGER NOT NULL REFERENCES sites(id),
  loser_id   INTEGER NOT NULL REFERENCES sites(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX votes_session_time ON votes(session, created_at);
CREATE INDEX votes_winner ON votes(winner_id);
CREATE INDEX votes_loser ON votes(loser_id);

-- "This is my site, remove it" / "broken screenshot" reports from visitors.
CREATE TABLE reports (
  id         INTEGER PRIMARY KEY,
  site_id    INTEGER NOT NULL REFERENCES sites(id),
  reason     TEXT NOT NULL,
  note       TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
