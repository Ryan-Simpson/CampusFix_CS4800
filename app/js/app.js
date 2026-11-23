// App controller: sign-in, hash routing, and form handling.
//
// Routes:
//   #/                     reporter's list of their reports
//   #/new                  new report form
//   #/reports/CF-1001      report detail (plus update form for staff)
//   #/maintenance/open     maintenance queue (filters: open, resolved, all)
//
// Signed out, every route shows the sign-in page, then opens the route
// after signing in.

const REFRESH_MS = 15000;

let currentUser = null;
let flashMessage = '';
let pendingPhoto = null;   // resized photo from the new-report form, as a data URL
let renderTicket = 0;      // ignores slow responses for pages already left
let shownSignature = '';   // what the current page shows, to skip no-op refreshes

const viewEl = document.getElementById('view');

function homeHash() {
  return isStaff(currentUser) ? '#/maintenance/open' : '#/';
}

// Go to a page and optionally show a one-time confirmation message there.
function navigate(hash, message = '') {
  flashMessage = message;
  if (location.hash === hash) render();
  else location.hash = hash;
}

function currentRoute() {
  const [page = '', param = ''] = location.hash.replace(/^#\/?/, '').split('/');
  return { page, param: decodeURIComponent(param) };
}

// Fetches what a page needs and returns { html, setup, signature }, or
// { redirect } to send the user somewhere else.
async function loadPage(page, param) {
  if (page === '') {
    if (isStaff(currentUser)) return { redirect: '#/maintenance/open' };
    const { reports } = await api.listReports();
    return { html: renderReporterHome(reports), signature: signatureOf(reports) };
  }
  if (page === 'new') {
    return { html: renderNewReport(), setup: setUpReportForm };
  }
  if (page === 'reports') {
    try {
      const { report } = await api.getReport(param);
      return {
        html: renderDetail(report, currentUser),
        setup: isStaff(currentUser) ? () => setUpUpdateForm(report) : null,
        signature: signatureOf([report]),
      };
    } catch (error) {
      if (error.status === 404) return { html: renderNotFound(homeHash()) };
      throw error;
    }
  }
  if (page === 'maintenance') {
    if (!isStaff(currentUser)) return { html: renderStaffOnly() };
    const filter = param in QUEUE_FILTERS ? param : 'open';
    const { reports } = await api.listReports();
    return { html: renderMaintenance(reports, filter), signature: filter + signatureOf(reports) };
  }
  return { html: renderNotFound(homeHash()) };
}

const signatureOf = reports => reports.map(r => r.id + r.updatedAt).join('|');

// quiet: a background refresh. It changes the page only if the data changed,
// so it does not disturb reading or keyboard focus.
async function render({ quiet = false } = {}) {
  const ticket = ++renderTicket;
  const { page, param } = currentRoute();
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
    result = await loadPage(page, param);
  } catch (error) {
    if (ticket !== renderTicket) return;
    viewEl.removeAttribute('aria-busy');
    if (error.status === 401) {
      currentUser = null;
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
  if (quiet && result.signature === shownSignature) return;

  viewEl.innerHTML = result.html;
  if (result.setup) result.setup();
  shownSignature = result.signature || '';
  showFlash();
}

function renderHeader(page) {
  let links = [];
  if (isStaff(currentUser)) {
    links = [['#/maintenance/open', 'Queue', page === 'maintenance']];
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
  navigate('#/', 'You signed out.');
}

function setUpLogin() {
  const form = document.getElementById('login-form');
  const alertBox = document.getElementById('login-alert');
  const submitButton = form.querySelector('[type="submit"]');

  async function signIn(username, password) {
    alertBox.hidden = true;
    submitButton.disabled = true;
    try {
      const { user } = await api.login(username, password);
      currentUser = user;
      // Signed in from a page they were not allowed to see: go home instead.
      const { page } = currentRoute();
      const target = page === 'maintenance' && !isStaff(user) ? homeHash() : location.hash || homeHash();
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
    if (!username || !password) {
      alertBox.textContent = 'Enter a username and password.';
      alertBox.hidden = false;
      form.elements[username ? 'password' : 'username'].focus();
      return;
    }
    signIn(username, password);
  });

  viewEl.querySelectorAll('.demo-account').forEach(button => {
    button.addEventListener('click', () => signIn(button.dataset.username, DEMO_PASSWORD));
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

// Background refresh, so staff see new reports and reporters see updates
// without reloading. Skipped while someone is filling in a form.
function isEditing() {
  if (currentRoute().page === 'new') return true;
  const form = document.getElementById('update-form');
  return Boolean(form) && (form.contains(document.activeElement) || form.elements.note.value.trim() !== '');
}

function refreshQuietly() {
  if (currentUser && document.visibilityState === 'visible' && !isEditing()) {
    render({ quiet: true });
  }
}

setInterval(refreshQuietly, REFRESH_MS);
document.addEventListener('visibilitychange', refreshQuietly);

window.addEventListener('hashchange', () => {
  render();
  window.scrollTo(0, 0);
});

// Start: find out who is signed in, then show the page.
api.me()
  .then(({ user }) => {
    currentUser = user;
    render();
  })
  .catch(error => {
    viewEl.innerHTML = emptyState('CampusFix server not reachable',
      `${escapeHtml(error.message)} If you opened this file directly, start the server with
       <code>npm start</code> and open <a href="http://localhost:3000">http://localhost:3000</a>.`);
  });
