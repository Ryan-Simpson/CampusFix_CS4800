// API tests: run with `npm test`. Each run uses a fresh in-memory database.

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { openDatabase } = require('../db');
const { createApp } = require('../app');
const { DEMO_PASSWORD, DEMO_ACCOUNTS } = require('../../app/js/shared');
const broncoIdOf = username => DEMO_ACCOUNTS.find(a => a.username === username.toLowerCase()).broncoId;

// The smallest thing that passes the JPEG check: the JPEG start bytes.
const PHOTO = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]).toString('base64');
const VALID_REPORT = {
  building: 'Building 8: College of Science',
  room: 'Room 214',
  description: 'Water is dripping from a ceiling tile near the front row.',
  photo: PHOTO,
};

let server;
let base;
let triage;

before(async () => {
  const app = createApp({ db: openDatabase(':memory:') });
  triage = app.locals.triage;
  server = app.listen(0);
  await once(server, 'listening');
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

async function call(method, path, { cookie, body } = {}) {
  const headers = {};
  if (cookie) headers.cookie = cookie;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const res = await fetch(base + path, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
  });
  const type = res.headers.get('content-type') || '';
  const data = type.includes('json') ? await res.json() : await res.arrayBuffer();
  return { status: res.status, data, headers: res.headers };
}

async function signIn(username, password = DEMO_PASSWORD) {
  const res = await call('POST', '/api/login', { body: { username, password, broncoId: broncoIdOf(username) } });
  assert.equal(res.status, 200, `sign in as ${username}`);
  return res.headers.getSetCookie()[0].split(';')[0];
}

test('health check answers', async () => {
  const res = await call('GET', '/api/health');
  assert.equal(res.status, 200);
  assert.deepEqual(res.data, { ok: true });
});

test('signed-out requests are refused (401)', async () => {
  assert.deepEqual((await call('GET', '/api/me')).data, { user: null });
  for (const [method, path, body] of [
    ['GET', '/api/reports'],
    ['POST', '/api/reports', VALID_REPORT],
    ['GET', '/api/reports/CF-1001'],
    ['GET', '/api/reports/CF-1001/photo'],
    ['PATCH', '/api/reports/CF-1001', { status: 'Resolved', note: 'x' }],
    ['PATCH', '/api/reports/CF-1001/triage', { category: 'plumbing' }],
  ]) {
    assert.equal((await call(method, path, { body })).status, 401, `${method} ${path}`);
  }
});

test('sign-in rejects a wrong password or unknown user', async () => {
  for (const body of [
    { username: 'alex', password: 'wrong', broncoId: '000000101' },
    { username: 'nobody', password: DEMO_PASSWORD, broncoId: '000000101' },
    {},
  ]) {
    const res = await call('POST', '/api/login', { body });
    assert.equal(res.status, 401);
    assert.equal(res.headers.getSetCookie().length, 0);
  }
});

test('every demo account has its own obviously fake 9-digit Bronco ID', () => {
  const ids = DEMO_ACCOUNTS.map(a => a.broncoId);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^000000\d{3}$/);
});

test('sign-in needs the Bronco ID that belongs to the account', async () => {
  const ok = await call('POST', '/api/login',
    { body: { username: 'alex', password: DEMO_PASSWORD, broncoId: '000000101' } });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.user.username, 'alex');
  assert.equal(ok.data.user.broncoId, undefined, 'the ID is not sent back');

  const refused = [
    { username: 'alex', password: DEMO_PASSWORD },                          // missing
    { username: 'alex', password: DEMO_PASSWORD, broncoId: '' },            // empty
    { username: 'alex', password: DEMO_PASSWORD, broncoId: '000000102' },   // Jordan's ID
    { username: 'alex', password: DEMO_PASSWORD, broncoId: '000000999' },   // nobody's ID
    { username: 'alex', password: DEMO_PASSWORD, broncoId: '00000010' },    // 8 digits
    { username: 'alex', password: DEMO_PASSWORD, broncoId: '0000001010' },  // 10 digits
    { username: 'alex', password: DEMO_PASSWORD, broncoId: '00000010a' },   // not digits
    { username: 'alex', password: DEMO_PASSWORD, broncoId: 101 },           // a number, not text
  ];
  for (const body of refused) {
    const res = await call('POST', '/api/login', { body });
    assert.equal(res.status, 401, JSON.stringify(body));
    assert.equal(res.headers.getSetCookie().length, 0);
  }
});

test('a wrong Bronco ID, password or username gets the same message', async () => {
  const messages = new Set();
  for (const body of [
    { username: 'alex', password: DEMO_PASSWORD, broncoId: '000000102' },  // wrong ID
    { username: 'alex', password: 'wrong', broncoId: '000000101' },        // wrong password
    { username: 'nobody', password: DEMO_PASSWORD, broncoId: '000000101' }, // wrong username
    { username: 'alex', password: DEMO_PASSWORD, broncoId: 'abc' },        // badly formatted ID
  ]) {
    messages.add((await call('POST', '/api/login', { body })).data.error);
  }
  assert.deepEqual([...messages], ['Wrong username, password or Bronco ID.']);
  assert.doesNotMatch([...messages][0], /\b(is|was) (wrong|incorrect)\b/);
});

test('sign-in returns the user without the password hash', async () => {
  const cookie = await signIn('ALEX'); // usernames are not case-sensitive
  assert.match(cookie, /^cf_session=/);
  const { data } = await call('GET', '/api/me', { cookie });
  assert.deepEqual(data.user, {
    id: data.user.id, username: 'alex', displayName: 'Alex Kim', role: 'reporter', roleLabel: 'Reporter', team: null,
  });
});

test('the session cookie is HttpOnly and SameSite', async () => {
  const res = await call('POST', '/api/login', { body: { username: 'alex', password: DEMO_PASSWORD, broncoId: '000000101' } });
  const cookie = res.headers.getSetCookie()[0];
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Lax/);
});

test('full workflow: report, privacy, roles, updates, history', async () => {
  const alex = await signIn('alex');
  const jordan = await signIn('jordan');
  const sam = await signIn('sam');

  // Reporter submits a report.
  const created = await call('POST', '/api/reports', { cookie: alex, body: VALID_REPORT });
  assert.equal(created.status, 201);
  const { report } = created.data;
  assert.match(report.id, /^CF-\d{4,}$/);
  assert.equal(report.status, 'Submitted');
  assert.equal(report.history.length, 1);
  assert.equal(report.history[0].by, 'Reporter');
  assert.equal(report.photo, undefined, 'photo bytes are not sent inside the JSON');

  // The photo comes back as a JPEG for the owner.
  const photo = await call('GET', report.photoUrl, { cookie: alex });
  assert.equal(photo.status, 200);
  assert.equal(photo.headers.get('content-type'), 'image/jpeg');
  assert.equal(Buffer.from(photo.data)[0], 0xff);

  // Another reporter cannot see it, find it in a list, or load its photo.
  assert.equal((await call('GET', `/api/reports/${report.id}`, { cookie: jordan })).status, 404);
  assert.equal((await call('GET', report.photoUrl, { cookie: jordan })).status, 404);
  const jordansList = await call('GET', '/api/reports', { cookie: jordan });
  assert.ok(!jordansList.data.reports.some(r => r.id === report.id));

  // Reporters cannot change status.
  const reporterPatch = await call('PATCH', `/api/reports/${report.id}`,
    { cookie: alex, body: { status: 'Resolved', note: 'Fixed it myself' } });
  assert.equal(reporterPatch.status, 403);

  // Once triaged, it is in the Plumbing team's queue, which is Sam's.
  await triage.idle();
  const queue = await call('GET', '/api/reports', { cookie: sam });
  assert.ok(queue.data.reports.some(r => r.id === report.id));

  // Resolving needs a note.
  const noNote = await call('PATCH', `/api/reports/${report.id}`,
    { cookie: sam, body: { status: 'Resolved', note: '' } });
  assert.equal(noNote.status, 400);
  assert.ok(noNote.data.fields.note);

  // Valid updates are saved and recorded with the staff member's name.
  await call('PATCH', `/api/reports/${report.id}`,
    { cookie: sam, body: { status: 'In progress', note: 'On my way.' } });
  const resolved = await call('PATCH', `/api/reports/${report.id}`,
    { cookie: sam, body: { status: 'Resolved', note: 'Replaced the cracked pipe fitting.' } });
  assert.equal(resolved.status, 200);

  // The reporter sees the result and the full history.
  const seen = await call('GET', `/api/reports/${report.id}`, { cookie: alex });
  assert.equal(seen.data.report.status, 'Resolved');
  const statusChanges = seen.data.report.history.filter(h => h.kind === 'status');
  assert.deepEqual(statusChanges.map(h => h.status), ['Submitted', 'In progress', 'Resolved']);
  assert.equal(statusChanges[2].by, 'Sam Rivera (Technician)');
  assert.equal(statusChanges[2].note, 'Replaced the cracked pipe fitting.');
});

test('report IDs count up', async () => {
  const alex = await signIn('alex');
  const a = (await call('POST', '/api/reports', { cookie: alex, body: VALID_REPORT })).data.report.id;
  const b = (await call('POST', '/api/reports', { cookie: alex, body: VALID_REPORT })).data.report.id;
  assert.equal(Number(b.slice(3)), Number(a.slice(3)) + 1);
});

test('invalid reports are rejected with a message for each field', async () => {
  const alex = await signIn('alex');
  const empty = await call('POST', '/api/reports', { cookie: alex, body: {} });
  assert.equal(empty.status, 400);
  assert.deepEqual(Object.keys(empty.data.fields).sort(), ['building', 'description', 'photo', 'room']);

  const notJpeg = await call('POST', '/api/reports', {
    cookie: alex, body: { ...VALID_REPORT, photo: 'data:image/png;base64,iVBORw0KGgo=' },
  });
  assert.equal(notJpeg.status, 400);
  assert.ok(notJpeg.data.fields.photo);

  const wrongTypes = await call('POST', '/api/reports', {
    cookie: alex, body: { building: 42, room: ['x'], description: { a: 1 }, photo: 7 },
  });
  assert.equal(wrongTypes.status, 400);
});

test('unknown report gives 404 to staff', async () => {
  const sam = await signIn('sam');
  assert.equal((await call('GET', '/api/reports/CF-9999', { cookie: sam })).status, 404);
  assert.equal((await call('PATCH', '/api/reports/CF-9999',
    { cookie: sam, body: { status: 'Resolved', note: 'x' } })).status, 404);
});

test('signing out ends the session', async () => {
  const cookie = await signIn('dana');
  assert.equal((await call('GET', '/api/reports', { cookie })).status, 200);
  await call('POST', '/api/logout', { cookie });
  assert.equal((await call('GET', '/api/reports', { cookie })).status, 401);
});

test('malformed JSON gets a 400, unknown API paths a 404', async () => {
  const res = await fetch(`${base}/api/login`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: '{not json',
  });
  assert.equal(res.status, 400);
  assert.equal((await call('GET', '/api/nope')).status, 404);
});

test('the browser app is served', async () => {
  const res = await fetch(`${base}/`);
  assert.equal(res.status, 200);
  const page = await res.text();
  assert.match(page, /<title>CampusFix · Cal Poly Pomona<\/title>/);
  assert.match(page, /Not an official Cal Poly Pomona service/);
});

// ---------- Triage (step 2a: keyword rules, routing, queues, override) ----------

async function submit(cookie, description) {
  const res = await call('POST', '/api/reports', { cookie, body: { ...VALID_REPORT, description } });
  assert.equal(res.status, 201);
  return res.data.report;
}

test('a new report is pending, then triaged by the rules and routed to a team', async () => {
  const alex = await signIn('alex');
  const dana = await signIn('dana');
  const report = await submit(alex, 'The pipe under the sink is leaking onto the floor.');
  assert.equal(report.triage.state, 'pending');

  await triage.idle();
  const { data } = await call('GET', `/api/reports/${report.id}`, { cookie: dana });
  assert.equal(data.report.triage.state, 'done');
  assert.equal(data.report.triage.category, 'plumbing');
  assert.equal(data.report.triage.severity, 'urgent');
  assert.equal(data.report.triage.team, 'plumbing');
  assert.equal(data.report.triage.by, 'rules');
  assert.match(data.report.triage.reason, /leak/);

  const entry = data.report.history.find(h => h.kind === 'triage');
  assert.equal(entry.by, 'Keyword rules');
  assert.equal(entry.note, 'Sent to the Plumbing team.');
  assert.match(entry.detail, /Plumbing · Urgent/);
});

test('the safety floor makes sparks an emergency', async () => {
  const alex = await signIn('alex');
  const dana = await signIn('dana');
  const report = await submit(alex, 'Sparks are coming out of the outlet by the projector.');
  await triage.idle();
  const { data } = await call('GET', `/api/reports/${report.id}`, { cookie: dana });
  assert.equal(data.report.triage.category, 'electrical');
  assert.equal(data.report.triage.severity, 'emergency');
  assert.equal(data.report.triage.team, 'electrical');
});

test('technicians see only their own team\'s queue; dispatchers see every team', async () => {
  const alex = await signIn('alex');
  const plumbing = await submit(alex, 'The toilet in the second floor restroom is clogged.');
  const electrical = await submit(alex, 'Half of the lights in the lecture hall flicker.');
  await triage.idle();

  const ids = async user => (await call('GET', '/api/reports', { cookie: await signIn(user) }))
    .data.reports.map(r => r.id);
  const sam = await ids('sam');   // Plumbing
  const eli = await ids('eli');   // Electrical
  const dana = await ids('dana'); // Dispatcher
  assert.ok(sam.includes(plumbing.id) && !sam.includes(electrical.id));
  assert.ok(eli.includes(electrical.id) && !eli.includes(plumbing.id));
  assert.ok(dana.includes(plumbing.id) && dana.includes(electrical.id));
});

test('a report the rules cannot place goes to dispatcher review, in no team queue', async () => {
  const alex = await signIn('alex');
  const report = await submit(alex, 'Something in this room seems off, please take a look.');
  await triage.idle();

  const dana = await call('GET', `/api/reports/${report.id}`, { cookie: await signIn('dana') });
  assert.equal(dana.data.report.triage.state, 'needs_review');
  assert.equal(dana.data.report.triage.team, null);

  const seen = await call('GET', `/api/reports/${report.id}`, { cookie: alex });
  assert.match(seen.data.report.history.at(-1).note, /dispatcher will review/);
  for (const user of ['sam', 'eli', 'quinn']) {
    const list = await call('GET', '/api/reports', { cookie: await signIn(user) });
    assert.ok(!list.data.reports.some(r => r.id === report.id), `${user} should not see it`);
  }
});

test('reporters see where their report went, but not the reasoning', async () => {
  const alex = await signIn('alex');
  const report = await submit(alex, 'The pipe under the sink is leaking onto the floor.');
  await triage.idle();
  const { data } = await call('GET', `/api/reports/${report.id}`, { cookie: alex });
  assert.deepEqual(data.report.triage, { state: 'done', team: 'plumbing' });
  const entry = data.report.history.find(h => h.kind === 'triage');
  assert.equal(entry.by, 'CampusFix');
  assert.equal(entry.note, 'Sent to the Plumbing team.');
  assert.equal(entry.detail, undefined);
});

test('a dispatcher can change triage; it is recorded, and other roles get 403', async () => {
  const alex = await signIn('alex');
  const report = await submit(alex, 'Something in this room seems off, please take a look.');
  await triage.idle();
  const path = `/api/reports/${report.id}/triage`;
  const change = { category: 'hvac', severity: 'urgent', team: 'hvac', reason: 'Called the reporter: the vent is rattling.' };

  for (const user of ['alex', 'sam']) {
    const res = await call('PATCH', path, { cookie: await signIn(user), body: change });
    assert.equal(res.status, 403, user);
  }

  const dana = await signIn('dana');
  const invalid = await call('PATCH', path, { cookie: dana, body: { category: 'nope', severity: '', team: 'x', reason: '' } });
  assert.equal(invalid.status, 400);
  assert.deepEqual(Object.keys(invalid.data.fields).sort(), ['category', 'reason', 'severity', 'team']);

  const res = await call('PATCH', path, { cookie: dana, body: change });
  assert.equal(res.status, 200);
  const t = res.data.report.triage;
  assert.deepEqual([t.state, t.category, t.severity, t.team, t.by], ['done', 'hvac', 'urgent', 'hvac', 'dispatcher']);
  const entry = res.data.report.history.at(-1);
  assert.equal(entry.by, 'Dana Patel (Dispatcher)');
  assert.equal(entry.note, 'Sent to the HVAC team.');
  assert.match(entry.detail, /vent is rattling/);

  // Now in the HVAC technician's queue; managers can override too.
  const casey = await call('GET', '/api/reports', { cookie: await signIn('casey') });
  assert.ok(casey.data.reports.some(r => r.id === report.id));
  const morgan = await call('PATCH', path, { cookie: await signIn('morgan'), body: { ...change, severity: 'emergency' } });
  assert.equal(morgan.status, 200);

  // Same team, so the reporter gets no new line in their history.
  const seen = await call('GET', `/api/reports/${report.id}`, { cookie: alex });
  assert.equal(seen.data.report.history.filter(h => h.note === 'Sent to the HVAC team.').length, 1);
});

test('triage override on an unknown report gives 404', async () => {
  const res = await call('PATCH', '/api/reports/CF-9999/triage', {
    cookie: await signIn('dana'), body: { category: 'hvac', severity: 'urgent', team: 'hvac', reason: 'x' },
  });
  assert.equal(res.status, 404);
});
