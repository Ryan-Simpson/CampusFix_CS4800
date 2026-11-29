// Unit tests for the keyword rules, the severity floor and the triage queue.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { classifyByRules, severityFloor } = require('../triage/rules');
const { createTriageQueue, decide } = require('../triage/queue');
const { openDatabase } = require('../db');

const quiet = { error: () => {} };

// [description, expected category, expected severity]
const EXAMPLES = [
  ['Water is dripping from a ceiling tile near the front row.', 'plumbing', 'routine'],
  ['The pipe under the sink is leaking onto the floor.', 'plumbing', 'urgent'],
  ['The toilet in the men\'s restroom is clogged and overflowing.', 'plumbing', 'routine'],
  ['Sparks are coming out of the outlet by the projector.', 'electrical', 'emergency'],
  ['Half of the lights in the lecture hall flicker.', 'electrical', 'routine'],
  ['Water is leaking from the ceiling onto the electrical outlets.', 'electrical', 'emergency'],
  ['I smell gas near the chemistry lab.', 'safety', 'emergency'],
  ['There is smoke coming from the vent in room 12.', 'safety', 'emergency'],
  ['The fire extinguisher is missing from the hallway.', 'safety', 'routine'],
  ['The heater is broken and the classroom is freezing.', 'hvac', 'urgent'],
  ['The thermostat says 85 degrees, it is too hot to teach.', 'hvac', 'routine'],
  ['The door to room 101 will not close properly.', 'structural', 'routine'],
  ['There is a large crack in the stairwell wall.', 'structural', 'routine'],
  ['Trash cans are full and there is litter everywhere.', 'custodial', 'routine'],
  ['Someone spilled coffee all over the lobby.', 'custodial', 'routine'],
  ['The elevator is stuck on the third floor.', 'other', 'urgent'],
  ['Something in this room seems off, please take a look.', 'other', 'routine'],
];

for (const [description, category, severity] of EXAMPLES) {
  test(`rules: "${description}" -> ${category}, ${severity}`, () => {
    const result = classifyByRules({ description, room: 'Room 1' });
    assert.equal(result.category, category);
    assert.equal(result.severity, severity);
    assert.equal(result.by, 'rules');
    assert.ok(result.reason.length > 0);
  });
}

test('rules: a tie between two categories is marked ambiguous', () => {
  const result = classifyByRules({ description: 'The sink and the door are both broken.' });
  assert.equal(result.ambiguous, true);
  assert.match(result.reason, /both/);
});

test('severity floor: safety words and water near electrical', () => {
  assert.equal(severityFloor('sparks from the panel').severity, 'emergency');
  assert.equal(severityFloor('water pooling under the power strip').severity, 'emergency');
  assert.match(severityFloor('water pooling under the power strip').reason, /water/);
  assert.equal(severityFloor('small drip from the faucet'), null);
  assert.equal(severityFloor('fire extinguisher is missing'), null);
});

test('decide: the floor raises a low AI severity and says so', () => {
  const report = { description: 'Sparks are coming out of the outlet.' };
  const d = decide({ category: 'electrical', severity: 'routine', confidence: 0.95, reason: 'Outlet issue.', by: 'ai' }, report);
  assert.equal(d.severity, 'emergency');
  assert.equal(d.state, 'done');
  assert.match(d.reason, /Raised from Routine to Emergency/);
});

test('decide: low confidence, "other", ambiguity and junk all go to review', () => {
  const report = { description: 'Leaking pipe.' };
  const base = { category: 'plumbing', severity: 'urgent', reason: 'x', by: 'ai' };
  assert.equal(decide({ ...base, confidence: 0.5 }, report).state, 'needs_review');
  assert.equal(decide({ ...base, confidence: 0.9 }, report).state, 'done');
  assert.equal(decide({ ...base, category: 'other' }, report).state, 'needs_review');
  assert.equal(decide({ ...base, ambiguous: true }, report).state, 'needs_review');
  const junk = decide({ category: 'rocket', severity: 'apocalyptic', by: 'ai' }, report);
  assert.deepEqual([junk.category, junk.severity, junk.state, junk.team], ['other', 'routine', 'needs_review', null]);
});

// Adds a report straight to the database, as if the server stopped before
// (or while) triaging it.
function insertReport(db, id, description, state = 'pending') {
  const now = new Date().toISOString();
  const { id: userId } = db.prepare("SELECT id FROM users WHERE username = 'alex'").get();
  db.prepare(`INSERT INTO reports (id, reporter_id, building, room, description, photo, status,
                created_at, updated_at, triage_state)
              VALUES (?, ?, 'Building 1: Building One', 'Room 1', ?, x'ffd8', 'Submitted', ?, ?, ?)`)
    .run(id, userId, description, now, now, state);
}

const triageOf = (db, id) => db.prepare('SELECT * FROM reports WHERE id = ?').get(id);

test('queue: reports left waiting or half-done are triaged on start', async () => {
  const db = openDatabase(':memory:');
  insertReport(db, 'CF-2001', 'The pipe under the sink is leaking.', 'pending');
  insertReport(db, 'CF-2002', 'Sparks from the outlet.', 'running');
  const queue = createTriageQueue(db, { log: quiet });
  await queue.idle();
  assert.equal(triageOf(db, 'CF-2001').team, 'plumbing');
  assert.equal(triageOf(db, 'CF-2002').team, 'electrical');
  assert.equal(triageOf(db, 'CF-2002').triage_state, 'done');
});

test('queue: one report at a time, in order', async () => {
  const db = openDatabase(':memory:');
  let active = 0;
  let maxActive = 0;
  const order = [];
  const queue = createTriageQueue(db, {
    log: quiet,
    classify: async report => {
      active++;
      maxActive = Math.max(maxActive, active);
      await new Promise(resolve => setTimeout(resolve, 5));
      order.push(report.id);
      active--;
      return classifyByRules(report);
    },
  });
  for (const id of ['CF-3001', 'CF-3002', 'CF-3003']) {
    insertReport(db, id, 'Leaking pipe.');
    queue.enqueue(id);
  }
  await queue.idle();
  assert.equal(maxActive, 1);
  assert.deepEqual(order, ['CF-3001', 'CF-3002', 'CF-3003']);
});

test('queue: a dispatcher change made during triage is not overwritten', async () => {
  const db = openDatabase(':memory:');
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const queue = createTriageQueue(db, {
    log: quiet,
    classify: async report => { await gate; return classifyByRules(report); },
  });
  insertReport(db, 'CF-4001', 'Leaking pipe.');
  queue.enqueue('CF-4001');
  await new Promise(resolve => setImmediate(resolve)); // let it start
  assert.equal(triageOf(db, 'CF-4001').triage_state, 'running');

  db.prepare(`UPDATE reports SET triage_state = 'done', triaged_by = 'dispatcher', team = 'hvac'
              WHERE id = 'CF-4001'`).run();
  release();
  await queue.idle();
  const row = triageOf(db, 'CF-4001');
  assert.equal(row.triaged_by, 'dispatcher');
  assert.equal(row.team, 'hvac');
  const autoEntries = db.prepare("SELECT COUNT(*) AS n FROM report_history WHERE actor IS NOT NULL").get().n;
  assert.equal(autoEntries, 0);
});

test('queue: if classifying throws, the report goes to dispatcher review', async () => {
  const db = openDatabase(':memory:');
  const queue = createTriageQueue(db, { log: quiet, classify: async () => { throw new Error('model down'); } });
  insertReport(db, 'CF-5001', 'Sparks from the outlet.');
  queue.enqueue('CF-5001');
  await queue.idle();
  const row = triageOf(db, 'CF-5001');
  assert.equal(row.triage_state, 'needs_review');
  assert.equal(row.severity, 'emergency'); // the floor still applies
});

test('migration keeps old history rows and adds the new demo technicians', () => {
  const db = openDatabase(':memory:');
  const columns = db.prepare('PRAGMA table_info(report_history)').all().map(c => c.name);
  for (const name of ['kind', 'detail', 'actor']) assert.ok(columns.includes(name), name);
  const sam = db.prepare("SELECT role, team FROM users WHERE username = 'sam'").get();
  assert.deepEqual({ ...sam }, { role: 'technician', team: 'plumbing' });
  const techs = db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'technician'").get().n;
  assert.equal(techs, 6);
});

test('migration 4: an older database gains a fake Bronco ID for every demo account', () => {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const { DEMO_ACCOUNTS } = require('../../app/js/shared');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'campusfix-'));
  const file = path.join(dir, 'old.db');
  try {
    // Make a database as it was before migration 4 (schema version 3).
    let db = openDatabase(file);
    db.exec('DROP INDEX users_bronco_id; ALTER TABLE users DROP COLUMN bronco_id; PRAGMA user_version = 3');
    db.close();

    db = openDatabase(file);
    assert.equal(db.prepare('PRAGMA user_version').get().user_version, 4);
    for (const account of DEMO_ACCOUNTS) {
      const row = db.prepare('SELECT bronco_id FROM users WHERE username = ?').get(account.username);
      assert.equal(row.bronco_id, account.broncoId, account.username);
    }
    db.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
