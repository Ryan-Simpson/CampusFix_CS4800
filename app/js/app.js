// App controller: sign-in, hash routing, and form handling.
//
// Routes:
//   #/                     reporter's list of their reports
//   #/new                  new report form
//   #/reports/CF-1001      report detail (plus update form for staff)
//   #/fixfirst             Fix First board: open reports ranked by the AI (staff home)
//   #/maintenance/open     maintenance queue (filters: open, review, resolved, all)
//   #/maintenance/open/plumbing   ...for one team (dispatchers and managers)
//
// Signed out, every route shows the sign-in page, then opens the route
// after signing in.

const REFRESH_MS = 15000;
const TRIAGE_REFRESH_MS = 2000; // faster while a report on screen is being triaged

let currentUser = null;
let flashMessage = '';
let pendingPhoto = null;   // resized photo from the new-report form, as a data URL
let renderTicket = 0;      // ignores slow responses for pages already left
let shownSignature = '';   // what the current page shows, to skip no-op refreshes
let shownTriaging = false; // the current page shows a report still being triaged
let lastRender = 0;
let boardIds = null;       // reports on the Fix First board last time (to highlight new ones)
let lastDetail = null;     // { id, triaging } of the report page last shown (for the step reveal)

const viewEl = document.getElementById('view');

function homeHash() {
  return isStaff(currentUser) ? '#/fixfirst' : '#/';
}

// Go to a page and optionally show a one-time confirmation message there.
function navigate(hash, message = '') {
  flashMessage = message;
  if (location.hash === hash) render();
  else location.hash = hash;
}

function currentRoute() {
  const [page = '', param = '', extra = ''] = location.hash.replace(/^#\/?/, '').split('/');
  return { page, param: decodeURIComponent(param), extra: decodeURIComponent(extra) };
}

// Fetches what a page needs and returns { html, setup, signature }, or
// { redirect } to send the user somewhere else.
async function loadPage(page, param, extra) {
  if (page === '') {
    if (isStaff(currentUser)) return { redirect: homeHash() };
    const { reports } = await api.listReports();
    return { html: renderReporterHome(reports), signature: signatureOf(reports), triaging: reports.some(isTriaging) };
  }
  if (page === 'new') {
    return { html: renderNewReport(), setup: setUpReportForm };
  }
  if (page === 'reports') {
    try {
      const { report } = await api.getReport(param);
      // Triage finished while this page was open: play the steps in.
      const reveal = Boolean(lastDetail && lastDetail.id === report.id && lastDetail.triaging && !isTriaging(report));
      lastDetail = { id: report.id, triaging: isTriaging(report) };
      return {
        html: renderDetail(report, currentUser, reveal),
        setup: isStaff(currentUser) ? () => {
          setUpUpdateForm(report);
          if (document.getElementById('triage-form')) setUpTriageForm(report);
        } : null,
        signature: signatureOf([report]),
        triaging: isTriaging(report),
      };
    } catch (error) {
      if (error.status === 404) return { html: renderNotFound(homeHash()) };
      throw error;
    }
  }
  if (page === 'fixfirst') {
    if (!isStaff(currentUser)) return { html: renderStaffOnly() };
    const [{ reports }, briefingResult] = await Promise.all([
      api.listReports(),
      canChangeTriage(currentUser) ? api.briefing().catch(() => null) : Promise.resolve(null),
    ]);
    const briefing = briefingResult && briefingResult.briefing;
    const ids = rankReports(reports).map(e => e.report.id);
    const newIds = new Set(boardIds ? ids.filter(id => !boardIds.has(id)) : []);
    return {
      html: renderFixFirst(reports, briefing, currentUser, newIds),
      onShow: () => { boardIds = new Set(ids); },
      signature: 'fix' + signatureOf(reports) + (briefing ? briefing.at + briefing.text + briefing.generating : ''),
      triaging: reports.some(isTriaging),
    };
  }
  if (page === 'maintenance') {
    if (!isStaff(currentUser)) return { html: renderStaffOnly() };
    const filter = param in QUEUE_FILTERS ? param : 'open';
    const team = TEAMS.includes(extra) ? extra : '';
    const { reports } = await api.listReports();
    return {
      html: renderMaintenance(reports, filter, currentUser, team),
      setup: () => setUpTeamFilter(filter),
      signature: filter + team + signatureOf(reports),
      triaging: reports.some(isTriaging),
    };
  }
  return { html: renderNotFound(homeHash()) };
}

const signatureOf = reports => reports.map(r => r.id + r.updatedAt).join('|');

// quiet: a background refresh. It changes the page only if the data changed,
// so it does not disturb reading or keyboard focus.
async function render({ quiet = false } = {}) {
  const ticket = ++renderTicket;
  lastRender = Date.now();
  const { page, param, extra } = currentRoute();
  renderHeader(page);

  if (!currentUser) {
    viewEl.innerHTML = renderLogin();
    setUpLogin();
    shownSignature = '';
    showFlash();
    return;
  }

  if (!quiet) viewEl.setAttribute('aria-busy', 'true');
  let result;
  try {
    result = await loadPage(page, param, extra);
  } catch (error) {
    if (ticket !== renderTicket) return;
    viewEl.removeAttribute('aria-busy');
    if (error.status === 401) {
      currentUser = null;
      stopLiveUpdates();
      flashMessage = 'Your session ended. Sign in again to continue.';
      return render();
    }
    if (quiet) return; // keep showing the last good page
    viewEl.innerHTML = renderLoadError(error.message);
    document.getElementById('retry').addEventListener('click', () => render());
    shownSignature = '';
    showFlash();
    return;
  }
  if (ticket !== renderTicket) return;
  viewEl.removeAttribute('aria-busy');

  if (result.redirect) {
    location.replace(result.redirect);
    return;
  }
  shownTriaging = Boolean(result.triaging);
  if (quiet && result.signature === shownSignature) return;

  const before = quiet ? flipPositions() : null;
  viewEl.innerHTML = result.html;
  if (before) flipAnimate(before);
  if (result.setup) result.setup();
  if (result.onShow) result.onShow();
  shownSignature = result.signature || '';
  showFlash();
}

// ---------- Cards sliding into their new place ----------
// "FLIP": note where each card was, swap in the new page, then animate each
// card from its old position to its new one. Off for reduced-motion users.
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function flipPositions() {
  const map = new Map();
  if (reduceMotion.matches) return map;
  viewEl.querySelectorAll('[data-flip-id]').forEach(el => map.set(el.dataset.flipId, el.getBoundingClientRect()));
  return map;
}

function flipAnimate(before) {
  if (!before.size) return;
  viewEl.querySelectorAll('[data-flip-id]').forEach(el => {
    const old = before.get(el.dataset.flipId);
    if (!old) return;
    const now = el.getBoundingClientRect();
    const dx = old.left - now.left;
    const dy = old.top - now.top;
    if (!dx && !dy) return;
    el.animate(
      [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
      { duration: 650, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
    );
  });
}

function renderHeader(page) {
  let links = [];
  if (isStaff(currentUser)) {
    links = [['#/fixfirst', 'Fix First', page === 'fixfirst'], ['#/maintenance/open', 'Queue', page === 'maintenance']];
  } else if (currentUser) {
    links = [['#/', 'My reports', page === ''], ['#/new', 'Report an issue', page === 'new']];
  }
  document.getElementById('nav').innerHTML = links.map(([href, label, active]) =>
    `<a href="${href}"${active ? ' aria-current="page"' : ''}>${label}</a>`).join('');
  document.getElementById('brand').href = homeHash();

  const account = document.getElementById('account');
  account.innerHTML = renderAccount(currentUser);
  const signOut = document.getElementById('sign-out');
  if (signOut) signOut.addEventListener('click', handleSignOut);
  updateAiBadge();
}

// The "AI online / AI off" badge in the header (staff only).
let aiStatusShown = '';
async function updateAiBadge() {
  const slot = document.getElementById('ai-status');
  if (!isStaff(currentUser)) {
    slot.innerHTML = '';
    aiStatusShown = '';
    return;
  }
  let status;
  try {
    status = await api.aiStatus();
  } catch (error) {
    return; // keep the last badge; the page itself shows connection problems
  }
  const html = aiBadge(status, currentUser);
  if (html === aiStatusShown) return; // unchanged: keep keyboard focus on it
  slot.innerHTML = html;
  aiStatusShown = html;
  const toggle = document.getElementById('ai-toggle');
  if (toggle) toggle.addEventListener('click', () => toggleAi(toggle.dataset.enabled !== 'true'));
}

async function toggleAi(enabled) {
  const toggle = document.getElementById('ai-toggle');
  toggle.disabled = true;
  try {
    const status = await api.setAi(enabled);
    flashMessage = enabled
      ? (status.reachable ? 'AI switched on. New reports are triaged by the AI.' : 'AI switched on, but it cannot be reached, so the keyword rules are still used.')
      : 'AI switched off. New reports are triaged by the keyword rules.';
    showFlash();
  } catch (error) {
    flashMessage = error.message;
    showFlash();
  }
  aiStatusShown = '';
  await updateAiBadge();
  document.getElementById('ai-toggle')?.focus();
}

function showFlash() {
  const flash = document.getElementById('flash');
  flash.innerHTML = flashMessage ? `<div class="alert alert-success">${escapeHtml(flashMessage)}</div>` : '';
  flashMessage = '';
}

async function handleSignOut() {
  try {
    await api.logout();
  } catch (error) {
    // Signed out on this page either way; the cookie expires on its own.
  }
  currentUser = null;
  pendingPhoto = null;
  boardIds = null;
  stopLiveUpdates();
  navigate('#/', 'You signed out.');
}

function setUpLogin() {
  const form = document.getElementById('login-form');
  const alertBox = document.getElementById('login-alert');
  const submitButton = form.querySelector('[type="submit"]');

  async function signIn(username, password, broncoId) {
    alertBox.hidden = true;
    submitButton.disabled = true;
    try {
      const { user } = await api.login(username, password, broncoId);
      currentUser = user;
      startLiveUpdates();
      // Signed in from a page they were not allowed to see: go home instead.
      const { page } = currentRoute();
      const target = ['maintenance', 'fixfirst'].includes(page) && !isStaff(user) ? homeHash() : location.hash || homeHash();
      navigate(target, `Signed in as ${user.displayName} (${user.roleLabel}).`);
    } catch (error) {
      alertBox.textContent = error.message;
      alertBox.hidden = false;
      submitButton.disabled = false;
      form.elements.password.focus();
    }
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    const username = form.elements.username.value.trim();
    const password = form.elements.password.value;
    const broncoId = form.elements.broncoId.value.trim();
    if (!username || !password || !broncoId) {
      alertBox.textContent = 'Enter your username, password and Bronco ID.';
      alertBox.hidden = false;
      form.elements[!username ? 'username' : !password ? 'password' : 'broncoId'].focus();
      return;
    }
    signIn(username, password, broncoId);
  });

  // One click signs in: fill in all three fields (so it is visible what was
  // used), then send them.
  viewEl.querySelectorAll('.demo-account').forEach(button => {
    button.addEventListener('click', () => {
      form.elements.username.value = button.dataset.username;
      form.elements.password.value = DEMO_PASSWORD;
      form.elements.broncoId.value = button.dataset.broncoId;
      signIn(button.dataset.username, DEMO_PASSWORD, button.dataset.broncoId);
    });
  });
}

// Shows each error under its field and marks the field invalid.
// Returns true when there were no errors.
function showFieldErrors(form, fieldNames, errors) {
  fieldNames.forEach(name => {
    form.elements[name].setAttribute('aria-invalid', errors[name] ? 'true' : 'false');
    document.getElementById(`${name}-error`).textContent = errors[name] || '';
  });
  const firstInvalid = fieldNames.find(name => errors[name]);
  if (firstInvalid) form.elements[firstInvalid].focus();
  return !firstInvalid;
}

function setUpReportForm() {
  const username = currentUser.username;
  const form = document.getElementById('report-form');
  const { building, room, description, photo: photoInput } = form.elements;
  const submitButton = form.querySelector('[type="submit"]');
  const preview = document.getElementById('photo-preview');
  const alertBox = document.getElementById('form-alert');

  const updateCount = () => {
    document.getElementById('description-count').textContent = description.value.length;
  };
  const showPhoto = dataUrl => {
    pendingPhoto = dataUrl;
    preview.src = dataUrl || '';
    preview.hidden = !dataUrl;
  };
  const saveCurrentDraft = () => saveDraft(username, {
    building: building.value, room: room.value, description: description.value, photo: pendingPhoto,
  });

  // Bring back anything typed before the user left this page.
  const draft = loadDraft(username);
  showPhoto(draft && draft.photo);
  if (draft && Object.values(draft).some(Boolean)) {
    building.value = draft.building;
    room.value = draft.room;
    description.value = draft.description;
    updateCount();
    document.getElementById('draft-notice').hidden = false;
  }

  form.addEventListener('input', saveCurrentDraft);
  description.addEventListener('input', updateCount);

  // Searching narrows the dropdown. It picks a building automatically when
  // only one matches, or when the search is exactly its number ("8").
  const search = document.getElementById('building-search');
  search.addEventListener('input', () => {
    const matches = searchBuildings(search.value);
    const typedNumber = matches.filter(b => b.toLowerCase().startsWith(`building ${search.value.trim().toLowerCase()}:`));
    const auto = matches.length === 1 ? matches[0] : typedNumber.length === 1 ? typedNumber[0] : '';
    const keep = matches.includes(building.value) ? building.value : '';
    building.innerHTML = buildingOptions(matches, auto || keep);
    saveCurrentDraft();
  });
  // Enter in the search box should not submit the whole form.
  search.addEventListener('keydown', event => {
    if (event.key === 'Enter') event.preventDefault();
  });

  photoInput.addEventListener('change', async () => {
    const file = photoInput.files[0];
    const error = document.getElementById('photo-error');
    const status = document.getElementById('photo-status');
    showPhoto(null);
    error.textContent = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      error.textContent = 'Choose an image file, such as a JPG or PNG.';
      photoInput.value = '';
      return;
    }
    // Shrinking a large phone photo can take a moment; block submit until done.
    status.textContent = 'Preparing photo…';
    submitButton.disabled = true;
    try {
      showPhoto(await resizePhoto(file));
      photoInput.setAttribute('aria-invalid', 'false');
      status.textContent = 'Photo added.';
      saveCurrentDraft();
    } catch (err) {
      error.textContent = err.message;
      status.textContent = '';
      photoInput.value = '';
    } finally {
      submitButton.disabled = false;
    }
  });

  document.getElementById('cancel-report').addEventListener('click', () => {
    clearDraft(username);
    pendingPhoto = null;
    navigate(homeHash());
  });

  const fieldNames = ['building', 'room', 'description', 'photo'];
  const showErrors = errors => {
    const count = Object.keys(errors).length;
    alertBox.hidden = count === 0;
    alertBox.textContent = `Please fix ${count} field${count === 1 ? '' : 's'} below.`;
    return showFieldErrors(form, fieldNames, errors);
  };

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const values = {
      building: building.value,
      room: room.value.trim(),
      description: description.value.trim(),
    };
    if (!showErrors(validateReport(values, pendingPhoto))) return;

    submitButton.disabled = true;
    submitButton.textContent = 'Submitting…';
    try {
      const { report } = await api.createReport(values, pendingPhoto);
      clearDraft(username);
      pendingPhoto = null;
      navigate(`#/reports/${report.id}`,
        `Thanks! Report ${report.id} was submitted. You can check its status here at any time.`);
    } catch (error) {
      submitButton.disabled = false;
      submitButton.textContent = 'Submit report';
      if (error.status === 401) return render();
      if (Object.keys(error.fields).length) {
        showErrors(error.fields);
      } else {
        // The draft is still saved, so nothing typed is lost.
        alertBox.hidden = false;
        alertBox.textContent = error.message;
      }
    }
  });
}

function setUpUpdateForm(report) {
  const form = document.getElementById('update-form');
  const submitButton = form.querySelector('[type="submit"]');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const status = form.elements.status.value;
    const note = form.elements.note.value.trim();
    if (!showFieldErrors(form, ['status', 'note'], validateUpdate(report, status, note))) return;

    submitButton.disabled = true;
    try {
      await api.updateReport(report.id, status, note);
      navigate(location.hash, `Report ${report.id} updated to “${status}”. The reporter will see this on their report page.`);
    } catch (error) {
      submitButton.disabled = false;
      if (error.status === 401) return render();
      const errors = Object.keys(error.fields).length ? error.fields : { note: error.message };
      showFieldErrors(form, ['status', 'note'], errors);
    }
  });
}

// The team picker on the queue page (dispatchers and managers).
function setUpTeamFilter(filter) {
  const picker = document.getElementById('team-filter');
  if (!picker) return;
  picker.addEventListener('change', () => {
    navigate(`#/maintenance/${filter}${picker.value ? `/${picker.value}` : ''}`);
  });
}

function setUpTriageForm(report) {
  const form = document.getElementById('triage-form');
  const { category, team } = form.elements;
  const submitButton = form.querySelector('[type="submit"]');
  const fieldNames = ['category', 'severity', 'team', 'reason'];

  // Choosing a category suggests its usual team.
  category.addEventListener('change', () => {
    if (CATEGORY_TEAM[category.value]) team.value = CATEGORY_TEAM[category.value];
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const values = {
      category: form.elements.category.value,
      severity: form.elements.severity.value,
      team: form.elements.team.value,
      reason: form.elements.reason.value.trim(),
    };
    if (!showFieldErrors(form, fieldNames, validateTriage(values))) return;

    submitButton.disabled = true;
    try {
      await api.changeTriage(report.id, values);
      navigate(location.hash, `Report ${report.id} sent to the ${TEAM_LABELS[values.team]} team as ${SEVERITY_LABELS[values.severity]}.`);
    } catch (error) {
      submitButton.disabled = false;
      if (error.status === 401) return render();
      const errors = Object.keys(error.fields).length ? error.fields : { reason: error.message };
      showFieldErrors(form, fieldNames, errors);
    }
  });
}

// Background refresh, so staff see new reports and reporters see updates
// without reloading. Skipped while someone is filling in a form.
function isEditing() {
  if (currentRoute().page === 'new') return true;
  const form = document.getElementById('update-form');
  if (form && (form.contains(document.activeElement) || form.elements.note.value.trim() !== '')) return true;
  const triageDetails = document.getElementById('triage-details');
  return Boolean(triageDetails && triageDetails.open);
}

function refreshQuietly() {
  if (currentUser && document.visibilityState === 'visible' && !isEditing()) {
    render({ quiet: true });
  }
}

// ---------- Live updates ----------
// The server says "something changed" the moment a report arrives or the AI
// finishes; the page then refreshes quietly. The timer below is the backup.
let liveSource = null;
let liveTimer = null;

function startLiveUpdates() {
  if (liveSource || !currentUser || typeof EventSource === 'undefined') return;
  liveSource = new EventSource('/api/events');
  liveSource.onmessage = event => {
    let type = '';
    try { type = JSON.parse(event.data).type; } catch { /* ignore */ }
    if (type === 'ai') { aiStatusShown = ''; updateAiBadge(); }
    clearTimeout(liveTimer);
    liveTimer = setTimeout(refreshQuietly, 120); // several changes at once: one refresh
  };
}

function stopLiveUpdates() {
  if (liveSource) liveSource.close();
  liveSource = null;
}

// Every 15 seconds, or every 2 while a report on screen is being triaged,
// so "Triaging…" turns into a team without a reload.
setInterval(() => {
  const wait = shownTriaging ? TRIAGE_REFRESH_MS : REFRESH_MS;
  if (Date.now() - lastRender >= wait) refreshQuietly();
}, 1000);
document.addEventListener('visibilitychange', refreshQuietly);

window.addEventListener('hashchange', () => {
  render();
  window.scrollTo(0, 0);
});

// Start: find out who is signed in, then show the page.
api.me()
  .then(({ user }) => {
    currentUser = user;
    startLiveUpdates();
    render();
  })
  .catch(error => {
    viewEl.innerHTML = emptyState('CampusFix server not reachable',
      `${escapeHtml(error.message)} If you opened this file directly, start the server with
       <code>npm start</code> and open <a href="http://localhost:3000">http://localhost:3000</a>.`);
  });
