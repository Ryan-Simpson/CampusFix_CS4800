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

// Demo accounts stand in for campus sign-in (SSO) until it is connected.
// DEMO ONLY: everyone shares one published password.
const DEMO_PASSWORD = 'campusfix';
const DEMO_ACCOUNTS = [
  { username: 'alex', displayName: 'Alex Kim', role: 'reporter', note: 'Student' },
  { username: 'jordan', displayName: 'Jordan Lee', role: 'reporter', note: 'Faculty' },
  { username: 'sam', displayName: 'Sam Rivera', role: 'technician', note: 'Maintenance' },
  { username: 'dana', displayName: 'Dana Patel', role: 'dispatcher', note: 'Facilities' },
  { username: 'morgan', displayName: 'Morgan Chen', role: 'manager', note: 'Facilities' },
];

function isStaff(user) {
  return Boolean(user) && STAFF_ROLES.includes(user.role);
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

if (typeof module === 'object') {
  module.exports = {
    BUILDING_LIST, STATUSES, LIMITS, ROLES, STAFF_ROLES, ROLE_LABELS,
    DEMO_PASSWORD, DEMO_ACCOUNTS, isStaff, isJpegDataUrl, validateReport, validateUpdate,
  };
}
