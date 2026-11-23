// Browser-only helpers for the report form: the saved draft, building search,
// and photo resizing. Reports themselves are stored on the server (see api.js).

// The unfinished new-report form, kept per account in this browser, so
// leaving the page by accident loses nothing.
const draftKey = username => `campusfix.draft.${username}`;

function loadDraft(username) {
  try {
    return JSON.parse(localStorage.getItem(draftKey(username)));
  } catch (error) {
    return null;
  }
}

function saveDraft(username, draft) {
  try {
    localStorage.setItem(draftKey(username), JSON.stringify(draft));
  } catch (error) {
    // A draft is only a convenience; skip it if storage is full or blocked.
  }
}

function clearDraft(username) {
  try {
    localStorage.removeItem(draftKey(username));
  } catch (error) {
    // Nothing to clear.
  }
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

// Shrinks a photo to at most 800px on its longest side and re-encodes it as
// JPEG. Phone photos are several MB each; this keeps uploads small and fast.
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
