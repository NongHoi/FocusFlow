const TOKEN_KEY = 'focusflow_jwt';
const RAW_API_BASE = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
export const API_BASE_URL = RAW_API_BASE.replace(/\/api$/i, '');

export function buildApiUrl(path) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}/api${normalizedPath}`;
}

let memoryToken = '';

export function getAuthToken() {
  if (memoryToken) return memoryToken;
  try {
    return window.localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAuthToken(token, persist = true) {
  memoryToken = token || '';
  try {
    if (token && persist) {
      window.localStorage.setItem(TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

async function request(path, options = {}) {
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(buildApiUrl(path), {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export function getTodayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const api = {
  health: () => request('/health'),
  googleConfig: () => request('/auth/google/config'),
  googleLogin: (payload) =>
    request('/auth/google', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) => request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  register: (payload) => request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => request('/auth/me'),
  updateProfile: (payload) =>
    request('/auth/profile', { method: 'PATCH', body: JSON.stringify(payload) }),
  updatePreferences: (patch) =>
    request('/auth/preferences', { method: 'PATCH', body: JSON.stringify(patch) }),
  workspace: (date) => request(`/workspace${date ? `?date=${encodeURIComponent(date)}` : ''}`),
  createGoal: (goal) => request('/goals', { method: 'POST', body: JSON.stringify(goal) }),
  updateGoal: (id, patch) =>
    request(`/goals/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  deleteGoal: (id) => request(`/goals/${id}`, { method: 'DELETE' }),
  createTask: (task) => request('/tasks', { method: 'POST', body: JSON.stringify(task) }),
  reorderTasks: (items) =>
    request('/tasks/reorder', { method: 'PUT', body: JSON.stringify({ items }) }),
  updateTask: (id, patch) =>
    request(`/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  deleteTask: (id) => request(`/tasks/${id}`, { method: 'DELETE' }),
  createScheduleBlock: (block) =>
    request('/schedule', { method: 'POST', body: JSON.stringify(block) }),
  updateScheduleBlock: (id, patch) =>
    request(`/schedule/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  deleteScheduleBlock: (id) => request(`/schedule/${id}`, { method: 'DELETE' }),
  createNote: (note) => request('/notes', { method: 'POST', body: JSON.stringify(note) }),
  updateNote: (id, patch) =>
    request(`/notes/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  deleteNote: (id) => request(`/notes/${id}`, { method: 'DELETE' }),
  mediaNow: () => request('/media/now'),
  mediaControl: (action) =>
    request('/media/control', { method: 'POST', body: JSON.stringify({ action }) }),
  mediaSeek: (positionSec) =>
    request('/media/seek', { method: 'POST', body: JSON.stringify({ positionSec }) }),
  mediaVolume: (payload) =>
    request('/media/volume', { method: 'POST', body: JSON.stringify(payload) }),
  mediaLyrics: ({ title, artist }) =>
    request(
      `/media/lyrics?title=${encodeURIComponent(title || '')}&artist=${encodeURIComponent(
        artist || ''
      )}`
    ),
};

