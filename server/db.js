// Database: opens SQLite (built into Node), applies schema migrations in
// order, and creates the demo accounts the first time.

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { hashPassword } = require('./auth');
const { DEMO_ACCOUNTS, DEMO_PASSWORD } = require('../app/js/shared');

// Each entry upgrades the schema by one version. Add new entries at the end;
// never edit one that has already run on someone's database.
const MIGRATIONS = [
  `
  CREATE TABLE users (
    id            INTEGER PRIMARY KEY,
    username      TEXT NOT NULL UNIQUE,
    display_name  TEXT NOT NULL,
    role          TEXT NOT NULL CHECK (role IN ('reporter', 'technician', 'dispatcher', 'manager')),
    password_hash TEXT NOT NULL
  );

  CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL
  );

  CREATE TABLE reports (
    id          TEXT PRIMARY KEY,
    reporter_id INTEGER NOT NULL REFERENCES users(id),
    building    TEXT NOT NULL,
    room        TEXT NOT NULL,
    description TEXT NOT NULL,
    photo       BLOB NOT NULL,
    status      TEXT NOT NULL,
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL
  );
  CREATE INDEX reports_reporter ON reports(reporter_id);

  -- Audit history: one row per change, never edited or deleted.
  CREATE TABLE report_history (
    id        INTEGER PRIMARY KEY,
    report_id TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
    status    TEXT NOT NULL,
    note      TEXT NOT NULL DEFAULT '',
    user_id   INTEGER NOT NULL REFERENCES users(id),
    at        TEXT NOT NULL
  );
  CREATE INDEX report_history_report ON report_history(report_id);
  `,

  // 2: triage. Reports get a category, severity and team; technicians get a
  // team; history rows can come from an automatic actor ("rules", later "ai")
  // instead of a user, and can be triage events as well as status changes.
  `
  ALTER TABLE users ADD COLUMN team TEXT;

  ALTER TABLE reports ADD COLUMN category TEXT;
  ALTER TABLE reports ADD COLUMN severity TEXT;
  ALTER TABLE reports ADD COLUMN team TEXT;
  ALTER TABLE reports ADD COLUMN triage_state TEXT NOT NULL DEFAULT 'pending';
  ALTER TABLE reports ADD COLUMN triaged_by TEXT;
  ALTER TABLE reports ADD COLUMN triage_confidence REAL;
  ALTER TABLE reports ADD COLUMN triage_reason TEXT;
  ALTER TABLE reports ADD COLUMN triaged_at TEXT;
  CREATE INDEX reports_team ON reports(team);
  CREATE INDEX reports_triage_state ON reports(triage_state);

  -- SQLite cannot drop NOT NULL from a column, so rebuild the history table.
  CREATE TABLE report_history_v2 (
    id        INTEGER PRIMARY KEY,
    report_id TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
    kind      TEXT NOT NULL DEFAULT 'status' CHECK (kind IN ('status', 'triage')),
    status    TEXT NOT NULL,
    note      TEXT NOT NULL DEFAULT '',   -- shown to everyone who can see the report
    detail    TEXT NOT NULL DEFAULT '',   -- staff only
    user_id   INTEGER REFERENCES users(id),
    actor     TEXT,                       -- set when no user made the change
    at        TEXT NOT NULL,
    CHECK (user_id IS NOT NULL OR actor IS NOT NULL)
  );
  INSERT INTO report_history_v2 (id, report_id, status, note, user_id, at)
    SELECT id, report_id, status, note, user_id, at FROM report_history;
  DROP TABLE report_history;
  ALTER TABLE report_history_v2 RENAME TO report_history;
  CREATE INDEX report_history_report ON report_history(report_id);
  `,

  // 3: the AI. What the AI said (and the keyword rules, for comparison), the
  // steps it took with timings, and why the rules were used if the AI was not.
  // Plus a settings table for the AI on/off switch.
  `
  ALTER TABLE reports ADD COLUMN ai_model TEXT;
  ALTER TABLE reports ADD COLUMN urgency INTEGER;          -- 0-100, from the AI
  ALTER TABLE reports ADD COLUMN why_first TEXT;           -- one line for the priority board
  ALTER TABLE reports ADD COLUMN photo_note TEXT;          -- what the AI saw in the photo
  ALTER TABLE reports ADD COLUMN triage_ms INTEGER;        -- total triage time
  ALTER TABLE reports ADD COLUMN rules_category TEXT;      -- what the keyword rules said
  ALTER TABLE reports ADD COLUMN rules_severity TEXT;
  ALTER TABLE reports ADD COLUMN rules_reason TEXT;
  ALTER TABLE reports ADD COLUMN triage_steps TEXT;        -- JSON list of { key, label, ms, detail }
  ALTER TABLE reports ADD COLUMN fallback_reason TEXT;     -- set when the rules were used instead of the AI
  ALTER TABLE reports ADD COLUMN ai_raw TEXT;              -- the AI's answer exactly as it came back

  CREATE TABLE settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  `,

  // 4: a fake Bronco ID per account, checked at sign-in as a stand-in for
  // campus single sign-on. Demo IDs only: never store real ones.
  `
  ALTER TABLE users ADD COLUMN bronco_id TEXT;
  CREATE UNIQUE INDEX users_bronco_id ON users(bronco_id);
  `,
];

function migrate(db) {
  const { user_version: version } = db.prepare('PRAGMA user_version').get();
  for (let i = version; i < MIGRATIONS.length; i++) {
    db.exec('BEGIN');
    try {
      db.exec(MIGRATIONS[i]);
      db.exec(`PRAGMA user_version = ${i + 1}`);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
}

// Adds any demo account that is missing (so an older database gains the new
// technicians) and keeps each demo account's team and fake Bronco ID up to date.
function seedDemoAccounts(db) {
  const exists = db.prepare('SELECT 1 FROM users WHERE username = ?');
  const insert = db.prepare(
    'INSERT INTO users (username, display_name, role, password_hash) VALUES (?, ?, ?, ?)');
  const update = db.prepare('UPDATE users SET role = ?, team = ?, bronco_id = ? WHERE username = ?');
  for (const account of DEMO_ACCOUNTS) {
    if (!exists.get(account.username)) {
      insert.run(account.username, account.displayName, account.role, hashPassword(DEMO_PASSWORD));
    }
    update.run(account.role, account.team || null, account.broncoId, account.username);
  }
}

// dbPath ':memory:' gives a throwaway database (used by the tests).
function openDatabase(dbPath) {
  if (dbPath !== ':memory:') fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON');
  if (dbPath !== ':memory:') db.exec('PRAGMA journal_mode = WAL');
  migrate(db);
  seedDemoAccounts(db);
  return db;
}

const DEFAULT_DB_PATH = path.join(__dirname, '..', 'data', 'campusfix.db');

module.exports = { openDatabase, DEFAULT_DB_PATH };
