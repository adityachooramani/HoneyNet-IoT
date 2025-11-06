-- SQLite schema for IoT Honeypot backend
-- Run this manually or via db.py init_db()

CREATE TABLE IF NOT EXISTS attacks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  timestamp TEXT NOT NULL,
  source_ip TEXT NOT NULL,
  country TEXT,
  country_code TEXT,
  isp TEXT,
  user_agent TEXT,
  method TEXT,
  path TEXT,
  severity TEXT,
  status TEXT,
  payload TEXT
);

CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  status TEXT NOT NULL,
  attacks INTEGER DEFAULT 0,
  ip TEXT,
  location TEXT,
  last_seen TEXT
);

CREATE INDEX IF NOT EXISTS idx_attacks_timestamp ON attacks(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_attacks_source_ip ON attacks(source_ip);

