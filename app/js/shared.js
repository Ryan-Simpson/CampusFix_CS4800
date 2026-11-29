// Rules shared by the browser and the server, so a report is checked the same
// way in both places. The browser loads this as a normal <script>; the server
// loads it with require(). The server never trusts the browser's check.

const BUILDING_LIST = typeof module === 'object' ? require('./buildings.js') : BUILDINGS;

const STATUSES = ['Submitted', 'Acknowledged', 'In progress', 'Resolved'];

const LIMITS = {
  room: 80,
  descriptionMin: 10,
  description: 500,
  note: 500,
  photoChars: 2000000, // about 1.5 MB of JPEG; resized phone photos are ~50–150 KB
};

const ROLES = ['reporter', 'technician', 'dispatcher', 'manager'];
const STAFF_ROLES = ['technician', 'dispatcher', 'manager'];
const ROLE_LABELS = {
  reporter: 'Reporter',
  technician: 'Technician',
  dispatcher: 'Dispatcher',
  manager: 'Facilities manager',
};

// Roles that can change a report's category, severity or team.
const TRIAGE_ROLES = ['dispatcher', 'manager'];

// Triage: what kind of problem, how bad, and which team fixes it.
const CATEGORIES = ['electrical', 'plumbing', 'hvac', 'structural', 'custodial', 'safety', 'other'];
const CATEGORY_LABELS = {
  electrical: 'Electrical',
  plumbing: 'Plumbing',
  hvac: 'Heating & cooling',
  structural: 'Structural',
  custodial: 'Custodial',
  safety: 'Safety',
  other: 'Other',
};

// Lowest to highest.
const SEVERITIES = ['routine', 'urgent', 'emergency'];
const SEVERITY_LABELS = { routine: 'Routine', urgent: 'Urgent', emergency: 'Emergency' };
const severityRank = severity => SEVERITIES.indexOf(severity);

const TEAMS = ['electrical', 'plumbing', 'hvac', 'grounds', 'custodial', 'safety'];
const TEAM_LABELS = {
  electrical: 'Electrical',
  plumbing: 'Plumbing',
  hvac: 'HVAC',
  grounds: 'Building & Grounds',
  custodial: 'Custodial',
  safety: 'Safety',
};

// Which team each category goes to. "Other" has no team: a dispatcher decides.
const CATEGORY_TEAM = {
  electrical: 'electrical',
  plumbing: 'plumbing',
  hvac: 'hvac',
  structural: 'grounds',
  custodial: 'custodial',
  safety: 'safety',
  other: null,
};

// pending: waiting to be triaged; running: being triaged now;
// done: has a team; needs_review: a dispatcher has to choose.
const TRIAGE_STATES = ['pending', 'running', 'done', 'needs_review'];

// Who made the triage decision.
const TRIAGED_BY_LABELS = { rules: 'Keyword rules', ai: 'Triage AI', dispatcher: 'Dispatcher' };

// Demo accounts stand in for campus sign-in (SSO) until it is connected.
// DEMO ONLY: everyone shares one published password.
// Technicians belong to one team and see that team's queue.
// Each account also has a fake 9-digit Bronco ID (CPP's student/staff number),
// which sign-in checks as a stand-in for campus single sign-on. These IDs are
// made up (they start with 000000) and must never be swapped for real ones.
const DEMO_PASSWORD = 'campusfix';
const BRONCO_ID_PATTERN = /^\d{9}$/;
const isBroncoIdFormat = value => typeof value === 'string' && BRONCO_ID_PATTERN.test(value);
const DEMO_ACCOUNTS = [
  { username: 'alex', displayName: 'Alex Kim', role: 'reporter', note: 'Student', broncoId: '000000101' },
  { username: 'jordan', displayName: 'Jordan Lee', role: 'reporter', note: 'Faculty', broncoId: '000000102' },
  { username: 'sam', displayName: 'Sam Rivera', role: 'technician', team: 'plumbing', note: 'Plumbing', broncoId: '000000103' },
  { username: 'eli', displayName: 'Eli Brooks', role: 'technician', team: 'electrical', note: 'Electrical', broncoId: '000000104' },
  { username: 'casey', displayName: 'Casey Nguyen', role: 'technician', team: 'hvac', note: 'HVAC', broncoId: '000000105' },
  { username: 'taylor', displayName: 'Taylor Ortiz', role: 'technician', team: 'grounds', note: 'Building & Grounds', broncoId: '000000106' },
  { username: 'jamie', displayName: 'Jamie Park', role: 'technician', team: 'custodial', note: 'Custodial', broncoId: '000000107' },
  { username: 'quinn', displayName: 'Quinn Foster', role: 'technician', team: 'safety', note: 'Safety', broncoId: '000000108' },
  { username: 'dana', displayName: 'Dana Patel', role: 'dispatcher', note: 'Facilities', broncoId: '000000109' },
  { username: 'morgan', displayName: 'Morgan Chen', role: 'manager', note: 'Facilities', broncoId: '000000110' },
];

function isStaff(user) {
  return Boolean(user) && STAFF_ROLES.includes(user.role);
}

function canChangeTriage(user) {
  return Boolean(user) && TRIAGE_ROLES.includes(user.role);
}

// Photos arrive as JPEG data URLs (the browser resizes and re-encodes them).
function isJpegDataUrl(photo) {
  return typeof photo === 'string' &&
    photo.length <= LIMITS.photoChars &&
    /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(photo);
}

// Each validate function returns { fieldName: message } for every problem.
function validateReport(values, photo) {
  const errors = {};
  if (!BUILDING_LIST.includes(values.building)) {
    errors.building = 'Choose the building or area.';
  }
  if (!values.room) {
    errors.room = 'Enter the room or a nearby landmark.';
  } else if (values.room.length > LIMITS.room) {
    errors.room = `Keep this under ${LIMITS.room} characters.`;
  }
  if (values.description.length < LIMITS.descriptionMin) {
    errors.description = `Describe the problem in at least ${LIMITS.descriptionMin} characters.`;
  } else if (values.description.length > LIMITS.description) {
    errors.description = `Keep the description under ${LIMITS.description} characters.`;
  }
  if (!photo) {
    errors.photo = 'Add a photo of the problem.';
  } else if (!isJpegDataUrl(photo)) {
    errors.photo = 'The photo could not be read. Choose it again.';
  }
  return errors;
}

function validateUpdate(report, status, note) {
  const errors = {};
  if (!STATUSES.includes(status)) {
    errors.status = 'Choose a status.';
  } else if (status === 'Resolved' && !note) {
    errors.note = 'Add a resolution note so the reporter knows what was done.';
  } else if (status === report.status && !note) {
    errors.note = 'Choose a new status or add a note.';
  }
  if (note.length > LIMITS.note) {
    errors.note = `Keep the note under ${LIMITS.note} characters.`;
  }
  return errors;
}

// ---------- Fix First ranking ----------
// Score = the AI's urgency (0-100) x 0.85 + time waiting (up to 15 points
// after 10 hours). The severity sets a minimum urgency, so the safety floor
// always wins: an Emergency never scores below 75 x 0.85. Reports triaged by
// the keyword rules (no AI urgency) use a typical urgency for their severity.
const SEVERITY_URGENCY = { routine: 25, urgent: 55, emergency: 85 };
const SEVERITY_MIN_URGENCY = { routine: 0, urgent: 40, emergency: 75 };
const URGENCY_WEIGHT = 0.85;
const MAX_WAIT_POINTS = 15;
const WAIT_POINTS_PER_HOUR = 1.5;

function priorityOf(report, now = Date.now()) {
  const t = report.triage || {};
  const severity = SEVERITIES.includes(t.severity) ? t.severity : 'routine';
  const fromAi = typeof t.urgency === 'number';
  const urgency = Math.max(fromAi ? t.urgency : SEVERITY_URGENCY[severity], SEVERITY_MIN_URGENCY[severity]);
  const hours = Math.max(0, (now - Date.parse(report.createdAt)) / 3600000);
  const waitPoints = Math.min(MAX_WAIT_POINTS, hours * WAIT_POINTS_PER_HOUR);
  const urgencyPoints = urgency * URGENCY_WEIGHT;
  return {
    score: Math.round(urgencyPoints + waitPoints),
    urgency, fromAi, hours,
    urgencyPoints: Math.round(urgencyPoints),
    waitPoints: Math.round(waitPoints),
  };
}

// Open, triaged reports, highest priority first (ties: oldest first).
function rankReports(reports, now = Date.now()) {
  return reports
    .filter(r => r.status !== 'Resolved' && r.triage && ['done', 'needs_review'].includes(r.triage.state))
    .map(r => ({ report: r, priority: priorityOf(r, now) }))
    .sort((a, b) => b.priority.score - a.priority.score || a.report.createdAt.localeCompare(b.report.createdAt));
}

// A dispatcher's change to category, severity and team. The reason is kept
// in the history so every override can be explained later.
function validateTriage(values) {
  const errors = {};
  if (!CATEGORIES.includes(values.category)) errors.category = 'Choose a category.';
  if (!SEVERITIES.includes(values.severity)) errors.severity = 'Choose a severity.';
  if (!TEAMS.includes(values.team)) errors.team = 'Choose a team.';
  if (!values.reason) {
    errors.reason = 'Say why you are changing this, for the history.';
  } else if (values.reason.length > LIMITS.note) {
    errors.reason = `Keep the reason under ${LIMITS.note} characters.`;
  }
  return errors;
}

if (typeof module === 'object') {
  module.exports = {
    BUILDING_LIST, STATUSES, LIMITS, ROLES, STAFF_ROLES, ROLE_LABELS, TRIAGE_ROLES,
    CATEGORIES, CATEGORY_LABELS, SEVERITIES, SEVERITY_LABELS, severityRank,
    TEAMS, TEAM_LABELS, CATEGORY_TEAM, TRIAGE_STATES, TRIAGED_BY_LABELS,
    SEVERITY_URGENCY, SEVERITY_MIN_URGENCY, URGENCY_WEIGHT, MAX_WAIT_POINTS, priorityOf, rankReports,
    DEMO_PASSWORD, DEMO_ACCOUNTS, BRONCO_ID_PATTERN, isBroncoIdFormat, isStaff, canChangeTriage, isJpegDataUrl,
    validateReport, validateUpdate, validateTriage,
  };
}
