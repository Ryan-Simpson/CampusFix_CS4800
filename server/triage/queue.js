// Background triage: after a report is saved (and the reporter already has
// their answer), classify it, apply the safety rules, and route it to a team.
//
// One report at a time, because the AI model runs on one GPU. Reports left
// waiting or half-done when the server stopped are picked up on start.
//
// classify(report) returns { category, severity, confidence, reason, by,
// ambiguous }, plus optionally extras (AI fields to save, see triage/ai.js)
// and steps (what it did, with timings). The default is the keyword rules;
// server/app.js passes the AI classifier, which falls back to the rules.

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
  let raised = null; // what the safety floor changed, if anything
  if (floor && higherSeverity(severity, floor.severity) !== severity) {
    raised = `Raised from ${SEVERITY_LABELS[severity]} to ${SEVERITY_LABELS[floor.severity]}. ${floor.reason}`;
    reason = `${reason} ${raised}`.trim();
    severity = floor.severity;
  }

  const team = CATEGORY_TEAM[category];
  const unsure = typeof result.confidence === 'number' && result.confidence < AUTO_ROUTE_CONFIDENCE;
  const state = !team || result.ambiguous || unsure ? 'needs_review' : 'done';
  // Why it went to review, in words (for the steps list).
  const review = state === 'done' ? null
    : !team ? `${CATEGORY_LABELS[category]} has no team`
    : result.ambiguous ? 'the keywords fit two categories'
    : `confidence ${Math.round(result.confidence * 100)}% is below ${AUTO_ROUTE_CONFIDENCE * 100}%`;
  return {
    category, severity, team: state === 'done' ? team : null, state,
    by: result.by, confidence: typeof result.confidence === 'number' ? result.confidence : null, reason,
    floor: floor ? floor.reason : null, raised, review,
  };
}

// The last two steps, added after decide(): the safety check and routing.
function finalSteps(decision) {
  const safety = decision.raised
    ? { key: 'safety', label: 'Safety check', detail: decision.raised }
    : { key: 'safety', label: 'Safety check',
        detail: decision.floor ? `${decision.floor} Severity was already high enough.` : 'No safety words found.' };
  const route = decision.state === 'done'
    ? { key: 'route', label: 'Routed', detail: `Sent to the ${TEAM_LABELS[decision.team]} team.` }
    : { key: 'route', label: 'Routed', detail: `Sent to dispatcher review: ${decision.review}.` };
  return [safety, route];
}

// What the reporter sees in the history, and the staff-only detail.
function historyText(decision) {
  const note = decision.state === 'done'
    ? `Sent to the ${TEAM_LABELS[decision.team]} team.`
    : 'A dispatcher will review this report and send it to the right team.';
  const detail = `${CATEGORY_LABELS[decision.category]} · ${SEVERITY_LABELS[decision.severity]}. ${decision.reason}`;
  return { note, detail };
}

// onChange(type): told when a report starts and finishes triage (for live updates).
function createTriageQueue(db, { classify = classifyByRules, log = console, onChange = () => {} } = {}) {
  const q = {
    unfinished: db.prepare(`SELECT id FROM reports WHERE triage_state IN ('pending', 'running')
                            ORDER BY created_at`),
    resetRunning: db.prepare(`UPDATE reports SET triage_state = 'pending' WHERE triage_state = 'running'`),
    claim: db.prepare(`UPDATE reports SET triage_state = 'running' WHERE id = ? AND triage_state = 'pending'`),
    report: db.prepare('SELECT id, building, room, description, photo, status, created_at FROM reports WHERE id = ?'),
    // Only if still running: a dispatcher who changed it meanwhile wins.
    save: db.prepare(`UPDATE reports SET category = ?, severity = ?, team = ?, triage_state = ?,
                        triaged_by = ?, triage_confidence = ?, triage_reason = ?, triaged_at = ?, updated_at = ?,
                        ai_model = ?, urgency = ?, why_first = ?, photo_note = ?, triage_ms = ?,
                        rules_category = ?, rules_severity = ?, rules_reason = ?, triage_steps = ?,
                        fallback_reason = ?, ai_raw = ?
                      WHERE id = ? AND triage_state = 'running'`),
    history: db.prepare(`INSERT INTO report_history (report_id, kind, status, note, detail, actor, at)
                         VALUES (?, 'triage', ?, ?, ?, ?, ?)`),
  };

  const waiting = [];
  let running = false;
  let idleWaiters = [];

  function save(report, decision, extras, steps, ms) {
    const now = new Date().toISOString();
    const { note, detail } = historyText(decision);
    const x = extras || {};
    db.exec('BEGIN');
    try {
      const { changes } = q.save.run(decision.category, decision.severity, decision.team, decision.state,
        decision.by, decision.confidence, decision.reason, now, now,
        x.ai_model ?? null, x.urgency ?? null, x.why_first || null, x.photo_note || null, ms,
        x.rules_category ?? null, x.rules_severity ?? null, x.rules_reason ?? null, JSON.stringify(steps),
        x.fallback_reason ?? null, x.ai_raw ?? null, report.id);
      if (changes) q.history.run(report.id, report.status, note, detail, decision.by, now);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  async function triageOne(id) {
    if (!q.claim.run(id).changes) return; // already triaged, or changed by a dispatcher
    onChange('triage-start');
    const report = q.report.get(id);
    const started = Date.now();
    let decision;
    let extras = null;
    let steps = [];
    try {
      const result = await classify(report);
      // A plain rules answer (no extras) still fills in the "rules said" columns.
      extras = result.extras || (result.by === 'rules'
        ? { rules_category: result.category, rules_severity: result.severity, rules_reason: result.reason }
        : null);
      steps = result.steps || [];
      const t = Date.now();
      decision = decide(result, report);
      const [safety, route] = finalSteps(decision);
      steps.push({ ...safety, ms: Date.now() - t }, { ...route, ms: 0 });
    } catch (error) {
      log.error(`Triage of ${id} failed:`, error);
      decision = {
        category: 'other', severity: severityFloor(report.description)?.severity || 'routine', team: null,
        state: 'needs_review', by: 'rules', confidence: null,
        reason: 'Automatic triage failed, so a dispatcher needs to decide.',
      };
      extras = { fallback_reason: `Triage failed (${error.message})` };
    }
    save(report, decision, extras, steps, Date.now() - started);
    onChange('triage-done');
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
