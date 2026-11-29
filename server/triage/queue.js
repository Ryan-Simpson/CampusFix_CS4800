// Background triage: after a report is saved (and the reporter already has
// their answer), classify it, apply the safety rules, and route it to a team.
//
// One report at a time, because the AI model runs on one GPU. Reports left
// waiting or half-done when the server stopped are picked up on start.
//
// classify(report) returns { category, severity, confidence, reason, by,
// ambiguous }. Step 2a uses the keyword rules; step 2b passes the AI (with the
// rules as its fallback) through the same option.

const {
  CATEGORIES, SEVERITIES, CATEGORY_LABELS, SEVERITY_LABELS, TEAM_LABELS, CATEGORY_TEAM,
} = require('../../app/js/shared');
const { classifyByRules, severityFloor, higherSeverity } = require('./rules');

// Below this confidence an automatic decision goes to a dispatcher instead.
const AUTO_ROUTE_CONFIDENCE = 0.8;

// Turns a classification into what gets saved: the safety floor raises the
// severity if needed, and anything unclear goes to dispatcher review.
function decide(result, report) {
  const category = CATEGORIES.includes(result.category) ? result.category : 'other';
  let severity = SEVERITIES.includes(result.severity) ? result.severity : 'routine';
  let reason = String(result.reason || '').trim();

  const floor = severityFloor(`${report.description} ${report.room || ''}`);
  if (floor && higherSeverity(severity, floor.severity) !== severity) {
    reason = `${reason} Raised from ${SEVERITY_LABELS[severity]} to ${SEVERITY_LABELS[floor.severity]}. ${floor.reason}`.trim();
    severity = floor.severity;
  }

  const team = CATEGORY_TEAM[category];
  const unsure = typeof result.confidence === 'number' && result.confidence < AUTO_ROUTE_CONFIDENCE;
  const state = !team || result.ambiguous || unsure ? 'needs_review' : 'done';
  return {
    category, severity, team: state === 'done' ? team : null, state,
    by: result.by, confidence: typeof result.confidence === 'number' ? result.confidence : null, reason,
  };
}

// What the reporter sees in the history, and the staff-only detail.
function historyText(decision) {
  const note = decision.state === 'done'
    ? `Sent to the ${TEAM_LABELS[decision.team]} team.`
    : 'A dispatcher will review this report and send it to the right team.';
  const detail = `${CATEGORY_LABELS[decision.category]} · ${SEVERITY_LABELS[decision.severity]}. ${decision.reason}`;
  return { note, detail };
}

function createTriageQueue(db, { classify = classifyByRules, log = console } = {}) {
  const q = {
    unfinished: db.prepare(`SELECT id FROM reports WHERE triage_state IN ('pending', 'running')
                            ORDER BY created_at`),
    resetRunning: db.prepare(`UPDATE reports SET triage_state = 'pending' WHERE triage_state = 'running'`),
    claim: db.prepare(`UPDATE reports SET triage_state = 'running' WHERE id = ? AND triage_state = 'pending'`),
    report: db.prepare('SELECT id, building, room, description, status, created_at FROM reports WHERE id = ?'),
    // Only if still running: a dispatcher who changed it meanwhile wins.
    save: db.prepare(`UPDATE reports SET category = ?, severity = ?, team = ?, triage_state = ?,
                        triaged_by = ?, triage_confidence = ?, triage_reason = ?, triaged_at = ?, updated_at = ?
                      WHERE id = ? AND triage_state = 'running'`),
    history: db.prepare(`INSERT INTO report_history (report_id, kind, status, note, detail, actor, at)
                         VALUES (?, 'triage', ?, ?, ?, ?, ?)`),
  };

  const waiting = [];
  let running = false;
  let idleWaiters = [];

  function save(report, decision) {
    const now = new Date().toISOString();
    const { note, detail } = historyText(decision);
    db.exec('BEGIN');
    try {
      const { changes } = q.save.run(decision.category, decision.severity, decision.team, decision.state,
        decision.by, decision.confidence, decision.reason, now, now, report.id);
      if (changes) q.history.run(report.id, report.status, note, detail, decision.by, now);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  async function triageOne(id) {
    if (!q.claim.run(id).changes) return; // already triaged, or changed by a dispatcher
    const report = q.report.get(id);
    let decision;
    try {
      decision = decide(await classify(report), report);
    } catch (error) {
      log.error(`Triage of ${id} failed:`, error);
      decision = {
        category: 'other', severity: severityFloor(report.description)?.severity || 'routine', team: null,
        state: 'needs_review', by: 'rules', confidence: null,
        reason: 'Automatic triage failed, so a dispatcher needs to decide.',
      };
    }
    save(report, decision);
  }

  async function work() {
    running = true;
    while (waiting.length) {
      const id = waiting.shift();
      try {
        await triageOne(id);
      } catch (error) {
        log.error(`Could not save triage for ${id}:`, error);
      }
    }
    running = false;
    idleWaiters.forEach(resolve => resolve());
    idleWaiters = [];
  }

  function enqueue(id) {
    if (!waiting.includes(id)) waiting.push(id);
    if (!running) {
      running = true;
      setImmediate(work);
    }
  }

  // Resolves once nothing is waiting or running (used by tests and scripts).
  function idle() {
    if (!running && !waiting.length) return Promise.resolve();
    return new Promise(resolve => idleWaiters.push(resolve));
  }

  // Pick up whatever was left when the server last stopped.
  q.resetRunning.run();
  for (const { id } of q.unfinished.all()) enqueue(id);

  return { enqueue, idle };
}

module.exports = { createTriageQueue, decide, AUTO_ROUTE_CONFIDENCE };
