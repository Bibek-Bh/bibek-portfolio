-- =========================================================
-- 0001_init.sql — initial D1 schema
-- =========================================================
-- Apply with:
--   wrangler d1 execute bibek-db --local  --file=migrations/0001_init.sql   (dev)
--   wrangler d1 execute bibek-db --remote --file=migrations/0001_init.sql   (prod)
-- =========================================================

-- ============ Public submissions ============

CREATE TABLE IF NOT EXISTS suggestion (
  id          TEXT PRIMARY KEY,
  topic       TEXT NOT NULL,
  type        TEXT,
  title       TEXT NOT NULL,
  link        TEXT,
  yourname    TEXT,
  email       TEXT,
  note        TEXT,
  ip_hash     TEXT,
  ua          TEXT,
  status      TEXT NOT NULL DEFAULT 'pending'
              CHECK (status IN ('pending','approved','rejected')),
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_suggestion_status_created
  ON suggestion(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_suggestion_topic ON suggestion(topic);

CREATE TABLE IF NOT EXISTS download_log (
  id            TEXT PRIMARY KEY,
  file_key      TEXT NOT NULL,
  file_name     TEXT,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL,
  organisation  TEXT,
  purpose       TEXT,
  note          TEXT,
  ip_hash       TEXT,
  ua            TEXT,
  consent_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_download_log_consent_at
  ON download_log(consent_at DESC);
CREATE INDEX IF NOT EXISTS idx_download_log_file_key
  ON download_log(file_key);

-- ============ Admin & audit ============

CREATE TABLE IF NOT EXISTS admin_audit (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_email  TEXT NOT NULL,
  action       TEXT NOT NULL,
  entity       TEXT NOT NULL,
  entity_id    TEXT,
  ip_hash      TEXT,
  ua           TEXT,
  meta         TEXT,
  ts           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_audit_ts ON admin_audit(ts DESC);

-- ============ Rate limiting (per IP / per route) ============

CREATE TABLE IF NOT EXISTS rate_limit (
  ip_hash      TEXT NOT NULL,
  route        TEXT NOT NULL,
  window_start INTEGER NOT NULL,    -- unix seconds, bucket start
  count        INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (ip_hash, route, window_start)
);
CREATE INDEX IF NOT EXISTS idx_rate_limit_window
  ON rate_limit(window_start);

-- ============ Optional: dynamic content (Phase 3b) ============
-- Posts, places, books, etc. can later be moved into D1 instead
-- of markdown collections for full admin CRUD. Schema is ready
-- to apply when you're ready — uncomment the block below.

-- CREATE TABLE IF NOT EXISTS post (
--   id          TEXT PRIMARY KEY,
--   type        TEXT NOT NULL CHECK (type IN ('update','writing','note')),
--   title       TEXT NOT NULL,
--   slug        TEXT NOT NULL UNIQUE,
--   excerpt     TEXT,
--   body_md     TEXT NOT NULL,
--   tags        TEXT,
--   published   INTEGER NOT NULL DEFAULT 0,
--   published_at DATETIME,
--   created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
--   updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
-- );
-- CREATE INDEX idx_post_published_at ON post(published_at DESC) WHERE published = 1;
