// Sign-in: password hashing, session cookies, and role checks.
//
// A session is a random token kept in an HttpOnly cookie. The database stores
// only a SHA-256 hash of it, so a copy of the database cannot be used to sign in.

const crypto = require('node:crypto');
const { STAFF_ROLES, ROLE_LABELS } = require('../app/js/shared');

const COOKIE_NAME = 'cf_session';
const SESSION_DAYS = 7;

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 32);
  return `scrypt$${salt.toString('base64')}$${hash.toString('base64')}`;
}

function verifyPassword(password, stored) {
  const [scheme, salt, hash] = String(stored).split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64');
  const actual = crypto.scryptSync(password, Buffer.from(salt, 'base64'), expected.length);
  return crypto.timingSafeEqual(actual, expected);
}

const sha256 = text => crypto.createHash('sha256').update(text).digest('hex');

// What the browser is allowed to know about a user.
function publicUser(row) {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
    roleLabel: ROLE_LABELS[row.role],
    team: row.team || null,
  };
}

function readCookie(req, name) {
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) return decodeURIComponent(value.join('='));
  }
  return null;
}

function sessionCookie(token, maxAgeSeconds) {
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

function createSession(db, userId, res) {
  const token = crypto.randomBytes(32).toString('base64url');
  db.prepare('INSERT INTO sessions (token_hash, user_id, created_at) VALUES (?, ?, ?)')
    .run(sha256(token), userId, new Date().toISOString());
  res.setHeader('Set-Cookie', sessionCookie(token, SESSION_DAYS * 24 * 60 * 60));
}

function endSession(db, req, res) {
  const token = readCookie(req, COOKIE_NAME);
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
  res.setHeader('Set-Cookie', sessionCookie('', 0));
}

// Middleware: sets req.user when the request carries a valid session cookie.
function loadUser(db) {
  const find = db.prepare(`
    SELECT users.*, sessions.created_at AS session_created
    FROM sessions JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = ?`);
  return (req, res, next) => {
    req.user = null;
    const token = readCookie(req, COOKIE_NAME);
    if (token) {
      const row = find.get(sha256(token));
      const ageDays = row && (Date.now() - Date.parse(row.session_created)) / 86400000;
      if (row && ageDays < SESSION_DAYS) req.user = row;
    }
    next();
  };
}

function requireUser(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Sign in to continue.' });
  next();
}

function requireStaff(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Sign in to continue.' });
  if (!STAFF_ROLES.includes(req.user.role)) {
    return res.status(403).json({ error: 'Only maintenance staff can do this.' });
  }
  next();
}

// Only the listed roles, e.g. requireRole(TRIAGE_ROLES) for dispatcher overrides.
function requireRole(roles, message = 'You do not have permission to do this.') {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Sign in to continue.' });
    if (!roles.includes(req.user.role)) return res.status(403).json({ error: message });
    next();
  };
}

module.exports = {
  hashPassword, verifyPassword, publicUser, createSession, endSession,
  loadUser, requireUser, requireStaff, requireRole,
};
