// The JSON API under /api.
//
//   GET   /api/health               is the server up?
//   GET   /api/me                   the signed-in user, or { user: null }
//   POST  /api/login                { username, password }
//   POST  /api/logout
//   GET   /api/reports              reporters: their own; staff: all
//   POST  /api/reports              { building, room, description, photo }
//   GET   /api/reports/:id          one report with its history
//   GET   /api/reports/:id/photo    the JPEG
//   PATCH /api/reports/:id          staff only: { status, note }
//
// A reporter asking for someone else's report gets 404, not 403, so report
// IDs cannot be probed.

const express = require('express');
const {
  hashPassword, verifyPassword, publicUser, createSession, endSession,
  requireUser, requireStaff,
} = require('./auth');
const { isStaff, ROLE_LABELS, validateReport, validateUpdate } = require('../app/js/shared');

const text = value => (typeof value === 'string' ? value.trim() : '');

function apiRouter(db) {
  const router = express.Router();

  const q = {
    userByName: db.prepare('SELECT * FROM users WHERE username = ?'),
    report: db.prepare(`SELECT id, reporter_id, building, room, description, status, created_at, updated_at
                        FROM reports WHERE id = ?`),
    allReports: db.prepare(`SELECT id, reporter_id, building, room, description, status, created_at, updated_at
                            FROM reports ORDER BY created_at`),
    reportsBy: db.prepare(`SELECT id, reporter_id, building, room, description, status, created_at, updated_at
                           FROM reports WHERE reporter_id = ? ORDER BY created_at`),
    photo: db.prepare('SELECT reporter_id, photo FROM reports WHERE id = ?'),
    maxId: db.prepare(`SELECT MAX(CAST(SUBSTR(id, 4) AS INTEGER)) AS n FROM reports`),
    insertReport: db.prepare(`INSERT INTO reports
      (id, reporter_id, building, room, description, photo, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 'Submitted', ?, ?)`),
    updateStatus: db.prepare('UPDATE reports SET status = ?, updated_at = ? WHERE id = ?'),
    insertHistory: db.prepare(`INSERT INTO report_history (report_id, status, note, user_id, at)
                               VALUES (?, ?, ?, ?, ?)`),
    history: db.prepare(`SELECT h.report_id, h.status, h.note, h.at, u.display_name, u.role
                         FROM report_history h JOIN users u ON u.id = h.user_id
                         ORDER BY h.at, h.id`),
    historyFor: db.prepare(`SELECT h.report_id, h.status, h.note, h.at, u.display_name, u.role
                            FROM report_history h JOIN users u ON u.id = h.user_id
                            WHERE h.report_id = ? ORDER BY h.at, h.id`),
  };

  // Staff names are shown; reporters appear only as "Reporter" so staff do not
  // see who filed a report unless they need to (privacy, NFR-8).
  const historyEntry = row => ({
    status: row.status,
    note: row.note,
    by: row.role === 'reporter' ? 'Reporter' : `${row.display_name} (${ROLE_LABELS[row.role]})`,
    at: row.at,
  });

  const toJson = (row, historyRows) => ({
    id: row.id,
    building: row.building,
    room: row.room,
    description: row.description,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    photoUrl: `/api/reports/${row.id}/photo`,
    history: historyRows.map(historyEntry),
  });

  const canSee = (user, row) => isStaff(user) || row.reporter_id === user.id;

  function reportWithHistory(id) {
    const row = q.report.get(id);
    return row && toJson(row, q.historyFor.all(id));
  }

  // A hash to check against when the username does not exist, so a wrong
  // username takes as long to reject as a wrong password.
  const dummyHash = hashPassword('not-a-real-password');

  router.get('/health', (req, res) => res.json({ ok: true }));

  router.get('/me', (req, res) => {
    res.json({ user: req.user ? publicUser(req.user) : null });
  });

  router.post('/login', (req, res) => {
    const username = text(req.body?.username).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const user = q.userByName.get(username);
    const ok = verifyPassword(password, user ? user.password_hash : dummyHash);
    if (!user || !ok) {
      return res.status(401).json({ error: 'That username and password do not match.' });
    }
    createSession(db, user.id, res);
    res.json({ user: publicUser(user) });
  });

  router.post('/logout', (req, res) => {
    endSession(db, req, res);
    res.json({ ok: true });
  });

  router.get('/reports', requireUser, (req, res) => {
    const rows = isStaff(req.user) ? q.allReports.all() : q.reportsBy.all(req.user.id);
    const byReport = new Map(rows.map(row => [row.id, []]));
    for (const h of q.history.all()) byReport.get(h.report_id)?.push(h);
    res.json({ reports: rows.map(row => toJson(row, byReport.get(row.id))) });
  });

  router.post('/reports', requireUser, (req, res) => {
    const values = {
      building: text(req.body?.building),
      room: text(req.body?.room),
      description: text(req.body?.description),
    };
    const photo = req.body?.photo;
    const fields = validateReport(values, photo);
    if (Object.keys(fields).length) {
      return res.status(400).json({ error: 'Some fields need fixing.', fields });
    }

    const photoBytes = Buffer.from(photo.slice(photo.indexOf(',') + 1), 'base64');
    const now = new Date().toISOString();
    // No await between reading the highest ID and inserting, so two
    // submissions cannot get the same ID.
    db.exec('BEGIN');
    let id;
    try {
      id = `CF-${Math.max(1000, q.maxId.get().n || 0) + 1}`;
      q.insertReport.run(id, req.user.id, values.building, values.room, values.description,
        photoBytes, now, now);
      q.insertHistory.run(id, 'Submitted', '', req.user.id, now);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    res.status(201).json({ report: reportWithHistory(id) });
  });

  router.get('/reports/:id', requireUser, (req, res) => {
    const row = q.report.get(req.params.id);
    if (!row || !canSee(req.user, row)) return res.status(404).json({ error: 'Report not found.' });
    res.json({ report: reportWithHistory(row.id) });
  });

  router.get('/reports/:id/photo', requireUser, (req, res) => {
    const row = q.photo.get(req.params.id);
    if (!row || !canSee(req.user, row)) return res.status(404).json({ error: 'Report not found.' });
    res.set('Cache-Control', 'private, max-age=3600');
    res.type('image/jpeg').send(Buffer.from(row.photo));
  });

  router.patch('/reports/:id', requireStaff, (req, res) => {
    const row = q.report.get(req.params.id);
    if (!row) return res.status(404).json({ error: 'Report not found.' });

    const status = text(req.body?.status);
    const note = text(req.body?.note);
    const fields = validateUpdate({ status: row.status }, status, note);
    if (Object.keys(fields).length) {
      return res.status(400).json({ error: 'Some fields need fixing.', fields });
    }

    const now = new Date().toISOString();
    db.exec('BEGIN');
    try {
      q.updateStatus.run(status, now, row.id);
      q.insertHistory.run(row.id, status, note, req.user.id, now);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    res.json({ report: reportWithHistory(row.id) });
  });

  return router;
}

module.exports = { apiRouter };
