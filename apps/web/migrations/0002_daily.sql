CREATE TABLE daily_checkins (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  sleep_hours REAL,
  weight_kg REAL,
  energy INTEGER,
  mood INTEGER,
  reflection TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, date)
);
CREATE TABLE daily_activities (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  date TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('work','study','language','fitness','income','expense','nutrition','social','travel','personal','other')),
  title TEXT NOT NULL,
  amount INTEGER,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, id)
);
CREATE INDEX daily_activities_date ON daily_activities(user_id, date);
CREATE TABLE google_oauth_states (
  state_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  verifier TEXT NOT NULL,
  sources TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE TABLE google_connections (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  refresh_cipher TEXT NOT NULL,
  sources TEXT NOT NULL,
  connected_at TEXT NOT NULL,
  last_attempt TEXT,
  last_success TEXT,
  last_error TEXT
);
CREATE TABLE google_daily (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  calendar_events INTEGER,
  calendar_minutes INTEGER,
  gmail_inbox INTEGER,
  gmail_sent INTEGER,
  tasks_completed INTEGER,
  synced_at TEXT NOT NULL,
  PRIMARY KEY (user_id, date)
);
