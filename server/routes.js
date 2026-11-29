// The JSON API under /api.
//
//   GET   /api/health               is the server up?
//   GET   /api/me                   the signed-in user, or { user: null }
//   POST  /api/login                { username, password, broncoId } (broncoId: fake 9-digit demo ID)
//   POST  /api/logout
//   GET   /api/reports              reporters: their own; technicians: their team's;
//                                   dispatchers and managers: all
//   POST  /api/reports              { building, room, description, photo }
//   GET   /api/reports/:id          one report with its history
//   GET   /api/reports/:id/photo    the JPEG
//   PATCH /api/reports/:id          staff only: { status, note }
//   PATCH /api/reports/:id/triage   dispatchers and managers: { category, severity, team, reason }
//   GET   /api/events               live updates (Server-Sent Events): "something changed"
//   GET   /api/briefing             dispatchers and managers: the AI briefing for the Fix First board
//   GET   /api/ai/status            staff: { enabled, reachable, model, url_set, problem }
//   POST  /api/ai/toggle            managers: { enabled } (true/false; leave out to flip it)
//
// A reporter asking for someone else's report gets 404, not 403, so report
// IDs cannot be probed. New reports are triaged in the background (see
// triage/queue.js), so a report starts with triage state "pending".

const crypto = require('node:crypto');
const express = require('express');
const {
  hashPassword, verifyPassword, publicUser, createSession, endSession,
  requireUser, requireStaff, requireRole,
} = require('./auth');
const {
  isStaff, ROLE_LABELS, TRIAGE_ROLES, TRIAGED_BY_LABELS, TEAM_LABELS, CATEGORY_LABELS, SEVERITY_LABELS,
  validateReport, validateUpdate, validateTriage, isBroncoIdFormat,
} = require('../app/js/shared');

const { createEvents } = require('./events');
const { createBriefing } = require('./triage/briefing');

const text = value => (typeof value === 'string' ? value.trim() : '');

// Compares two short strings in constant time.
const sameText = (a, b) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

const REPORT_COLUMNS = `id, reporter_id, building, room, description, status, created_at, updated_at,
  category, severity, team, triage_state, triaged_by, triage_confidence, triage_reason, triaged_at,
  ai_model, urgency, why_first, photo_note, triage_ms, rules_category, rules_severity, rules_reason,
  triage_steps, fallback_reason, ai_raw`;

const parseJson = (value, fallback) => {
  try { return value ? JSON.parse(value) : fallback; } catch { return fallback; }
};

const HISTORY_COLUMNS = `h.report_id, h.kind, h.status, h.note, h.detail, h.actor, h.at, u.display_name, u.role`;

// ai: { client, settings } for the AI status badge and on/off switch.
// events: live updates (events.js).
function apiRouter(db, triage, ai, events = createEvents()) {
  const router = express.Router();

  const q = {
    userByName: db.prepare('SELECT * FROM users WHERE username = ?'),
    report: db.prepare(`SELECT ${REPORT_COLUMNS} FROM reports WHERE id = ?`),
    allReports: db.prepare(`SELECT ${REPORT_COLUMNS} FROM reports ORDER BY created_at`),
    openReports: db.prepare(`SELECT ${REPORT_COLUMNS} FROM reports WHERE status != 'Resolved' ORDER BY created_at`),
    teamReports: db.prepare(`SELECT ${REPORT_COLUMNS} FROM reports WHERE team = ? ORDER BY created_at`),
    reportsBy: db.prepare(`SELECT ${REPORT_COLUMNS} FROM reports WHERE reporter_id = ? ORDER BY created_at`),
    photo: db.prepare('SELECT reporter_id, photo FROM reports WHERE id = ?'),
    maxId: db.prepare(`SELECT MAX(CAST(SUBSTR(id, 4) AS INTEGER)) AS n FROM reports`),
    insertReport: db.prepare(`INSERT INTO reports
      (id, reporter_id, building, room, description, photo, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 'Submitted', ?, ?)`),
    updateStatus: db.prepare('UPDATE reports SET status = ?, updated_at = ? WHERE id = ?'),
    updateTriage: db.prepare(`UPDATE reports SET category = ?, severity = ?, team = ?, triage_state = 'done',
      triaged_by = 'dispatcher', triage_confidence = NULL, triage_reason = ?, triaged_at = ?, updated_at = ?
      WHERE id = ?`),
    insertHistory: db.prepare(`INSERT INTO report_history (report_id, kind, status, note, detail, user_id, at)
                               VALUES (?, ?, ?, ?, ?, ?, ?)`),
    history: db.prepare(`SELECT ${HISTORY_COLUMNS}
                         FROM report_history h LEFT JOIN users u ON u.id = h.user_id
                         ORDER BY h.at, h.id`),
    historyFor: db.prepare(`SELECT ${HISTORY_COLUMNS}
                            FROM report_history h LEFT JOIN users u ON u.id = h.user_id
                            WHERE h.report_id = ? ORDER BY h.at, h.id`),
  };

  // Staff names are shown; reporters appear only as "Reporter" so staff do not
  // see who filed a report unless they need to (privacy, NFR-8). Automatic
  // steps show as "Keyword rules" or "Triage AI" to staff, "CampusFix" to
  // reporters. The detail (category, severity, reasoning) is staff only.
  function historyEntry(row, staff) {
    let by;
    if (row.actor) by = staff ? TRIAGED_BY_LABELS[row.actor] || row.actor : 'CampusFix';
    else by = row.role === 'reporter' ? 'Reporter' : `${row.display_name} (${ROLE_LABELS[row.role]})`;
    const entry = { kind: row.kind, status: row.status, note: row.note, by, at: row.at };
    if (staff) entry.detail = row.detail;
    return entry;
  }

  // Reporters see where their report went; staff see the whole decision,
  // including what the AI and the keyword rules each said.
  function triageJson(row, staff) {
    if (!staff) return { state: row.triage_state, team: row.team };
    return {
      state: row.triage_state,
      category: row.category,
      severity: row.severity,
      team: row.team,
      by: row.triaged_by,
      confidence: row.triage_confidence,
      reason: row.triage_reason,
      at: row.triaged_at,
      model: row.ai_model,
      urgency: row.urgency,
      whyFirst: row.why_first,
      photoNote: row.photo_note,
      ms: row.triage_ms,
      steps: parseJson(row.triage_steps, []),
      fallbackReason: row.fallback_reason,
      aiRaw: row.ai_raw,
      rules: row.rules_category
        ? { category: row.rules_category, severity: row.rules_severity, reason: row.rules_reason }
        : null,
    };
  }

  const toJson = (row, historyRows, user) => {
    const staff = isStaff(user);
    return {
      id: row.id,
      building: row.building,
      room: row.room,
      description: row.description,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      photoUrl: `/api/reports/${row.id}/photo`,
      triage: triageJson(row, staff),
      // Staff-only triage changes (no note for the reporter) are hidden from reporters.
      history: historyRows.filter(h => staff || h.kind === 'status' || h.note).map(h => historyEntry(h, staff)),
    };
  };

  const canSee = (user, row) => isStaff(user) || row.reporter_id === user.id;

  function reportWithHistory(id, user) {
    const row = q.report.get(id);
    return row && toJson(row, q.historyFor.all(id), user);
  }

  function reportsFor(user) {
    if (!isStaff(user)) return q.reportsBy.all(user.id);
    if (user.role === 'technician' && user.team) return q.teamReports.all(user.team);
    return q.allReports.all();
  }

  function inTransaction(fn) {
    db.exec('BEGIN');
    try {
      const result = fn();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  // The AI briefing for the Fix First board, rewritten after triage changes.
  const BRIEFING_VIEWER = { role: 'manager' };
  const briefing = createBriefing({
    loadReports: () => q.openReports.all().map(row => toJson(row, [], BRIEFING_VIEWER)),
    client: ai.client, isEnabled: ai.settings.isEnabled, triage, events,
  });
  events.on(type => {
    if (['triage-done', 'triage-change', 'status', 'ai'].includes(type)) briefing.schedule();
  });

  // A hash to check against when the username does not exist, so a wrong
  // username takes as long to reject as a wrong password.
  const dummyHash = hashPassword('not-a-real-password');

  router.get('/health', (req, res) => res.json({ ok: true }));

  router.get('/me', (req, res) => {
    res.json({ user: req.user ? publicUser(req.user) : null });
  });

  // Sign-in needs the username, the password and the account's Bronco ID
  // (fake demo IDs, standing in for campus single sign-on). The password hash
  // is always checked, even when the username or ID is already wrong, and the
  // answer never says which of the three was wrong, so neither the message nor
  // the time taken gives anything away.
  router.post('/login', (req, res) => {
    const username = text(req.body?.username).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const broncoId = text(req.body?.broncoId);
    const user = q.userByName.get(username);
    const passwordOk = verifyPassword(password, user ? user.password_hash : dummyHash);
    const idOk = Boolean(user && user.bronco_id) && isBroncoIdFormat(broncoId) &&
      sameText(broncoId, user.bronco_id);
    if (!user || !passwordOk || !idOk) {
      return res.status(401).json({ error: 'Wrong username, password or Bronco ID.' });
    }
    createSession(db, user.id, res);
    res.json({ user: publicUser(user) });
  });

  router.post('/logout', (req, res) => {
    endSession(db, req, res);
    res.json({ ok: true });
  });

  router.get('/reports', requireUser, (req, res) => {
    const rows = reportsFor(req.user);
    const byReport = new Map(rows.map(row => [row.id, []]));
    for (const h of q.history.all()) byReport.get(h.report_id)?.push(h);
    res.json({ reports: rows.map(row => toJson(row, byReport.get(row.id), req.user)) });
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
    const id = inTransaction(() => {
      const newId = `CF-${Math.max(1000, q.maxId.get().n || 0) + 1}`;
      q.insertReport.run(newId, req.user.id, values.building, values.room, values.description,
        photoBytes, now, now);
      q.insertHistory.run(newId, 'status', 'Submitted', '', '', req.user.id, now);
      return newId;
    });
    res.status(201).json({ report: reportWithHistory(id, req.user) });
    events.changed('report');
    triage.enqueue(id); // runs after this response is sent
  });

  router.get('/reports/:id', requireUser, (req, res) => {
    const row = q.report.get(req.params.id);
    if (!row || !canSee(req.user, row)) return res.status(404).json({ error: 'Report not found.' });
    res.json({ report: reportWithHistory(row.id, req.user) });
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
    inTransaction(() => {
      q.updateStatus.run(status, now, row.id);
      q.insertHistory.run(row.id, 'status', status, note, '', req.user.id, now);
    });
    events.changed('status');
    res.json({ report: reportWithHistory(row.id, req.user) });
  });

  // Dispatcher override (FR-6, FR-8). Wins over a triage still in progress:
  // the background job only saves if the report is still being triaged.
  router.patch('/reports/:id/triage',
    requireRole(TRIAGE_ROLES, 'Only dispatchers and facilities managers can change triage.'),
    (req, res) => {
      const row = q.report.get(req.params.id);
      if (!row) return res.status(404).json({ error: 'Report not found.' });

      const values = {
        category: text(req.body?.category),
        severity: text(req.body?.severity),
        team: text(req.body?.team),
        reason: text(req.body?.reason),
      };
      const fields = validateTriage(values);
      if (Object.keys(fields).length) {
        return res.status(400).json({ error: 'Some fields need fixing.', fields });
      }

      const now = new Date().toISOString();
      // The reporter only hears about it when the team changes.
      const note = values.team !== row.team ? `Sent to the ${TEAM_LABELS[values.team]} team.` : '';
      const detail = `Changed to ${CATEGORY_LABELS[values.category]} · ${SEVERITY_LABELS[values.severity]} · ` +
        `${TEAM_LABELS[values.team]}. Reason: ${values.reason}`;
      inTransaction(() => {
        q.updateTriage.run(values.category, values.severity, values.team, values.reason, now, now, row.id);
        q.insertHistory.run(row.id, 'triage', row.status, note, detail, req.user.id, now);
      });
      events.changed('triage-change');
      res.json({ report: reportWithHistory(row.id, req.user) });
    });

  // ---------- AI status and on/off switch ----------

  async function aiStatus() {
    const health = await ai.client.checkHealth();
    return {
      enabled: ai.settings.isEnabled(),
      reachable: health.reachable,
      model: ai.client.model,
      url_set: ai.client.configured,
      problem: health.problem || null,
    };
  }

  router.get('/ai/status', requireStaff, async (req, res, next) => {
    try { res.json(await aiStatus()); } catch (error) { next(error); }
  });

  router.post('/ai/toggle', requireRole(['manager'], 'Only facilities managers can switch the AI on or off.'),
    async (req, res, next) => {
      try {
        const wanted = typeof req.body?.enabled === 'boolean' ? req.body.enabled : !ai.settings.isEnabled();
        ai.settings.setEnabled(wanted);
        events.changed('ai');
        if (wanted && ai.client.configured) {
          await ai.client.checkHealth({ fresh: true });
          ai.client.warmUp(); // in the background, in case the model was unloaded
        }
        res.json(await aiStatus());
      } catch (error) {
        next(error);
      }
    });

  // ---------- Live updates and the AI briefing ----------

  router.get('/events', requireUser, events.stream);

  router.get('/briefing', requireRole(TRIAGE_ROLES, 'Only dispatchers and facilities managers see the briefing.'),
    (req, res) => res.json({ briefing: briefing.get() }));

  return router;
}

module.exports = { apiRouter };
