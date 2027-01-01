-- The one thing the party TV is showing right now.
CREATE TABLE tv_screen (
  id         INTEGER PRIMARY KEY CHECK (id = 1),
  scene      TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
INSERT INTO tv_screen (id, scene, updated_at) VALUES (1, 'wishes', '2027-01-01T00:00:00.000Z');
