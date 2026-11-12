// Report data: validation, saving to localStorage, and photo resizing.
// Every report is kept in one JSON array under STORAGE_KEY.

const STORAGE_KEY = 'campusfix.reports.v1';
const DRAFT_KEY = 'campusfix.draft';
const STATUSES = ['Submitted', 'Acknowledged', 'In progress', 'Resolved'];

const LIMITS = { room: 80, descriptionMin: 10, description: 500, note: 500 };

function loadReports() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch (error) {
    console.warn('Could not read saved reports:', error);
    return [];
  }
}

// Returns false when the browser refuses to save (usually storage is full).
function saveReports(reports) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
    return true;
  } catch (error) {
    console.warn('Could not save reports:', error);
    return false;
  }
}

function getReport(id) {
  return loadReports().find(report => report.id === id) || null;
}

function clearReports() {
  localStorage.removeItem(STORAGE_KEY);
  clearDraft();
}

// The unfinished new-report form, so leaving the page by accident loses nothing.
function loadDraft() {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_KEY));
  } catch (error) {
    return null;
  }
}

function saveDraft(draft) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch (error) {
    // A draft is only a convenience; skip it if storage is full.
  }
}

function clearDraft() {
  localStorage.removeItem(DRAFT_KEY);
}

// IDs count up from CF-1001 so they are short enough to read aloud.
function nextReportId(reports) {
  const numbers = reports.map(report => Number(report.id.replace('CF-', '')) || 0);
  return 'CF-' + (Math.max(1000, ...numbers) + 1);
}

// Buildings whose number starts with the search ("8" finds 8, 80, 81…)
// or whose name contains it ("lib" finds the Library).
function searchBuildings(text) {
  const typed = text.trim().toLowerCase().replace(/^(building|bldg)\s*/, '');
  if (!typed) return BUILDINGS;
  return BUILDINGS.filter(b => {
    const [, number = '', name = b] = b.match(/^Building (\S+): (.*)$/) || [];
    return number.toLowerCase().startsWith(typed) || name.toLowerCase().includes(typed);
  });
}

// Each validate function returns { fieldName: message } for every problem.
function validateReport(values, photo) {
  const errors = {};
  if (!BUILDINGS.includes(values.building)) {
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

function createReport(values, photo) {
  const reports = loadReports();
  const now = new Date().toISOString();
  const report = {
    id: nextReportId(reports),
    building: values.building,
    room: values.room,
    description: values.description,
    photo,
    status: 'Submitted',
    createdAt: now,
    updatedAt: now,
    history: [{ status: 'Submitted', note: '', by: 'Reporter', at: now }],
  };
  reports.push(report);
  return saveReports(reports) ? report : null;
}

// Changes the status and records the change in the report's history.
function updateReport(id, status, note) {
  const reports = loadReports();
  const report = reports.find(r => r.id === id);
  if (!report) return null;

  const now = new Date().toISOString();
  report.status = status;
  report.updatedAt = now;
  report.history.push({ status, note, by: 'Maintenance staff', at: now });
  return saveReports(reports) ? report : null;
}

// Shrinks a photo to at most 800px on its longest side and re-encodes it as
// JPEG. Phone photos are several MB each, and localStorage holds only ~5 MB.
function resizePhoto(file, maxSize = 800) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.75));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('This file could not be read as an image.'));
    };
    img.src = url;
  });
}
