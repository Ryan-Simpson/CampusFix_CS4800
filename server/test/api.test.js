// API tests: run with `npm test`. Each run uses a fresh in-memory database.

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { openDatabase } = require('../db');
const { createApp } = require('../app');
const { DEMO_PASSWORD } = require('../../app/js/shared');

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

before(async () => {
  server = createApp({ db: openDatabase(':memory:') }).listen(0);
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
  const res = await call('POST', '/api/login', { body: { username, password } });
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
  ]) {
    assert.equal((await call(method, path, { body })).status, 401, `${method} ${path}`);
  }
});

test('sign-in rejects a wrong password or unknown user', async () => {
  for (const body of [
    { username: 'alex', password: 'wrong' },
    { username: 'nobody', password: DEMO_PASSWORD },
    {},
  ]) {
    const res = await call('POST', '/api/login', { body });
    assert.equal(res.status, 401);
    assert.equal(res.headers.getSetCookie().length, 0);
  }
});

test('sign-in returns the user without the password hash', async () => {
  const cookie = await signIn('ALEX'); // usernames are not case-sensitive
  assert.match(cookie, /^cf_session=/);
  const { data } = await call('GET', '/api/me', { cookie });
  assert.deepEqual(data.user, {
    id: data.user.id, username: 'alex', displayName: 'Alex Kim', role: 'reporter', roleLabel: 'Reporter',
  });
});

test('the session cookie is HttpOnly and SameSite', async () => {
  const res = await call('POST', '/api/login', { body: { username: 'alex', password: DEMO_PASSWORD } });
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

  // Staff see every report.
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
  assert.deepEqual(seen.data.report.history.map(h => h.status), ['Submitted', 'In progress', 'Resolved']);
  assert.equal(seen.data.report.history[2].by, 'Sam Rivera (Technician)');
  assert.equal(seen.data.report.history[2].note, 'Replaced the cracked pipe fitting.');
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
  assert.match(await res.text(), /<title>CampusFix<\/title>/);
});
