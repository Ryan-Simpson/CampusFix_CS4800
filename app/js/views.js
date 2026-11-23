// Views: each render function returns the HTML for one page.
// User-entered text always goes through escapeHtml before display.

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function formatDate(iso) {
  return new Date(iso).toLocaleString([], {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

const relativeTime = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

// "just now", "5 minutes ago", "3 hours ago", "yesterday", "4 days ago"
function timeAgo(iso) {
  const minutes = Math.round((Date.now() - new Date(iso)) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return relativeTime.format(-minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (hours < 24) return relativeTime.format(-hours, 'hour');
  return relativeTime.format(-Math.round(hours / 24), 'day');
}

// Exact date plus how long ago, e.g. "Nov 9, 7:40 PM (2 hours ago)".
function dateWithAgo(iso) {
  return `${formatDate(iso)} <span class="muted">(${timeAgo(iso)})</span>`;
}

function statusBadge(status) {
  const cls = status.toLowerCase().replace(' ', '-');
  return `<span class="badge badge-${cls}">${escapeHtml(status)}</span>`;
}

function locationText(report) {
  return `${report.building} · ${report.room}`;
}

function reportCard(report) {
  const latest = report.history[report.history.length - 1];
  return `
    <li>
      <a class="report-card" href="#/reports/${report.id}">
        <img src="${escapeHtml(report.photoUrl)}" alt="" class="thumb" loading="lazy">
        <div class="report-card-body">
          <div class="report-card-top">
            <strong>${escapeHtml(locationText(report))}</strong>
            ${statusBadge(report.status)}
          </div>
          <p class="muted clamp">${escapeHtml(report.description)}</p>
          <p class="small muted">
            ${report.id} · Submitted ${timeAgo(report.createdAt)}
            ${latest.note ? ` · Latest note: “${escapeHtml(latest.note)}”` : ''}
          </p>
        </div>
      </a>
    </li>`;
}

function emptyState(title, text, action = '') {
  return `<div class="empty"><h2>${title}</h2><p>${text}</p>${action}</div>`;
}

function renderReporterHome(reports) {
  const newestFirst = [...reports].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const list = newestFirst.length
    ? `<ul class="report-list">${newestFirst.map(reportCard).join('')}</ul>`
    : emptyState(
        'No reports yet',
        'Spot a leak, broken light, or other problem on campus? Report it here and track it until it is fixed.',
        '<a class="button primary" href="#/new">Report an issue</a>'
      );

  return `
    <div class="page-head">
      <div>
        <h1>My reports</h1>
        <p class="muted">Reports you submitted, newest first.</p>
      </div>
      ${newestFirst.length ? '<a class="button primary" href="#/new">Report an issue</a>' : ''}
    </div>
    ${list}`;
}

// Options for the building dropdown; the first one tells you how many matched.
function buildingOptions(matches, selected) {
  const prompt = matches.length
    ? `Choose a building (${matches.length})…`
    : 'No matches. Try a different search.';
  return `<option value="">${prompt}</option>` + matches.map(b =>
    `<option${b === selected ? ' selected' : ''}>${escapeHtml(b)}</option>`).join('');
}

function renderNewReport() {
  return `
    <a class="back-link" href="#/">← My reports</a>
    <h1>Report an issue</h1>
    <p class="muted">All fields are required. For emergencies such as fire, flooding, or injury, call campus police first.</p>

    <div id="form-alert" class="alert alert-error" role="alert" hidden></div>
    <div id="draft-notice" class="alert alert-info" hidden>We kept what you entered last time. Press Cancel to start over.</div>

    <form id="report-form" class="card form" novalidate>
      <div class="field">
        <label for="building">Building or area</label>
        <input id="building-search" type="search" autocomplete="off" aria-label="Search buildings"
          aria-controls="building" placeholder="Search: 8 or Library">
        <select id="building" name="building" aria-describedby="building-hint building-error">
          ${buildingOptions(BUILDINGS, '')}
        </select>
        <p class="hint" id="building-hint">Search by number or name to shorten the list. Names match the campus map.</p>
        <p class="field-error" id="building-error"></p>
      </div>

      <div class="field">
        <label for="room">Room or nearby landmark</label>
        <input id="room" name="room" type="text" maxlength="${LIMITS.room}"
          placeholder="e.g. Room 214, or 2nd-floor restrooms"
          aria-describedby="room-error">
        <p class="field-error" id="room-error"></p>
      </div>

      <div class="field">
        <label for="description">What is the problem?</label>
        <textarea id="description" name="description" rows="4" maxlength="${LIMITS.description}"
          placeholder="e.g. Water is dripping from a ceiling tile near the front row."
          aria-describedby="description-hint description-error"></textarea>
        <p class="hint" id="description-hint"><span id="description-count">0</span> / ${LIMITS.description} characters</p>
        <p class="field-error" id="description-error"></p>
      </div>

      <div class="field">
        <label for="photo">Photo</label>
        <input id="photo" name="photo" type="file" accept="image/*" aria-describedby="photo-hint photo-error">
        <p class="hint" id="photo-hint">Take a new photo or choose one. A clear photo helps maintenance fix the problem faster.</p>
        <p class="hint" id="photo-status" aria-live="polite"></p>
        <p class="field-error" id="photo-error"></p>
        <img id="photo-preview" class="photo-preview" alt="Preview of the selected photo" hidden>
      </div>

      <div class="form-actions">
        <button type="submit" class="button primary">Submit report</button>
        <button type="button" class="button" id="cancel-report">Cancel</button>
      </div>
    </form>`;
}

// The progress bar shows each status in order; earlier ones are marked done.
function statusSteps(current) {
  const currentIndex = STATUSES.indexOf(current);
  const steps = STATUSES.map((status, i) => {
    const state = i < currentIndex ? 'done' : i === currentIndex ? 'current' : '';
    const aria = i === currentIndex ? ' aria-current="step"' : '';
    return `<li class="${state}"${aria}>${status}</li>`;
  });
  return `<ol class="steps" aria-label="Report progress">${steps.join('')}</ol>`;
}

function historyList(report) {
  const items = [...report.history].reverse().map(entry => `
    <li>
      <div class="history-top">${statusBadge(entry.status)}
        <span class="small muted">${dateWithAgo(entry.at)} · ${escapeHtml(entry.by)}</span>
      </div>
      ${entry.note ? `<p>${escapeHtml(entry.note)}</p>` : ''}
    </li>`);
  return `<ul class="history">${items.join('')}</ul>`;
}

function updateForm(report) {
  const options = STATUSES.map(s =>
    `<option${s === report.status ? ' selected' : ''}>${s}</option>`).join('');
  return `
    <section class="card form" aria-labelledby="update-heading">
      <h2 id="update-heading">Update this report</h2>
      <form id="update-form" novalidate>
        <div class="field">
          <label for="status">Status</label>
          <select id="status" name="status" aria-describedby="status-error">${options}</select>
          <p class="field-error" id="status-error"></p>
        </div>
        <div class="field">
          <label for="note">Note for the reporter</label>
          <textarea id="note" name="note" rows="3" maxlength="${LIMITS.note}"
            placeholder="e.g. Replaced the cracked pipe fitting and the ceiling tile."
            aria-describedby="note-hint note-error"></textarea>
          <p class="hint" id="note-hint">Required when marking a report Resolved.</p>
          <p class="field-error" id="note-error"></p>
        </div>
        <button type="submit" class="button primary">Save update</button>
      </form>
    </section>`;
}

function renderDetail(report, user) {
  const staff = isStaff(user);
  const back = staff
    ? '<a class="back-link" href="#/maintenance/open">← Maintenance queue</a>'
    : '<a class="back-link" href="#/">← My reports</a>';

  // Show the most recent resolution note prominently once the job is done.
  const resolution = report.status === 'Resolved'
    ? [...report.history].reverse().find(e => e.status === 'Resolved')
    : null;

  return `
    ${back}
    <div class="page-head">
      <div>
        <p class="small muted">Report ${report.id}</p>
        <h1>${escapeHtml(locationText(report))}</h1>
      </div>
      ${statusBadge(report.status)}
    </div>

    ${statusSteps(report.status)}

    ${resolution ? `
      <div class="alert alert-success">
        <strong>Resolved ${timeAgo(resolution.at)}</strong> <span class="small">(${formatDate(resolution.at)})</span>
        <p>${escapeHtml(resolution.note)}</p>
      </div>` : ''}

    <div class="detail-grid">
      <img src="${escapeHtml(report.photoUrl)}" alt="Photo submitted with report ${report.id}" class="detail-photo">
      <dl class="card details">
        <dt>Problem</dt><dd>${escapeHtml(report.description)}</dd>
        <dt>Location</dt><dd>${escapeHtml(locationText(report))}</dd>
        <dt>Submitted</dt><dd>${dateWithAgo(report.createdAt)}</dd>
        <dt>Last updated</dt><dd>${dateWithAgo(report.updatedAt)}</dd>
      </dl>
    </div>

    ${staff ? updateForm(report) : ''}

    <section aria-labelledby="history-heading">
      <h2 id="history-heading">Activity</h2>
      ${historyList(report)}
    </section>`;
}

const QUEUE_FILTERS = { open: 'Open', resolved: 'Resolved', all: 'All' };

// Oldest open report first, so nothing waits forever at the bottom.
function renderMaintenance(reports, filter) {
  const shown = reports
    .filter(r => filter === 'all' || (filter === 'resolved') === (r.status === 'Resolved'))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const openCount = reports.filter(r => r.status !== 'Resolved').length;
  const tabs = Object.entries(QUEUE_FILTERS).map(([key, label]) => `
    <a href="#/maintenance/${key}" class="tab"${key === filter ? ' aria-current="page"' : ''}>${label}</a>`).join('');

  const list = shown.length
    ? `<ul class="report-list">${shown.map(reportCard).join('')}</ul>`
    : emptyState(
        filter === 'resolved' ? 'Nothing resolved yet' : 'No reports here',
        filter === 'open' ? 'All caught up. New reports from reporters will appear here.' : 'Reports will appear here once they match this filter.'
      );

  return `
    <div class="page-head">
      <div>
        <h1>Maintenance queue</h1>
        <p class="muted">${openCount} open report${openCount === 1 ? '' : 's'}. Open a report to update its status.</p>
      </div>
    </div>
    <nav class="tabs" aria-label="Filter reports">${tabs}</nav>
    ${list}`;
}

function renderNotFound(homeHash) {
  return emptyState('Report not found',
    'It may not exist, or it may belong to another account.',
    `<a class="button" href="${homeHash}">Back</a>`);
}

function renderStaffOnly() {
  return emptyState('Maintenance staff only',
    'Sign in with a staff account (sam, dana, or morgan) to see the maintenance queue.');
}

function renderLoadError(message) {
  return emptyState('Could not load this page',
    escapeHtml(message),
    '<button type="button" class="button primary" id="retry">Try again</button>');
}

function renderAccount(user) {
  if (!user) return '';
  return `
    <span class="account-name">${escapeHtml(user.displayName)}
      <span class="account-role">${escapeHtml(user.roleLabel)}</span></span>
    <button type="button" class="button account-signout" id="sign-out">Sign out</button>`;
}

function renderLogin() {
  const rows = DEMO_ACCOUNTS.map(a => `
    <li>
      <button type="button" class="button demo-account" data-username="${a.username}">
        <strong>${escapeHtml(a.displayName)}</strong>
        <span class="small muted">${escapeHtml(ROLE_LABELS[a.role])} · ${escapeHtml(a.note)} · <code>${a.username}</code></span>
      </button>
    </li>`).join('');

  return `
    <div class="login">
      <h1>Sign in to CampusFix</h1>
      <p class="muted">Campus sign-in is not connected yet. Use a demo account below.</p>

      <div id="login-alert" class="alert alert-error" role="alert" hidden></div>

      <form id="login-form" class="card form" novalidate>
        <div class="field">
          <label for="username">Username</label>
          <input id="username" name="username" type="text" autocomplete="username"
            autocapitalize="none" spellcheck="false" required>
        </div>
        <div class="field">
          <label for="password">Password</label>
          <input id="password" name="password" type="password" autocomplete="current-password" required>
        </div>
        <div class="form-actions">
          <button type="submit" class="button primary">Sign in</button>
        </div>
      </form>

      <section class="card" aria-labelledby="demo-heading">
        <h2 id="demo-heading">Demo accounts</h2>
        <p class="small muted">Choose one to sign in. The password for every demo account is <code>${DEMO_PASSWORD}</code>.</p>
        <ul class="demo-accounts">${rows}</ul>
      </section>
    </div>`;
}
