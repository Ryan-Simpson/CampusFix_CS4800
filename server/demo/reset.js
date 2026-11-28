// `npm run demo-reset`: wipes the database, loads the demo reports from
// reports.json, and sends every one through the real triage queue (the AI if
// OLLAMA_URL is set, otherwise the keyword rules). Stop the server first.
//
// The AI's answers are never stored in reports.json: they are made fresh on
// every reset. expected_category and expected_severity are the team's own
// labels, used only to print how often the AI and the rules got them right.

const fs = require('node:fs');
const path = require('node:path');
const { openDatabase, DEFAULT_DB_PATH } = require('../db');
const { createTriageQueue } = require('../triage/queue');
const { createAiClassifier } = require('../triage/ai');
const { ollamaClientFromEnv } = require('../ai/ollama');
const { TEAM_LABELS } = require('../../app/js/shared');

const PHOTOS_DIR = path.join(__dirname, 'photos');
const DEMO_REPORTS = require('./reports.json');
const MINUTE = 60000;

// Status changes for reports that are already being worked on, as a
// fraction of the report's age (so they always happen in the past).
const STATUS_STEPS = [
  ['Acknowledged', 0.15, 'Thanks, we have it on our list.'],
  ['In progress', 0.3, 'A technician is on the way.'],
  ['Resolved', 0.6, null], // note comes from the report's "resolution"
];

// Loads the demo reports into db and triages them all. Returns a summary.
// classify: the same function the server uses (tests pass a fake).
async function loadDemo(db, { classify, log = console, reports = DEMO_REPORTS, photosDir = PHOTOS_DIR, now = Date.now() }) {
  const userId = name => db.prepare('SELECT id FROM users WHERE username = ?').get(name).id;
  const reporters = [userId('alex'), userId('jordan')];
  const insertReport = db.prepare(`INSERT INTO reports
    (id, reporter_id, building, room, description, photo, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, 'Submitted', ?, ?)`);
  const insertHistory = db.prepare(`INSERT INTO report_history (report_id, kind, status, note, detail, user_id, at)
                                    VALUES (?, 'status', ?, ?, '', ?, ?)`);

  // 1. Insert the reports with past timestamps, oldest first (lowest ID).
  const ordered = [...reports].sort((a, b) => b.minutesAgo - a.minutesAgo);
  const ids = new Map();
  ordered.forEach((r, i) => {
    const id = `CF-${1001 + i}`;
    const at = new Date(now - r.minutesAgo * MINUTE).toISOString();
    const photo = fs.readFileSync(path.join(photosDir, r.photo));
    const reporter = reporters[i % reporters.length];
    insertReport.run(id, reporter, r.building, r.room, r.description, photo, at, at);
    insertHistory.run(id, 'Submitted', '', reporter, at);
    ids.set(r, id);
  });

  // 2. The real triage queue picks up every pending report and works through them.
  const started = Date.now();
  const queue = createTriageQueue(db, { classify, log });
  await queue.idle();
  const totalMs = Date.now() - started;

  // 3. Triage happened just now; move its timestamps to just after each report
  // was submitted, so the activity list reads in a sensible order.
  const row = db.prepare('SELECT * FROM reports WHERE id = ?');
  const backdate = db.prepare('UPDATE reports SET triaged_at = ?, updated_at = ? WHERE id = ?');
  const backdateHistory = db.prepare("UPDATE report_history SET at = ? WHERE report_id = ? AND kind = 'triage'");
  const setStatus = db.prepare('UPDATE reports SET status = ?, updated_at = ? WHERE id = ?');
  const technician = db.prepare("SELECT id FROM users WHERE role = 'technician' AND team = ?");

  for (const r of ordered) {
    const id = ids.get(r);
    const created = now - r.minutesAgo * MINUTE;
    const triagedAt = new Date(created + Math.max(1000, row.get(id).triage_ms || 0)).toISOString();
    backdate.run(triagedAt, triagedAt, id);
    backdateHistory.run(triagedAt, id);

    // 4. Reports already being worked on get their status history.
    const target = STATUS_STEPS.findIndex(([status]) => status === r.status);
    const team = row.get(id).team;
    const staff = (team && technician.get(team)?.id) || userId('dana');
    for (const [status, fraction, note] of STATUS_STEPS.slice(0, target + 1)) {
      const at = new Date(created + fraction * r.minutesAgo * MINUTE).toISOString();
      insertHistory.run(id, status, note ?? r.resolution ?? 'Fixed.', staff, at);
      setStatus.run(status, at, id);
    }
  }

  return summarize(db, ordered, ids, totalMs);
}

function summarize(db, reports, ids, totalMs) {
  const row = db.prepare('SELECT * FROM reports WHERE id = ?');
  const rows = reports.map(r => ({ r, row: row.get(ids.get(r)) }));
  const count = test => rows.filter(test).length;
  const both = (cat, sev, r) => cat === r.expected_category && sev === r.expected_severity;
  const times = rows.map(x => x.row.triage_ms).filter(ms => typeof ms === 'number');
  const fallbacks = {};
  for (const { row: x } of rows) if (x.fallback_reason) fallbacks[x.fallback_reason] = (fallbacks[x.fallback_reason] || 0) + 1;

  return {
    total: rows.length,
    byAi: count(x => x.row.triaged_by === 'ai'),
    byRules: count(x => x.row.triaged_by === 'rules'),
    pending: count(x => ['pending', 'running'].includes(x.row.triage_state)),
    needsReview: count(x => x.row.triage_state === 'needs_review'),
    reviewIds: rows.filter(x => x.row.triage_state === 'needs_review').map(x => x.row.id),
    fallbacks,
    // Final answer (AI or rules, after the safety floor) vs the team's labels.
    final: {
      category: count(x => x.row.category === x.r.expected_category),
      severity: count(x => x.row.severity === x.r.expected_severity),
      both: count(x => both(x.row.category, x.row.severity, x.r)),
    },
    // What the keyword rules alone said, for comparison.
    rules: {
      category: count(x => x.row.rules_category === x.r.expected_category),
      severity: count(x => x.row.rules_severity === x.r.expected_severity),
      both: count(x => both(x.row.rules_category, x.row.rules_severity, x.r)),
    },
    misses: rows.filter(x => !both(x.row.category, x.row.severity, x.r)).map(x => ({
      id: x.row.id, got: `${x.row.category}/${x.row.severity}`,
      expected: `${x.r.expected_category}/${x.r.expected_severity}`, by: x.row.triaged_by,
    })),
    totalMs,
    firstMs: times[0] ?? null,
    avgMs: times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null,
    maxMs: times.length ? Math.max(...times) : null,
    teams: Object.fromEntries(Object.keys(TEAM_LABELS).map(t => [t, count(x => x.row.team === t)])),
  };
}

function printSummary(s, warmUp) {
  const pct = n => `${n}/${s.total} (${Math.round((n / s.total) * 100)}%)`;
  const sec = ms => (ms == null ? '-' : `${(ms / 1000).toFixed(1)} s`);
  console.log('');
  console.log(`Loaded ${s.total} demo reports.`);
  console.log(`  Triaged by the AI:     ${s.byAi}`);
  console.log(`  Triaged by the rules:  ${s.byRules}`);
  for (const [reason, n] of Object.entries(s.fallbacks)) console.log(`    ${n} x ${reason}`);
  console.log(`  Sent to Needs review:  ${s.needsReview}${s.reviewIds.length ? ` (${s.reviewIds.join(', ')})` : ''}`);
  if (s.pending) console.log(`  STILL PENDING:         ${s.pending}`);
  console.log('');
  console.log('Matches with the team\'s expected labels:');
  console.log(`  Final answer:  category ${pct(s.final.category)}, severity ${pct(s.final.severity)}, both ${pct(s.final.both)}`);
  console.log(`  Rules alone:   category ${pct(s.rules.category)}, severity ${pct(s.rules.severity)}, both ${pct(s.rules.both)}`);
  for (const m of s.misses) console.log(`    ${m.id}: got ${m.got} (${m.by}), expected ${m.expected}`);
  console.log('');
  if (warmUp) console.log(`AI warm-up (cold load): ${sec(warmUp.ms)}${warmUp.ok ? '' : ` - failed: ${warmUp.message}`}`);
  console.log(`Time per report: first ${sec(s.firstMs)}, average ${sec(s.avgMs)}, slowest ${sec(s.maxMs)}. All ${s.total}: ${sec(s.totalMs)}.`);
}

// Is a CampusFix server answering on this port? Then the database is in use.
async function serverRunning(port) {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(1000) });
    return res.ok;
  } catch {
    return false;
  }
}

async function main() {
  const port = Number(process.env.PORT) || 3000;
  if (await serverRunning(port)) {
    console.error(`CampusFix is running on port ${port}. Stop it first (Ctrl+C in its terminal), then run this again.`);
    process.exit(1);
  }

  const dbPath = process.env.DB_PATH || DEFAULT_DB_PATH;
  for (const suffix of ['', '-wal', '-shm']) fs.rmSync(dbPath + suffix, { force: true });
  const db = openDatabase(dbPath);
  console.log(`Reset ${dbPath}.`);

  const client = ollamaClientFromEnv();
  let warmUp = null;
  if (client.configured) {
    console.log(`Warming up ${client.model} at ${client.url} (the first load can take about a minute)...`);
    warmUp = await client.warmUp();
  } else {
    console.log('OLLAMA_URL is not set, so the keyword rules will triage everything.');
  }

  const classify = createAiClassifier({ client, timeoutMs: client.timeoutMs });
  console.log(`Triaging ${DEMO_REPORTS.length} reports one at a time...`);
  const summary = await loadDemo(db, { classify });
  db.close();
  printSummary(summary, warmUp);
  console.log('\nDone. Start the server with `npm start`.');
}

if (require.main === module) {
  main().catch(error => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = { loadDemo };
