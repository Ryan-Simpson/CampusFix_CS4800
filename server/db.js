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

function seedDemoAccounts(db) {
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM users').get();
  if (count > 0) return;
  const insert = db.prepare(
    'INSERT INTO users (username, display_name, role, password_hash) VALUES (?, ?, ?, ?)');
  for (const account of DEMO_ACCOUNTS) {
    insert.run(account.username, account.displayName, account.role, hashPassword(DEMO_PASSWORD));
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
