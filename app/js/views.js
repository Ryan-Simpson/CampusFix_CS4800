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

// ---------- Triage badges ----------

const SEVERITY_ICONS = { routine: '●', urgent: '▲', emergency: '⬣' };

function severityChip(severity) {
  if (!severity) return '';
  return `<span class="chip sev sev-${severity}"><span aria-hidden="true">${SEVERITY_ICONS[severity]}</span> ${SEVERITY_LABELS[severity]}</span>`;
}

function categoryChip(category) {
  return category ? `<span class="chip chip-category">${escapeHtml(CATEGORY_LABELS[category])}</span>` : '';
}

const isTriaging = report => ['pending', 'running'].includes(report.triage.state);

// Where a report is in triage, in words. Staff and reporters both see this.
function triageWhere(report) {
  const t = report.triage;
  if (isTriaging(report)) return 'Being sorted…';
  if (t.state === 'needs_review') return 'Waiting for a dispatcher';
  return t.team ? `${TEAM_LABELS[t.team]} team` : '';
}

// The row of badges on a report card.
function triageChips(report, staff) {
  const t = report.triage;
  if (isTriaging(report)) return '<span class="chip chip-pending">Triaging…</span>';
  const chips = staff ? [severityChip(t.severity), categoryChip(t.category)] : [];
  if (t.state === 'needs_review') chips.push('<span class="chip chip-review">Needs review</span>');
  else if (t.team) chips.push(`<span class="small muted">→ ${escapeHtml(TEAM_LABELS[t.team])} team</span>`);
  return chips.join(' ');
}

function reportCard(report, staff = false) {
  const latest = [...report.history].reverse().find(h => h.kind === 'status') || report.history[0];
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
          <div class="chips">${triageChips(report, staff)}</div>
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
      <div class="history-top">${entry.kind === 'triage' ? '<span class="badge badge-triage">Triage</span>' : statusBadge(entry.status)}
        <span class="small muted">${dateWithAgo(entry.at)} · ${escapeHtml(entry.by)}</span>
      </div>
      ${entry.note ? `<p>${escapeHtml(entry.note)}</p>` : ''}
      ${entry.detail ? `<p class="small muted">${escapeHtml(entry.detail)}</p>` : ''}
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

function selectOptions(values, labels, selected, prompt) {
  return (prompt ? `<option value="">${prompt}</option>` : '') + values.map(v =>
    `<option value="${v}"${v === selected ? ' selected' : ''}>${escapeHtml(labels[v])}</option>`).join('');
}

// Dispatchers and managers can correct the category, severity and team.
function triageForm(report) {
  const t = report.triage;
  const team = t.team || CATEGORY_TEAM[t.category] || '';
  return `
    <details class="triage-change" id="triage-details">
      <summary>Change triage</summary>
      <form id="triage-form" class="form" novalidate>
        <div class="triage-fields">
          <div class="field">
            <label for="triage-category">Category</label>
            <select id="triage-category" name="category" aria-describedby="category-error">
              ${selectOptions(CATEGORIES, CATEGORY_LABELS, t.category, 'Choose…')}</select>
            <p class="field-error" id="category-error"></p>
          </div>
          <div class="field">
            <label for="triage-severity">Severity</label>
            <select id="triage-severity" name="severity" aria-describedby="severity-error">
              ${selectOptions(SEVERITIES, SEVERITY_LABELS, t.severity, 'Choose…')}</select>
            <p class="field-error" id="severity-error"></p>
          </div>
          <div class="field">
            <label for="triage-team">Team</label>
            <select id="triage-team" name="team" aria-describedby="team-error">
              ${selectOptions(TEAMS, TEAM_LABELS, team, 'Choose…')}</select>
            <p class="field-error" id="team-error"></p>
          </div>
        </div>
        <div class="field">
          <label for="triage-reason">Reason</label>
          <textarea id="triage-reason" name="reason" rows="2" maxlength="${LIMITS.note}"
            placeholder="e.g. The photo shows a gas line, not a water pipe."
            aria-describedby="reason-hint reason-error"></textarea>
          <p class="hint" id="reason-hint">Kept in the history. The reporter sees only which team it went to.</p>
          <p class="field-error" id="reason-error"></p>
        </div>
        <div class="form-actions"><button type="submit" class="button primary">Save triage</button></div>
      </form>
    </details>`;
}

// "850 ms" or "1.4 s"
function formatMs(ms) {
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;
}

// The AI's answer exactly as it came back, or null if it is not JSON.
function parseAiAnswer(raw) {
  try {
    const value = JSON.parse(raw);
    return value && typeof value === 'object' ? value : null;
  } catch {
    return null;
  }
}

function prettyJson(raw) {
  const value = parseAiAnswer(raw);
  return value ? JSON.stringify(value, null, 2) : raw;
}

// The model's own words for a value, so an unexpected one is still shown safely.
const aiLabel = (value, labels) => escapeHtml(labels[value] || String(value ?? '—'));

// Side by side: what the AI answered (before the safety check) and what
// the keyword rules would have said.
function aiVsRules(t) {
  const ai = t.model && t.aiRaw ? parseAiAnswer(t.aiRaw) : null;
  if (!ai || !t.rules) return '';
  const row = (name, aiValue, rulesValue, labels) => {
    const same = aiValue === rulesValue;
    return `<tr>
      <th scope="row">${name}</th>
      <td>${aiLabel(aiValue, labels)}</td>
      <td>${aiLabel(rulesValue, labels)}</td>
      <td>${same ? '<span aria-hidden="true">=</span> Same' : '<span aria-hidden="true">≠</span> <strong>Different</strong>'}</td>
    </tr>`;
  };
  return `
    <table class="compare">
      <caption>AI said vs keyword rules said</caption>
      <thead><tr><th scope="col"></th><th scope="col"><span aria-hidden="true">✦</span> AI said</th>
        <th scope="col">Keyword rules said</th><th scope="col">Match</th></tr></thead>
      <tbody>
        ${row('Category', ai.category, t.rules.category, CATEGORY_LABELS)}
        ${row('Severity', ai.severity, t.rules.severity, SEVERITY_LABELS)}
      </tbody>
    </table>
    <p class="small muted">Rules: ${escapeHtml(t.rules.reason || '')}</p>`;
}

// What triage did, step by step, with how long each step took.
// reveal: triage just finished while this page was open, so show the steps
// open and let them appear one after another (each with its real time).
function stepsList(t, reveal = false) {
  if (!t.steps || !t.steps.length) return '';
  const items = t.steps.map((s, i) => `
    <li style="--i:${i}"><strong>${escapeHtml(s.label)}</strong> <span class="small muted">(${formatMs(Number(s.ms) || 0)})</span>
      <br><span class="small">${escapeHtml(s.detail || '')}</span></li>`).join('');
  return `
    <details class="triage-more${reveal ? ' reveal' : ''}"${reveal ? ' open' : ''}>
      <summary>Steps (${t.steps.length})${typeof t.ms === 'number' ? `, ${formatMs(t.ms)} in total` : ''}</summary>
      <ol class="triage-steps">${items}</ol>
    </details>`;
}

// Header badge for staff: is the AI doing the triage right now?
// Managers get a button that switches it on or off.
function aiBadge(status, user) {
  if (!status) return '';
  let cls, icon, text;
  if (status.enabled && status.reachable) {
    [cls, icon, text] = ['ai-on', '✦', 'AI online'];
  } else if (!status.enabled) {
    [cls, icon, text] = ['ai-off', '○', 'AI off'];
  } else {
    [cls, icon, text] = ['ai-off', '⚠', status.url_set ? 'Rules only: AI unreachable' : 'Rules only: AI not set up'];
  }
  const detail = status.url_set ? `Model ${status.model}${status.problem ? ` (${status.problem})` : ''}` : 'OLLAMA_URL is not set';
  const content = `<span aria-hidden="true">${icon}</span> ${text}`;
  if (user.role !== 'manager') {
    return `<span class="ai-badge ${cls}" title="${escapeHtml(detail)}">${content}</span>`;
  }
  const action = status.enabled ? 'Turn the AI off (use keyword rules only)' : 'Turn the AI on';
  return `<button type="button" class="ai-badge ${cls}" id="ai-toggle" data-enabled="${status.enabled}"
    aria-label="${escapeHtml(`${text}. ${action}`)}" title="${escapeHtml(`${detail}. Click: ${action}.`)}">${content}</button>`;
}

// Staff see what was decided, by whom, and why.
function triagePanel(report, user, reveal = false) {
  const t = report.triage;
  let body;
  if (isTriaging(report)) {
    body = `
      <div class="ai-working" aria-live="polite">
        <span class="ai-thinking" aria-hidden="true"><span></span><span></span><span></span></span>
        <div>
          <p><strong>✦ ${t.state === 'running' ? 'The AI is reading this report and its photo…' : 'Waiting for the AI…'}</strong></p>
          <p class="small muted">This page updates by itself the moment it is done.</p>
        </div>
      </div>`;
  } else {
    const confidence = typeof t.confidence === 'number' ? `<dt>Confidence</dt><dd>${Math.round(t.confidence * 100)}%</dd>` : '';
    const urgency = typeof t.urgency === 'number' ? `<dt>Urgency</dt><dd>${t.urgency} / 100</dd>` : '';
    const model = t.model ? `<dt>AI model</dt><dd><code>${escapeHtml(t.model)}</code></dd>` : '';
    const time = typeof t.ms === 'number' ? `<dt>Time taken</dt><dd>${formatMs(t.ms)}</dd>` : '';
    const decider = t.by === 'ai' ? 'the AI' : t.by === 'rules' ? 'the keyword rules' : 'triage';
    body = `
      ${t.state === 'needs_review' ? `<div class="alert alert-info">No team yet: ${decider} could not decide for sure. Choose one below.</div>` : ''}
      ${t.fallbackReason ? `<p class="fallback"><span aria-hidden="true">⚠</span> <strong>Keyword rules used:</strong> ${escapeHtml(t.fallbackReason.replace(/, used keyword rules$/, ''))}.</p>` : ''}
      <dl class="triage-grid">
        <dt>Severity</dt><dd>${severityChip(t.severity) || '—'}</dd>
        <dt>Category</dt><dd>${t.category ? escapeHtml(CATEGORY_LABELS[t.category]) : '—'}</dd>
        <dt>Team</dt><dd>${t.team ? escapeHtml(TEAM_LABELS[t.team]) : '—'}</dd>
        <dt>Decided by</dt><dd>${t.by === 'ai' ? '<span aria-hidden="true">✦</span> ' : ''}${escapeHtml(TRIAGED_BY_LABELS[t.by] || '—')}</dd>
        ${confidence}${urgency}${model}${time}
      </dl>
      ${t.reason ? `<p class="triage-reason"><strong>Why:</strong> ${escapeHtml(t.reason)}</p>` : ''}
      ${t.whyFirst ? `<p class="triage-reason"><strong>For the priority board:</strong> ${escapeHtml(t.whyFirst)}</p>` : ''}
      ${t.photoNote ? `<p class="triage-reason"><strong>AI saw in the photo:</strong> ${escapeHtml(t.photoNote)}</p>` : ''}
      ${aiVsRules(t)}
      ${stepsList(t, reveal)}
      ${t.aiRaw ? `
        <details class="triage-more">
          <summary>What the AI returned</summary>
          <pre class="raw-json"><code>${escapeHtml(prettyJson(t.aiRaw))}</code></pre>
        </details>` : ''}`;
  }
  return `
    <section class="card triage-panel" aria-labelledby="triage-heading">
      <h2 id="triage-heading">Triage</h2>
      ${body}
      ${canChangeTriage(user) && !isTriaging(report) ? triageForm(report) : ''}
    </section>`;
}

function renderDetail(report, user, reveal = false) {
  const staff = isStaff(user);
  const back = staff
    ? '<a class="back-link" href="#/fixfirst">← Fix First</a>'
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
        ${staff ? '' : `<dt>Assigned to</dt><dd>${escapeHtml(triageWhere(report))}</dd>`}
        <dt>Submitted</dt><dd>${dateWithAgo(report.createdAt)}</dd>
        <dt>Last updated</dt><dd>${dateWithAgo(report.updatedAt)}</dd>
      </dl>
    </div>

    ${staff ? triagePanel(report, user, reveal) : ''}
    ${staff ? updateForm(report) : ''}

    <section aria-labelledby="history-heading">
      <h2 id="history-heading">Activity</h2>
      ${historyList(report)}
    </section>`;
}

const QUEUE_FILTERS = { open: 'Open', review: 'Needs review', resolved: 'Resolved', all: 'All' };

// Most severe first, then oldest first, so nothing waits forever at the
// bottom. Reports still being triaged go on top so they are noticed.
function queueOrder(a, b) {
  const rank = r => (isTriaging(r) ? 99 : severityRank(r.triage.severity));
  return rank(b) - rank(a) || a.createdAt.localeCompare(b.createdAt);
}

function matchesFilter(report, filter) {
  if (filter === 'all') return true;
  if (filter === 'resolved') return report.status === 'Resolved';
  if (filter === 'review') return report.status !== 'Resolved' && report.triage.state === 'needs_review';
  return report.status !== 'Resolved';
}

// Technicians get their team's queue (the server only sends those).
// Dispatchers and managers see every team, with a team filter.
function renderMaintenance(reports, filter, user, team) {
  const allTeams = !(user.role === 'technician' && user.team);
  const inTeam = reports.filter(r => !team || r.triage.team === team);
  const shown = inTeam.filter(r => matchesFilter(r, filter)).sort(queueOrder);

  const count = key => inTeam.filter(r => matchesFilter(r, key)).length;
  const filters = Object.entries(QUEUE_FILTERS).filter(([key]) => allTeams || key !== 'review');
  const tabs = filters.map(([key, label]) => {
    const n = key === 'review' ? count('review') : null;
    const suffix = team ? `/${team}` : '';
    return `<a href="#/maintenance/${key}${suffix}" class="tab${key === 'review' && n ? ' tab-alert' : ''}"${key === filter ? ' aria-current="page"' : ''}>${label}${n ? ` (${n})` : ''}</a>`;
  }).join('');

  const teamPicker = allTeams ? `
    <div class="field team-filter">
      <label for="team-filter">Team</label>
      <select id="team-filter">${selectOptions(TEAMS, TEAM_LABELS, team, 'All teams')}</select>
    </div>` : '';

  const list = shown.length
    ? `<ul class="report-list">${shown.map(r => reportCard(r, true)).join('')}</ul>`
    : emptyState(
        filter === 'resolved' ? 'Nothing resolved yet' : filter === 'review' ? 'Nothing to review' : 'No reports here',
        filter === 'open' ? 'All caught up. New reports will appear here once they are triaged.'
          : filter === 'review' ? 'Reports the AI or the rules cannot place will wait here for you.'
          : 'Reports will appear here once they match this filter.'
      );

  const openCount = count('open');
  const title = allTeams ? 'Maintenance queue' : `${TEAM_LABELS[user.team]} queue`;
  return `
    <div class="page-head">
      <div>
        <h1>${escapeHtml(title)}</h1>
        <p class="muted">${openCount} open report${openCount === 1 ? '' : 's'}, most severe first. Open a report to update it.</p>
      </div>
      ${teamPicker}
    </div>
    <nav class="tabs" aria-label="Filter reports">${tabs}</nav>
    ${list}`;
}

// ---------- Fix First board (staff) ----------

const shortBuilding = b => String(b || '').replace(/^Building\s+(\S+):\s*/, 'Bldg $1 · ');

function waitedText(hours) {
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
  if (hours < 48) return `${Math.round(hours)} h`;
  return `${Math.round(hours / 24)} days`;
}

// One labelled bar: what share of the score comes from this part.
function scoreBar(label, points, max, valueText, cls) {
  const width = Math.max(2, Math.round((points / max) * 100));
  return `
    <div class="bar-row">
      <span class="bar-label">${label}</span>
      <span class="bar" aria-hidden="true"><span class="bar-fill ${cls}" style="width:${width}%"></span></span>
      <span class="bar-value">${valueText}</span>
    </div>`;
}

function aiWhy(report) {
  const t = report.triage;
  const text = t.whyFirst || t.reason;
  if (!text) return '';
  const who = t.by === 'ai' ? '<span class="ai-mark" aria-hidden="true">✦</span>' : '';
  const label = t.by === 'ai' ? 'AI' : t.by === 'rules' ? 'Keyword rules' : 'Dispatcher';
  return `<p class="why">${who}<span class="visually-hidden">${label}: </span>${escapeHtml(text)}</p>`;
}

function fixCard({ report, priority }, rank, isNew) {
  const t = report.triage;
  const review = t.state === 'needs_review';
  const urgencySource = priority.fromAi ? '✦ AI urgency' : 'Urgency (rules)';
  return `
    <li class="fix-card${rank <= 3 ? ' top' : ''} sev-edge-${t.severity}${isNew ? ' is-new' : ''}" data-flip-id="${report.id}">
      <a href="#/reports/${report.id}" class="fix-link" aria-label="Rank ${rank}: ${escapeHtml(report.description)}">
        <span class="rank" aria-hidden="true">${rank}</span>
        <div class="fix-body">
          <div class="fix-top">
            ${severityChip(t.severity)}
            ${review ? '<span class="chip chip-review">Needs review</span>' : `<span class="small muted">${escapeHtml(TEAM_LABELS[t.team] || '')}</span>`}
            <span class="score" title="Priority score out of 100">${priority.score}</span>
          </div>
          <p class="fix-title"><strong>${escapeHtml(shortBuilding(report.building))}</strong> · ${escapeHtml(report.room)}</p>
          <p class="fix-desc${rank <= 3 ? '' : ' clamp1'}">${escapeHtml(report.description)}</p>
          ${aiWhy(report)}
          ${rank <= 3 ? `<div class="bars">
            ${scoreBar(urgencySource, priority.urgencyPoints, 85, `${priority.urgency}`, priority.fromAi ? 'fill-ai' : 'fill-rules')}
            ${scoreBar('Waiting', priority.waitPoints, MAX_WAIT_POINTS, waitedText(priority.hours), 'fill-wait')}
          </div>` : ''}
        </div>
      </a>
    </li>`;
}

// Reports the AI is reading right now, shown above the ranking.
function incomingLane(reports) {
  const incoming = reports.filter(r => r.status !== 'Resolved' && isTriaging(r));
  if (!incoming.length) return '';
  const items = incoming.map(r => `
    <li data-flip-id="${r.id}">
      <a class="incoming-card" href="#/reports/${r.id}">
      <span class="ai-thinking" aria-hidden="true"><span></span><span></span><span></span></span>
      <div>
        <p class="small"><strong>✦ ${r.triage.state === 'running' ? 'AI is reading this report' : 'Waiting for the AI'}</strong>
          · ${escapeHtml(shortBuilding(r.building))}</p>
        <p class="muted clamp1">“${escapeHtml(r.description)}”</p>
      </div>
      </a>
    </li>`).join('');
  return `<section aria-label="Being triaged now"><ul class="incoming" aria-live="polite">${items}</ul></section>`;
}

function briefingBox(briefing) {
  if (!briefing) return '';
  const ai = briefing.by === 'ai';
  const meta = ai
    ? `<span aria-hidden="true">✦</span> AI briefing · <code>${escapeHtml(briefing.model || '')}</code> · ${timeAgo(briefing.at)}`
    : `Summary (keyword rules${briefing.why ? `: ${escapeHtml(briefing.why)}` : ''})`;
  return `
    <section class="briefing${ai ? ' briefing-ai' : ''}" aria-labelledby="briefing-heading">
      <h2 id="briefing-heading" class="briefing-meta">${meta}${briefing.generating ? ' <span class="small muted">· updating…</span>' : ''}</h2>
      <p class="briefing-text" aria-live="polite">${escapeHtml(briefing.text)}</p>
    </section>`;
}

// newIds: reports that were not on the board last time (highlighted).
function renderFixFirst(reports, briefing, user, newIds = new Set()) {
  const ranked = rankReports(reports);
  const teamBoard = user.role === 'technician' && user.team;
  const title = teamBoard ? `Fix First · ${TEAM_LABELS[user.team]}` : 'Fix First';
  const top = ranked.slice(0, 3);
  const rest = ranked.slice(3);
  const emergencies = ranked.filter(e => e.report.triage.severity === 'emergency').length;

  const board = ranked.length
    ? `<ol class="podium">${top.map((e, i) => fixCard(e, i + 1, newIds.has(e.report.id))).join('')}</ol>
       ${rest.length ? `<h2 class="list-heading">Then</h2>
       <ol class="ranked" start="4">${rest.map((e, i) => fixCard(e, i + 4, newIds.has(e.report.id))).join('')}</ol>` : ''}`
    : emptyState('Nothing to fix', 'No open reports right now. New ones appear here as soon as the AI has triaged them.');

  return `
    <div class="page-head">
      <div>
        <h1>${escapeHtml(title)}</h1>
        <p class="muted">${ranked.length} open report${ranked.length === 1 ? '' : 's'}${emergencies ? `, <strong class="text-emergency">${emergencies} emergenc${emergencies === 1 ? 'y' : 'ies'}</strong>` : ''}. Ranked by the AI's urgency and how long each has waited.</p>
      </div>
      <a class="button" href="#/maintenance/open">Full queue</a>
    </div>
    ${teamBoard ? '' : briefingBox(briefing)}
    ${incomingLane(reports)}
    ${board}
    <details class="how-ranked">
      <summary>How the ranking works</summary>
      <ul>
        <li><strong>The AI reads every report</strong> (text and photo) and gives it an urgency from 0 to 100, plus a one-line reason. That is most of the score (up to 85 points).</li>
        <li><strong>Waiting time</strong> adds up to 15 points, so nothing waits forever.</li>
        <li><strong>Safety rules can only push a report up:</strong> words like gas, smoke, sparks or flooding make it an Emergency with an urgency of at least 75, whatever the AI said.</li>
        <li>If the AI is off or unreachable, the keyword rules triage instead and the board says so. Dispatchers can change any decision.</li>
      </ul>
    </details>`;
}

function renderNotFound(homeHash) {
  return emptyState('Report not found',
    'It may not exist, or it may belong to another account.',
    `<a class="button" href="${homeHash}">Back</a>`);
}

function renderStaffOnly() {
  return emptyState('Maintenance staff only',
    'Sign in with a staff account (a technician such as sam, or dana or morgan) to see the maintenance queue.');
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
      <button type="button" class="button demo-account" data-username="${a.username}" data-bronco-id="${a.broncoId}">
        <strong>${escapeHtml(a.displayName)}</strong>
        <span class="small muted">${escapeHtml(ROLE_LABELS[a.role])} · ${escapeHtml(a.note)} · <code>${a.username}</code></span>
        <span class="small muted">Demo Bronco ID <code>${a.broncoId}</code></span>
      </button>
    </li>`).join('');

  return `
    <div class="login">
      <h1>Sign in to CampusFix</h1>
      <p class="muted">Cal Poly Pomona facilities reports. Campus sign-in is not connected yet. Use a demo account below.</p>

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
        <div class="field">
          <label for="bronco-id">Bronco ID</label>
          <p class="hint" id="bronco-id-hint">9 digits. <strong>Demo IDs only. Real campus sign-in is not connected.</strong> Do not enter your real Bronco ID.</p>
          <input id="bronco-id" name="broncoId" type="text" inputmode="numeric" pattern="[0-9]{9}" maxlength="9"
            autocomplete="off" spellcheck="false" aria-describedby="bronco-id-hint" required>
        </div>
        <div class="form-actions">
          <button type="submit" class="button primary">Sign in</button>
        </div>
      </form>

      <section class="card" aria-labelledby="demo-heading">
        <h2 id="demo-heading">Demo accounts</h2>
        <p class="small muted">Choose one to sign in. The password for every demo account is <code>${DEMO_PASSWORD}</code>.
          The Bronco IDs are made up for this demo.</p>
        <ul class="demo-accounts">${rows}</ul>
      </section>
    </div>`;
}
