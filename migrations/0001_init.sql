-- Bảng phim
CREATE TABLE movies (
  id           TEXT PRIMARY KEY,
  title        TEXT NOT NULL,
  cover        TEXT,
  badge        TEXT,
  description  TEXT,
  year         INTEGER,
  genre        TEXT,
  country      TEXT,
  director     TEXT,
  actors       TEXT,
  created_at   INTEGER DEFAULT (unixepoch()),
  updated_at   INTEGER DEFAULT (unixepoch())
);

-- Bảng tập phim
CREATE TABLE episodes (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  movie_id      TEXT NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
  episode_name  TEXT NOT NULL,
  video_url     TEXT NOT NULL,
  sort_order    INTEGER NOT NULL DEFAULT 0,
  created_at    INTEGER DEFAULT (unixepoch())
);

CREATE INDEX idx_episodes_movie ON episodes(movie_id, sort_order);