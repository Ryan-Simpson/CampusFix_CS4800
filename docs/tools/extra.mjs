// TC-29 (five reports: four route, one escalates) in rules mode, and TC-38 (draft kept).
import path from 'node:path';
import fs from 'node:fs';
import { launch, sleep } from './cdp.mjs';
const [base, photosDir, out] = process.argv.slice(2);
const results = [];
const check = (id, name, ok, detail = '') => { results.push({ id, name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  ${name}  ${detail}`); };
const set = (sel, value) => `(() => { const el = document.querySelector(${JSON.stringify(sel)}); el.value = ${JSON.stringify(value)};
  el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`;

const browser = await launch({ port: 9334, profile: path.join(path.dirname(out), 'edge-profile2') });
try {
  const p = await browser.newPage();
  await p.goto(base + '/');
  await p.eval(`fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'jordan', password: 'campusfix', broncoId: '000000102' }) }).then(r => r.status)`);
  const reports = [
    ['Building 9: College of Engineering', 'Room 105', 'The pipe under the sink is leaking onto the floor.', '02-toilet-overflow.jpg', 'plumbing'],
    ['Building 8: College of Science', 'Room 210', 'Sparks are coming out of the outlet by the projector.', '15-outlet-burning.jpg', 'electrical'],
    ['Building 1: Building One', 'Room 103', 'The heater is broken and the classroom is freezing.', '06-thermostat.jpg', 'hvac'],
    ['Building 15: Library', 'Lobby', 'Trash cans are full and there is litter everywhere.', '07-soda-spill.jpg', 'custodial'],
    ['Building 15: Library', 'Room 101', 'Something in this room seems off, please take a look.', '11-projector-screen.jpg', null],
  ];
  const ids = [];
  for (const [building, room, description, photo, team] of reports) {
    const b64 = fs.readFileSync(path.join(photosDir, photo)).toString('base64');
    const r = await p.eval(`fetch('/api/reports', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ building: ${JSON.stringify(building)}, room: ${JSON.stringify(room)}, description: ${JSON.stringify(description)}, photo: 'data:image/jpeg;base64,${b64}' }) }).then(r => r.json())`);
    ids.push([r.report.id, team]);
  }
  await sleep(1500);
  const disp = await browser.newPage();
  await disp.goto(base + '/');
  await disp.eval(`fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'dana', password: 'campusfix', broncoId: '000000109' }) }).then(r => r.status)`);
  let routed = 0, escalated = 0;
  const detail = [];
  for (const [id, team] of ids) {
    const r = (await disp.eval(`fetch('/api/reports/${id}').then(r => r.json())`)).report;
    detail.push(`${id}: ${r.triage.state}${r.triage.team ? ' → ' + r.triage.team : ''}`);
    if (team && r.triage.state === 'done' && r.triage.team === team) routed++;
    if (!team && r.triage.state === 'needs_review') escalated++;
  }
  check('TC-29', 'Five reports: four route automatically, one escalates to Needs review', routed === 4 && escalated === 1, detail.join('; '));

  // TC-38: draft kept
  const a = await browser.newPage();
  await a.goto(base + '/');
  await a.eval(`fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'alex', password: 'campusfix', broncoId: '000000101' }) }).then(r => r.status)`);
  await a.goto(base + '/?fresh=1#/new');
  await a.waitFor('document.getElementById("report-form")');
  await a.eval(set('#room', 'Draft room 9'));
  await a.eval(set('#description', 'This text should survive leaving the page.'));
  await sleep(300);
  await a.goto(base + '/#/');
  await a.waitFor('document.querySelector(".page-head")');
  await a.goto(base + '/#/new');
  await a.waitFor('document.getElementById("report-form")');
  const kept = await a.eval('!document.getElementById("draft-notice").hidden && document.getElementById("room").value === "Draft room 9" && document.getElementById("description").value.startsWith("This text")');
  check('TC-38', 'Unfinished report form is kept as a draft', kept);
} catch (e) {
  console.error(e); check('RUN', 'finished', false, e.message);
} finally {
  await browser.close();
  fs.writeFileSync(out, JSON.stringify(results, null, 2));
}
