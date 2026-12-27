-- One row per household.
CREATE TABLE rsvps (
  id         TEXT PRIMARY KEY,
  -- SHA-256 of the guest's private edit token. The token itself is never stored.
  -- NULL for replies the organizers typed in.
  token_hash TEXT UNIQUE,
  name       TEXT NOT NULL CHECK (length(name) BETWEEN 2 AND 100),
  attending  INTEGER NOT NULL CHECK (attending IN (0, 1)),
  guests     INTEGER NOT NULL,
  message    TEXT NOT NULL DEFAULT '' CHECK (length(message) <= 500),
  source     TEXT NOT NULL CHECK (source IN ('guest', 'organizer')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK ((attending = 1 AND guests BETWEEN 1 AND 50) OR (attending = 0 AND guests = 0))
);

CREATE INDEX rsvps_updated_at ON rsvps (updated_at DESC);

-- Counters for the slower rate limits. Keys are keyed hashes, never raw IP addresses.
CREATE TABLE rate_limits (
  key        TEXT PRIMARY KEY,
  hits       INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX rate_limits_expires_at ON rate_limits (expires_at);
