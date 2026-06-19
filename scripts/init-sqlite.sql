CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  first_name TEXT,
  last_name TEXT,
  phone TEXT,
  company TEXT,
  created_at TEXT,
  updated_at TEXT,
  sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'failed')),
  last_synced_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_sync_status ON customers(sync_status);
CREATE INDEX IF NOT EXISTS idx_email ON customers(email);
