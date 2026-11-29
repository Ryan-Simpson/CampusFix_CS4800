// Talks to the CampusFix server. Every function returns a promise and throws
// an ApiError with a message that can be shown to the user.

class ApiError extends Error {
  constructor(status, message, fields = {}) {
    super(message);
    this.status = status; // 0 means the server could not be reached
    this.fields = fields; // { fieldName: message } for form errors
  }
}

async function request(method, url, body) {
  let response;
  try {
    response = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    throw new ApiError(0, 'Could not reach the CampusFix server. Check your connection and try again.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(response.status, data.error || `Something went wrong (error ${response.status}).`, data.fields);
  }
  return data;
}

const reportUrl = id => `/api/reports/${encodeURIComponent(id)}`;

const api = {
  me: () => request('GET', '/api/me'),
  login: (username, password, broncoId) => request('POST', '/api/login', { username, password, broncoId }),
  logout: () => request('POST', '/api/logout'),
  listReports: () => request('GET', '/api/reports'),
  getReport: id => request('GET', reportUrl(id)),
  createReport: (values, photo) => request('POST', '/api/reports', { ...values, photo }),
  updateReport: (id, status, note) => request('PATCH', reportUrl(id), { status, note }),
  briefing: () => request('GET', '/api/briefing'),
  changeTriage: (id, values) => request('PATCH', `${reportUrl(id)}/triage`, values),
  aiStatus: () => request('GET', '/api/ai/status'),
  setAi: enabled => request('POST', '/api/ai/toggle', { enabled }),
};
