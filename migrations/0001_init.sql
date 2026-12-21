-- POS NEOKEY schema v2.0 (Cloudflare D1 / SQLite)
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE,                 -- lower-case, NULL for staff without e-mail
  username TEXT UNIQUE,              -- lower-case
  name TEXT NOT NULL,
  pw TEXT NOT NULL,                  -- pbkdf2$iterations$salt$hash
  is_admin INTEGER NOT NULL DEFAULT 0,   -- platform administrator
  status TEXT NOT NULL DEFAULT 'active', -- active | suspended
  created_at INTEGER NOT NULL,
  last_login INTEGER
);
CREATE TABLE businesses (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  plan TEXT NOT NULL DEFAULT 'free',     -- free | pro
  trial_end INTEGER NOT NULL,
  pro_until INTEGER,                     -- NULL = no expiry while plan = pro
  status TEXT NOT NULL DEFAULT 'active', -- active | suspended
  created_at INTEGER NOT NULL
);
CREATE TABLE memberships (
  user_id TEXT NOT NULL,
  business_id TEXT NOT NULL,
  role TEXT NOT NULL,                    -- owner | manager | cashier | accountant
  branch_id TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  PRIMARY KEY (user_id, business_id)
);
CREATE INDEX memberships_biz ON memberships(business_id);
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,                   -- SHA-256 of the cookie token (token itself is never stored)
  sid TEXT NOT NULL UNIQUE,              -- public id used for "sign out this device"
  user_id TEXT NOT NULL,
  business_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  last_seen INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  ip TEXT, ua TEXT
);
CREATE INDEX sessions_user ON sessions(user_id);
CREATE TABLE login_attempts (k TEXT PRIMARY KEY, n INTEGER NOT NULL, t INTEGER NOT NULL);
-- All business data lives here as versioned JSON documents (per-record sync, tombstones for deletes)
CREATE TABLE records (
  business_id TEXT NOT NULL,
  col TEXT NOT NULL,
  id TEXT NOT NULL,
  data TEXT NOT NULL,
  rev INTEGER NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (business_id, col, id)
);
CREATE INDEX records_rev ON records(business_id, rev);
CREATE TABLE sync_state (business_id TEXT PRIMARY KEY, rev INTEGER NOT NULL DEFAULT 0, epoch INTEGER NOT NULL DEFAULT 1);
CREATE TABLE counters (business_id TEXT NOT NULL, name TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (business_id, name));
CREATE TABLE upgrade_requests (
  id TEXT PRIMARY KEY, business_id TEXT NOT NULL, user_id TEXT NOT NULL, ref TEXT,
  status TEXT NOT NULL DEFAULT 'pending', created_at INTEGER NOT NULL, decided_at INTEGER, decided_by TEXT, note TEXT
);
CREATE TABLE activity_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT, business_id TEXT, user_id TEXT, actor TEXT,
  action TEXT NOT NULL, detail TEXT, ip TEXT, at INTEGER NOT NULL
);
CREATE INDEX activity_biz ON activity_log(business_id, at);
CREATE TABLE backups (
  id TEXT PRIMARY KEY, business_id TEXT NOT NULL, created_at INTEGER NOT NULL, created_by TEXT,
  kind TEXT NOT NULL, records INTEGER NOT NULL, bytes INTEGER NOT NULL, chunks INTEGER NOT NULL, rev INTEGER NOT NULL
);
CREATE INDEX backups_biz ON backups(business_id, created_at);
CREATE TABLE backup_chunks (backup_id TEXT NOT NULL, seq INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (backup_id, seq));
CREATE TABLE import_stage (business_id TEXT NOT NULL, upload_id TEXT NOT NULL, seq INTEGER NOT NULL, n INTEGER NOT NULL, data TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (business_id, upload_id, seq));
CREATE TABLE platform_settings (k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE announcements (id TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL, pinned INTEGER NOT NULL DEFAULT 0);
