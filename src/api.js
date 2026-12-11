const TOKEN_KEY = 'focusflow_jwt';
const MEDIA_BRIDGE_URL_KEY = 'focusflow_media_bridge_url';
export const DEFAULT_MEDIA_BRIDGE_URL = 'http://localhost:5005';
const FALLBACK_MEDIA_BRIDGE_URLS = [DEFAULT_MEDIA_BRIDGE_URL, 'http://localhost:5000'];

export function normalizeBaseUrl(raw) {
  return String(raw || '')
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/api$/i, '');
}

export const API_BASE_URL = normalizeBaseUrl(import.meta.env.VITE_API_URL || '');

export function isUsingRemoteApi() {
  return Boolean(API_BASE_URL);
}

export function getMediaBridgeUrl() {
  try {
    return normalizeBaseUrl(window.localStorage.getItem(MEDIA_BRIDGE_URL_KEY) || '');
  } catch {
    return '';
  }
}

export function setMediaBridgeUrl(url) {
  const clean = normalizeBaseUrl(url);
  try {
    if (clean) {
      window.localStorage.setItem(MEDIA_BRIDGE_URL_KEY, clean);
    } else {
      window.localStorage.removeItem(MEDIA_BRIDGE_URL_KEY);
    }
  } catch {
    // Ignore storage errors
  }
  return clean;
}

export function buildApiUrl(path, baseUrl = API_BASE_URL) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${normalizeBaseUrl(baseUrl)}/api${normalizedPath}`;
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

async function mediaRequest(path, options = {}, bridgeUrl = '') {
  const cleanBridge = normalizeBaseUrl(bridgeUrl);
  if (!cleanBridge) {
    return request(path, options);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs || 2500);
  try {
    const res = await fetch(buildApiUrl(path, cleanBridge), {
      method: options.method || 'GET',
      body: options.body,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

export async function probeMediaBridge(preferredUrl = '') {
  const candidates = [];
  const seen = new Set();
  for (const raw of [preferredUrl, getMediaBridgeUrl(), ...FALLBACK_MEDIA_BRIDGE_URLS]) {
    const clean = normalizeBaseUrl(raw);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    candidates.push(clean);
  }
  for (const candidate of candidates) {
    try {
      const snap = await mediaRequest('/media/now', { timeoutMs: 900 }, candidate);
      if (snap && snap.supported) {
        return { url: candidate, snap };
      }
    } catch {
      // Ignore unreachable local bridge candidate
    }
  }
  return null;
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
  createMcpToken: (payload = { rotate: true }) =>
    request('/auth/mcp-token', { method: 'POST', body: JSON.stringify(payload) }),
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
  mediaNow: (bridgeUrl = '') => mediaRequest('/media/now', {}, bridgeUrl),
  mediaControl: (action, bridgeUrl = '') =>
    mediaRequest('/media/control', { method: 'POST', body: JSON.stringify({ action }) }, bridgeUrl),
  mediaSeek: (positionSec, bridgeUrl = '') =>
    mediaRequest('/media/seek', { method: 'POST', body: JSON.stringify({ positionSec }) }, bridgeUrl),
  mediaVolume: (payload, bridgeUrl = '') =>
    mediaRequest('/media/volume', { method: 'POST', body: JSON.stringify(payload) }, bridgeUrl),
  mediaLyrics: ({ title, artist }) =>
    request(
      `/media/lyrics?title=${encodeURIComponent(title || '')}&artist=${encodeURIComponent(
        artist || ''
      )}`
    ),
};

