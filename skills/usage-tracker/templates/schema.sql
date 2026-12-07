-- usage_events: one row per press ("click") or per control shown on a page ("seen").
-- Postgres. For SQLite: BIGINT -> INTEGER, BOOLEAN -> INTEGER, drop the partial index WHERE.
-- In an ORM project (Prisma, Drizzle…) write the same table in the ORM's schema and migrate the usual way.

CREATE TABLE IF NOT EXISTS usage_events (
  id      BIGSERIAL PRIMARY KEY,
  at      BIGINT  NOT NULL,          -- ms since epoch
  user_id TEXT    NOT NULL,          -- stamped by the server, never by the browser
  org_id  TEXT,                      -- workspace / tenant, if any
  role    TEXT,
  plan    TEXT,
  staff   BOOLEAN NOT NULL DEFAULT FALSE,
  device  TEXT    NOT NULL,          -- mobile | desktop
  width   INTEGER NOT NULL,
  route   TEXT    NOT NULL,
  area    TEXT    NOT NULL,
  label   TEXT    NOT NULL,
  kind    TEXT    NOT NULL           -- click | seen
);
CREATE INDEX IF NOT EXISTS usage_events_at   ON usage_events (at);
CREATE INDEX IF NOT EXISTS usage_events_user ON usage_events (user_id, at);

-- Retention: run daily (cron, the app's job runner, or on insert 1 time in 1000).
-- DELETE FROM usage_events WHERE at < (extract(epoch from now()) * 1000)::bigint - 180 * 86400000;
