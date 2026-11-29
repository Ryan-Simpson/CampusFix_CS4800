// Step 2c: the Fix First ranking, the AI briefing and live updates.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { priorityOf, rankReports, DEMO_PASSWORD, DEMO_ACCOUNTS } = require('../../app/js/shared');
const broncoIdOf = username => DEMO_ACCOUNTS.find(a => a.username === username).broncoId;
const { createBriefing, templateBriefing } = require('../triage/briefing');
const { createEvents } = require('../events');
const { openDatabase } = require('../db');
const { createApp } = require('../app');

const NOW = Date.parse('2026-11-28T12:00:00Z');
const ago = minutes => new Date(NOW - minutes * 60000).toISOString();
const report = (id, severity, urgency, minutesAgo, extra = {}) => ({
  id, status: 'Submitted', createdAt: ago(minutesAgo), building: 'Building 1: Building One', room: 'R1',
  description: `Report ${id}`, triage: { state: 'done', severity, urgency, category: 'plumbing', ...extra },
});

test('priority: mostly the AI urgency, plus up to 15 points for waiting', () => {
  const p = priorityOf(report('a', 'urgent', 60, 120), NOW); // 2 hours
  assert.equal(p.urgencyPoints, 51); // 60 x 0.85
  assert.equal(p.waitPoints, 3); // 2 h x 1.5
  assert.equal(p.score, 54);
  assert.equal(priorityOf(report('b', 'routine', 10, 60 * 48), NOW).waitPoints, 15); // capped
});

test('priority: the severity sets a minimum urgency (the safety floor wins)', () => {
  // The AI said urgency 20, but the safety floor made it an Emergency.
  const p = priorityOf(report('a', 'emergency', 20, 0), NOW);
  assert.equal(p.urgency, 75);
  // Keyword-rules reports have no AI urgency: a typical value is used.
  const r = priorityOf(report('b', 'urgent', null, 0), NOW);
  assert.equal(r.urgency, 55);
  assert.equal(r.fromAi, false);
});

test('ranking: open, triaged reports only, highest score first', () => {
  const ranked = rankReports([
    report('routine-old', 'routine', 30, 600),
    report('emergency', 'emergency', 95, 5),
    report('resolved', 'emergency', 99, 5, {}),
    report('triaging', 'urgent', 70, 1, { state: 'running' }),
    report('urgent', 'urgent', 60, 30),
  ].map(r => (r.id === 'resolved' ? { ...r, status: 'Resolved' } : r)), NOW);
  assert.deepEqual(ranked.map(e => e.report.id), ['emergency', 'urgent', 'routine-old']);
});

test('briefing: plain summary when there is no AI', () => {
  const ranked = rankReports([report('a', 'emergency', 95, 5), report('b', 'routine', 20, 5)], NOW);
  assert.match(templateBriefing(ranked), /^2 open reports: 1 emergency, 1 routine\. Start with Report a/);
  assert.equal(templateBriefing([]), 'No open reports right now.');
});

test('briefing: uses the AI answer, waits for triage, and falls back when the AI fails', async () => {
  const reports = [report('a', 'emergency', 95, 5)];
  let calls = 0;
  let sent = '';
  const client = {
    configured: true, model: 'fake',
    chat: async ({ user }) => { calls++; sent = user; return { json: { briefing: 'Handle the leak first.' } }; },
  };
  const events = createEvents();
  const seen = [];
  events.on(type => seen.push(type));
  let idleCalled = false;
  const b = createBriefing({ loadReports: () => reports, client, triage: { idle: async () => { idleCalled = true; } }, events });

  assert.equal(b.get().by, 'rules'); // nothing generated yet: summary now, AI version follows
  await b.generate();
  assert.ok(idleCalled);
  assert.equal(calls, 1);
  assert.match(sent, /<reports>[\s\S]*Report a[\s\S]*<\/reports>/);
  assert.deepEqual({ text: b.get().text, by: b.get().by }, { text: 'Handle the leak first.', by: 'ai' });
  assert.deepEqual(seen, ['briefing']);

  await b.generate(); // same reports: not asked again
  assert.equal(calls, 1);

  const broken = createBriefing({
    loadReports: () => reports,
    client: { configured: true, model: 'fake', chat: async () => { throw new Error('unreachable'); } },
  });
  await broken.generate();
  assert.equal(broken.get().by, 'rules');
  assert.match(broken.get().why, /unreachable/);
});

test('briefing: switched off by a manager means the plain summary', async () => {
  const b = createBriefing({
    loadReports: () => [report('a', 'urgent', 60, 5)],
    client: { configured: true, model: 'fake', chat: async () => assert.fail('AI must not be asked') },
    isEnabled: () => false,
  });
  await b.generate();
  assert.equal(b.get().by, 'rules');
  assert.equal(b.get().why, 'AI switched off');
});

async function startApp() {
  const app = createApp({ db: openDatabase(':memory:') });
  const server = app.listen(0);
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  const signIn = async username => {
    const res = await fetch(`${base}/api/login`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username, password: DEMO_PASSWORD, broncoId: broncoIdOf(username) }),
    });
    return res.headers.getSetCookie()[0].split(';')[0];
  };
  return { app, server, base, signIn };
}

test('API: the briefing is for dispatchers and managers only', async () => {
  const { server, base, signIn } = await startApp();
  try {
    for (const [user, status] of [['dana', 200], ['morgan', 200], ['sam', 403], ['alex', 403]]) {
      const res = await fetch(`${base}/api/briefing`, { headers: { cookie: await signIn(user) } });
      assert.equal(res.status, status, user);
      if (status === 200) assert.equal(typeof (await res.json()).briefing.text, 'string');
    }
    assert.equal((await fetch(`${base}/api/briefing`)).status, 401);
  } finally {
    server.close();
  }
});

test('API: live updates announce a new report and its triage, without report data', async () => {
  const { app, server, base, signIn } = await startApp();
  const controller = new AbortController();
  try {
    assert.equal((await fetch(`${base}/api/events`)).status, 401);
    const cookie = await signIn('dana');
    const res = await fetch(`${base}/api/events`, { headers: { cookie }, signal: controller.signal });
    assert.match(res.headers.get('content-type'), /^text\/event-stream/);
    const reader = res.body.getReader();

    const alex = await signIn('alex');
    const photo = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]).toString('base64');
    await fetch(`${base}/api/reports`, {
      method: 'POST', headers: { cookie: alex, 'content-type': 'application/json' },
      body: JSON.stringify({ building: 'Building 1: Building One', room: 'R1', description: 'Secret leak in the vault room.', photo }),
    });
    await app.locals.triage.idle();

    let text = '';
    const decoder = new TextDecoder();
    while (!text.includes('triage-done')) {
      const { value, done } = await reader.read();
      if (done) break;
      text += decoder.decode(value);
    }
    assert.match(text, /"type":"report"/);
    assert.match(text, /"type":"triage-start"/);
    assert.match(text, /"type":"triage-done"/);
    assert.doesNotMatch(text, /vault/); // no report contents go out on the stream
  } finally {
    controller.abort();
    server.closeAllConnections();
    server.close();
  }
});
