// App controller: hash routing, the demo role selector, and form handling.
//
// Routes:
//   #/                     reporter's list of reports
//   #/new                  new report form
//   #/reports/CF-1001      report detail (plus update form for maintenance)
//   #/maintenance/open     maintenance queue (filters: open, resolved, all)

const ROLE_KEY = 'campusfix.role';

let role = localStorage.getItem(ROLE_KEY) || 'reporter';
let flashMessage = '';
let pendingPhoto = null; // resized photo from the new-report form, as a data URL

const viewEl = document.getElementById('view');

function homeHash() {
  return role === 'maintenance' ? '#/maintenance/open' : '#/';
}

// Go to a page and optionally show a one-time confirmation message there.
function navigate(hash, message = '') {
  flashMessage = message;
  if (location.hash === hash) render();
  else location.hash = hash;
}

function render() {
  const [page = '', param = ''] = location.hash.replace(/^#\/?/, '').split('/');

  if (page === '') {
    viewEl.innerHTML = renderReporterHome(loadReports());
  } else if (page === 'new') {
    viewEl.innerHTML = renderNewReport();
    setUpReportForm();
  } else if (page === 'reports') {
    const report = getReport(param);
    viewEl.innerHTML = report ? renderDetail(report, role) : renderNotFound();
    if (report && role === 'maintenance') setUpUpdateForm(report);
  } else if (page === 'maintenance') {
    if (role === 'maintenance') {
      const filter = param in QUEUE_FILTERS ? param : 'open';
      viewEl.innerHTML = renderMaintenance(loadReports(), filter);
    } else {
      viewEl.innerHTML = renderNeedsMaintenanceRole();
      document.getElementById('switch-to-maintenance').addEventListener('click', () => setRole('maintenance'));
    }
  } else {
    viewEl.innerHTML = renderNotFound();
  }

  renderNav(page);
  showFlash();
}

function renderNav(page) {
  const links = role === 'maintenance'
    ? [['#/maintenance/open', 'Queue', page === 'maintenance']]
    : [['#/', 'My reports', page === ''], ['#/new', 'Report an issue', page === 'new']];
  document.getElementById('nav').innerHTML = links.map(([href, label, active]) =>
    `<a href="${href}"${active ? ' aria-current="page"' : ''}>${label}</a>`).join('');
  document.getElementById('brand').href = homeHash();
  document.getElementById('role-select').value = role;
}

function showFlash() {
  const flash = document.getElementById('flash');
  flash.innerHTML = flashMessage ? `<div class="alert alert-success">${escapeHtml(flashMessage)}</div>` : '';
  flashMessage = '';
}

// Stay on a report page when switching roles so you can see both sides of
// the same report; otherwise go to the new role's home page.
function setRole(newRole) {
  role = newRole;
  localStorage.setItem(ROLE_KEY, role);
  const onReport = location.hash.startsWith('#/reports/');
  navigate(onReport ? location.hash : homeHash());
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
  const form = document.getElementById('report-form');
  const { building, room, description, photo: photoInput } = form.elements;
  const submitButton = form.querySelector('[type="submit"]');
  const preview = document.getElementById('photo-preview');

  const updateCount = () => {
    document.getElementById('description-count').textContent = description.value.length;
  };
  const showPhoto = dataUrl => {
    pendingPhoto = dataUrl;
    preview.src = dataUrl || '';
    preview.hidden = !dataUrl;
  };
  const saveCurrentDraft = () => saveDraft({
    building: building.value, room: room.value, description: description.value, photo: pendingPhoto,
  });

  // Bring back anything typed before the user left this page.
  const draft = loadDraft();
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
    clearDraft();
    navigate('#/');
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    const values = {
      building: building.value,
      room: room.value.trim(),
      description: description.value.trim(),
    };
    const alertBox = document.getElementById('form-alert');
    const errors = validateReport(values, pendingPhoto);
    const count = Object.keys(errors).length;
    alertBox.hidden = count === 0;
    alertBox.textContent = `Please fix ${count} field${count === 1 ? '' : 's'} below.`;
    if (!showFieldErrors(form, ['building', 'room', 'description', 'photo'], errors)) return;

    // Drop the draft first: it holds a copy of the photo, which takes storage space.
    clearDraft();
    const report = createReport(values, pendingPhoto);
    if (!report) {
      saveCurrentDraft();
      alertBox.hidden = false;
      alertBox.textContent = 'This browser is out of storage space. Clear demo data (bottom of the page) and try again.';
      return;
    }
    pendingPhoto = null;
    navigate(`#/reports/${report.id}`,
      `Thanks! Report ${report.id} was submitted. You can check its status here at any time.`);
  });
}

function setUpUpdateForm(report) {
  const form = document.getElementById('update-form');
  form.addEventListener('submit', event => {
    event.preventDefault();
    const status = form.elements.status.value;
    const note = form.elements.note.value.trim();
    const errors = validateUpdate(report, status, note);
    if (!showFieldErrors(form, ['status', 'note'], errors)) return;

    if (!updateReport(report.id, status, note)) {
      showFieldErrors(form, ['status', 'note'], { note: 'Could not save. Browser storage may be full.' });
      return;
    }
    navigate(location.hash, `Report ${report.id} updated to “${status}”. The reporter will see this on their report page.`);
  });
}

document.getElementById('role-select').addEventListener('change', event => setRole(event.target.value));

// "Clear demo data" asks for confirmation in the page instead of a browser popup.
const clearButton = document.getElementById('clear-data');
const clearConfirm = document.getElementById('clear-confirm');

function showClearConfirm(show) {
  clearButton.hidden = show;
  clearConfirm.hidden = !show;
  document.getElementById(show ? 'clear-no' : 'clear-data').focus();
}

clearButton.addEventListener('click', () => showClearConfirm(true));
document.getElementById('clear-no').addEventListener('click', () => showClearConfirm(false));
document.getElementById('clear-yes').addEventListener('click', () => {
  clearReports();
  showClearConfirm(false);
  navigate(homeHash(), 'All demo data was cleared.');
});

window.addEventListener('hashchange', () => {
  render();
  window.scrollTo(0, 0);
});

// Another tab changed the saved reports: refresh, unless the user is typing a new report.
window.addEventListener('storage', event => {
  if (event.key === STORAGE_KEY && !location.hash.startsWith('#/new')) render();
});

render();
