// End-to-end system test, accessibility scan and screenshots for CampusFix.
// Usage: node e2e.mjs <baseUrl> <screenshotDir> <photosDir> <resultsJson>
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { launch, sleep } from './cdp.mjs';

const require = createRequire(import.meta.url);
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const [base, shotDir, photosDir, resultsFile] = process.argv.slice(2);
const IDS = { alex: '000000101', jordan: '000000102', sam: '000000103', eli: '000000104', quinn: '000000108', dana: '000000109', morgan: '000000110' };

const checks = [];
function check(id, name, ok, detail = '') {
  checks.push({ id, name, ok: Boolean(ok), detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  ${name}${detail ? '  (' + detail + ')' : ''}`);
}
const axeResults = [];
async function axe(page, label) {
  await page.eval(AXE + ';0');
  const r = await page.eval(`axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa'] } })
    .then(r => r.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length, targets: v.nodes.slice(0,3).map(n => n.target.join(' ')) })))`);
  axeResults.push({ page: label, violations: r });
  console.log(`axe ${label}: ${r.length} violation types`, r.map(v => `${v.id}(${v.impact}, ${v.nodes})`).join(', '));
}
const shot = (page, name, opts) => page.screenshot(path.join(shotDir, name), opts);
const set = (sel, value) => `(() => { const el = document.querySelector(${JSON.stringify(sel)}); el.value = ${JSON.stringify(value)};
  el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`;

async function signIn(page, username) {
  await page.goto(base + '/');
  await page.waitFor('document.getElementById("login-form")');
  await page.eval(set('#username', username));
  await page.eval(set('#password', 'campusfix'));
  await page.eval(set('#bronco-id', IDS[username]));
  await page.eval('document.getElementById("login-form").requestSubmit(), true');
  await page.waitFor('!document.getElementById("login-form") && document.querySelector("#account button, #account a")');
  await sleep(500);
}

const browser = await launch({ profile: path.join(path.dirname(resultsFile), 'edge-profile') });
try {
  // ---------- Sign-in page ----------
  const anon = await browser.newPage();
  await anon.goto(base + '/');
  await anon.waitFor('document.getElementById("login-form")');
  await shot(anon, '01-sign-in.png');
  await axe(anon, 'Sign in');
  // Wrong Bronco ID
  await anon.eval(set('#username', 'alex'));
  await anon.eval(set('#password', 'campusfix'));
  await anon.eval(set('#bronco-id', '000000999'));
  await anon.eval('document.getElementById("login-form").requestSubmit(), true');
  await anon.waitFor('!document.getElementById("login-alert").hidden');
  const msg = await anon.eval('document.getElementById("login-alert").innerText');
  check('TC-34.1', 'Wrong Bronco ID is refused with the generic message', /Wrong username, password or Bronco ID/.test(msg), msg.trim());

  // ---------- Manager on the Fix First board ----------
  const mgr = await browser.newPage({ width: 1440, height: 1000 });
  await signIn(mgr, 'morgan');
  await mgr.waitFor('location.hash === "#/fixfirst" && document.querySelector(".fix-card")');
  const before = await mgr.eval('document.querySelectorAll(".fix-card").length');
  check('TC-34.2', 'Manager lands on the Fix First board with ranked cards', before > 0, `${before} cards`);
  const sevs = await mgr.eval('[...document.querySelectorAll(".fix-card")].map(c => c.className.match(/sev-edge-(\\w+)/)[1])');
  const lastEmergency = sevs.lastIndexOf('emergency');
  const firstOther = sevs.findIndex(s => s !== 'emergency');
  check('TC-34.3', 'Every Emergency ranks above every non-Emergency on the board', lastEmergency === -1 || firstOther === -1 || lastEmergency < firstOther, `${sevs.filter(s => s === 'emergency').length} emergencies at the top of ${sevs.length}`);
  await shot(mgr, '05-fix-first-board.png');
  await axe(mgr, 'Fix First board (manager)');

  // ---------- Reporter submits a report ----------
  const rep = await browser.newPage({ width: 1280, height: 900 });
  await signIn(rep, 'alex');
  await rep.waitFor('location.hash === "" || location.hash === "#/"');
  await shot(rep, '02-my-reports.png');
  await axe(rep, 'My reports (reporter)');
  await rep.goto(base + '/#/new');
  await rep.waitFor('document.getElementById("report-form")');
  // Empty submit shows field errors
  await rep.eval('document.getElementById("report-form").requestSubmit(), true');
  await sleep(300);
  const errs = await rep.eval('[...document.querySelectorAll(".field-error")].filter(e => e.textContent.trim()).length');
  check('TC-34.4', 'Submitting an empty form shows a message for each field', errs >= 4, `${errs} field messages`);
  await axe(rep, 'New report (with errors)');
  await rep.eval(set('#building', 'Building 8: College of Science'));
  await rep.eval(set('#room', 'Room 210'));
  await rep.eval(set('#description', 'Water is leaking from the ceiling onto the electrical outlets.'));
  await rep.setFile('#photo', path.join(photosDir, '14-ceiling-drip.jpg'));
  await rep.waitFor('!document.getElementById("photo-preview").hidden');
  await shot(rep, '03-new-report.png', { fullPage: true });
  const t0 = Date.now();
  await rep.eval('document.querySelector("#report-form [type=submit]").click(), true');
  await rep.waitFor('/^#\\/reports\\/CF-\\d+$/.test(location.hash)');
  const id = await rep.eval('location.hash.split("/").pop()');
  check('TC-34.5', 'Reporter submits a report with a photo and gets a report ID', /^CF-\d+$/.test(id), id);

  // Live update on the manager's board (no reload)
  await mgr.waitFor(`document.querySelector('.fix-card[data-flip-id="${id}"]')`, 20000);
  const liveMs = Date.now() - t0;
  const rank = await mgr.eval(`[...document.querySelectorAll('.fix-card')].findIndex(c => c.dataset.flipId === '${id}') + 1`);
  const sev = await mgr.eval(`document.querySelector('.fix-card[data-flip-id="${id}"]').className.match(/sev-edge-(\\w+)/)[1]`);
  check('TC-34.6', 'New report appears on the manager\'s board without a reload', true, `${(liveMs / 1000).toFixed(1)} s after submit, rank ${rank}`);
  check('TC-34.7', 'Water near outlets is ranked as an Emergency (safety floor)', sev === 'emergency', sev);
  await sleep(800);

  // Reporter's report page
  await rep.waitFor('!/Triaging|Waiting/.test(document.getElementById("view").innerText)', 10000).catch(() => {});
  await rep.goto(base + '/#/reports/' + id);
  await rep.waitFor(`document.getElementById("view").innerText.includes("${id}")`);
  const repText = await rep.eval('document.getElementById("view").innerText');
  check('TC-34.8', 'Reporter sees which team has the report', /Electrical team/i.test(repText), (repText.match(/Sent to the [^.]+\./) || [''])[0]);
  check('TC-34.9', 'Reporter does not see severity, confidence or reasoning', !/Emergency|confidence|Keyword rules|Safety rule/i.test(repText));
  await shot(rep, '04-reporter-report.png', { fullPage: true });
  await axe(rep, 'Report detail (reporter)');

  // ---------- Staff report detail with the triage panel ----------
  await mgr.goto(base + '/#/reports/' + id);
  await mgr.waitFor(`document.getElementById("view").innerText.includes("Report ${id}") && document.getElementById("triage-form")`);
  await mgr.eval('document.querySelectorAll("details").forEach(d => { if (d.id !== "triage-details") d.open = true; }), true');
  await sleep(300);
  const staffText = await mgr.eval('document.getElementById("view").innerText');
  check('TC-34.10', 'Staff see the triage decision, steps and the safety rule', /Emergency/.test(staffText) && /Safety check/i.test(staffText) && /Routed/i.test(staffText));
  await shot(mgr, '06-staff-report-detail.png', { fullPage: true });
  await axe(mgr, 'Report detail (staff)');

  // ---------- Technician works the report ----------
  const tech = await browser.newPage({ width: 1280, height: 900 });
  await signIn(tech, 'eli');
  await tech.goto(base + '/#/maintenance/open');
  await tech.waitFor('document.querySelector(".report-list, .empty-state")');
  const techIds = await tech.eval('[...document.querySelectorAll(".report-list a[href^=\\"#/reports/\\"]")].map(a => a.getAttribute("href").split("/").pop())');
  check('TC-34.11', 'Electrical technician\'s queue contains the new report', techIds.includes(id), `${techIds.length} reports in the Electrical queue`);
  const techTabs = await tech.eval('[...document.querySelectorAll(".tabs a")].map(a => a.textContent.trim())');
  check('TC-34.12', 'Technicians have no Needs review tab', !techTabs.some(t => /review/i.test(t)), techTabs.join(' | '));
  await shot(tech, '07-technician-queue.png');
  await axe(tech, 'Team queue (technician)');
  await tech.goto(base + '/#/reports/' + id);
  await tech.waitFor('document.getElementById("update-form")');
  await tech.eval(set('#status', 'In progress'));
  await tech.eval(set('#note', 'Power to the outlets is off. Plumbing is fixing the leak above.'));
  await tech.eval('document.getElementById("update-form").requestSubmit(), true');
  await tech.waitFor('document.getElementById("view").innerText.includes("Power to the outlets is off")');
  check('TC-34.13', 'Technician sets In progress with a note', true);

  // Reporter sees the update
  await rep.goto(base + '/#/reports/' + id);
  await rep.waitFor(`document.getElementById("view").innerText.includes("Power to the outlets is off")`);
  check('TC-34.14', 'Reporter sees the new status and the technician\'s note', /In progress/.test(await rep.eval('document.getElementById("view").innerText')));

  // ---------- Dispatcher: Needs review and override ----------
  const disp = await browser.newPage({ width: 1280, height: 900 });
  await signIn(disp, 'dana');
  await disp.goto(base + '/#/maintenance/review');
  await disp.waitFor('document.querySelector(".report-list")');
  const reviewIds = await disp.eval('[...document.querySelectorAll(".report-list a[href^=\\"#/reports/\\"]")].map(a => a.getAttribute("href").split("/").pop())');
  check('TC-34.15', 'Dispatcher sees the Needs review tab with the unclear reports', reviewIds.length > 0, reviewIds.join(', '));
  await shot(disp, '08-needs-review.png');
  await axe(disp, 'Needs review (dispatcher)');
  const target = reviewIds[0];
  await disp.goto(base + '/#/reports/' + target);
  await disp.waitFor('document.getElementById("triage-form")');
  await disp.eval('document.getElementById("triage-details").open = true, true');
  await disp.eval(set('#triage-category', 'electrical'));
  await disp.eval(set('#triage-severity', 'urgent'));
  await disp.eval(set('#triage-team', 'electrical'));
  await disp.eval(set('#triage-reason', 'Checked the photo: this is an electrical fault.'));
  await shot(disp, '09-change-triage.png', { fullPage: true });
  await disp.eval('document.getElementById("triage-form").requestSubmit(), true');
  await disp.waitFor('document.getElementById("view").innerText.includes("Checked the photo")');
  await disp.goto(base + '/#/maintenance/review');
  await disp.waitFor('document.querySelector(".report-list, .empty-state")');
  const after = await disp.eval('[...document.querySelectorAll(".report-list a[href^=\\"#/reports/\\"]")].map(a => a.getAttribute("href").split("/").pop())');
  check('TC-34.16', 'Override routes the report and removes it from Needs review', !after.includes(target), `${target} moved to Electrical`);

  // ---------- Mobile ----------
  const phone = await browser.newPage({ width: 390, height: 844, mobile: true, scale: 2 });
  await signIn(phone, 'alex');
  await phone.goto(base + '/#/new');
  await phone.waitFor('document.getElementById("report-form")');
  const overflow = await phone.eval('document.documentElement.scrollWidth > window.innerWidth + 1');
  check('TC-36.1', 'New report form fits a 390 px phone screen (no sideways scrolling)', !overflow);
  await shot(phone, '10-mobile-new-report.png');
  const phoneMgr = await browser.newPage({ width: 390, height: 844, mobile: true, scale: 2 });
  await signIn(phoneMgr, 'morgan');
  await phoneMgr.waitFor('document.querySelector(".fix-card")');
  const overflow2 = await phoneMgr.eval('document.documentElement.scrollWidth > window.innerWidth + 1');
  check('TC-36.2', 'Fix First board fits a 390 px phone screen', !overflow2);
  await shot(phoneMgr, '11-mobile-fix-first.png');

  // ---------- Keyboard ----------
  const kb = await browser.newPage();
  await kb.goto(base + '/');
  await kb.waitFor('document.getElementById("login-form")');
  await kb.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  await kb.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  const first = await kb.eval('document.activeElement.className + " " + document.activeElement.textContent.trim()');
  check('TC-35.2', 'First Tab press reaches the "Skip to content" link', /skip-link/.test(first), first);
  const reduced = await kb.eval('[...document.styleSheets].some(s => { try { return [...s.cssRules].some(r => r.conditionText && r.conditionText.includes("prefers-reduced-motion")); } catch { return false; } })');
  check('TC-35.3', 'Stylesheet respects prefers-reduced-motion', reduced);

  const errors = [anon, mgr, rep, tech, disp, phone, phoneMgr].flatMap(p => p.consoleErrors);
  check('TC-34.17', 'No JavaScript errors in any page during the run', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (error) {
  console.error(error);
  check('RUN', 'Script finished', false, error.message);
} finally {
  await browser.close();
  fs.writeFileSync(resultsFile, JSON.stringify({ at: new Date().toISOString(), base, checks, axe: axeResults }, null, 2));
}
