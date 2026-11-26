-- One row per title. `data` is the item as JSON; deleted titles stay as tombstones so deletes sync too.
CREATE TABLE IF NOT EXISTS items (
  id         TEXT PRIMARY KEY,
  data       TEXT    NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted    INTEGER NOT NULL DEFAULT 0,
  seq        INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS items_seq ON items (seq);

-- Global change counter: every accepted write gets the next number, so phones can ask "what changed since N?".
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v INTEGER NOT NULL);
INSERT OR IGNORE INTO meta (k, v) VALUES ('seq', 0);
