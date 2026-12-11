import { useEffect, useState } from 'react';

const LEGACY_WORKSPACE_KEYS = [
  'focusflow_goals_by_date',
  'focusflow_tasks',
  'focusflow_schedule_by_date',
  'focusflow_notes',
  'focusflow_water_by_date',
  'focusflow_pomo_sessions_by_date',
  'focusflow_quick_scratch',
  'focusflow_quick_links',
  'focusflow_dark',
  'focusflow_opacity',
  'focusflow_blur',
  'focusflow_bg',
  'focusflow_custom_bg',
];

export function usePersistedState(key, initialValue) {
  const [state, setState] = useState(() => {
    try {
      const raw = window.localStorage.getItem(key);
      return raw !== null ? JSON.parse(raw) : initialValue;
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [key, state]);

  return [state, setState];
}

export function clearLegacyWorkspaceStorage() {
  try {
    LEGACY_WORKSPACE_KEYS.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Ignore storage errors
  }
}

export function getExtrasStorageKey(userId) {
  return `focusflow_extras_${String(userId || 'anon')}`;
}

export function getLocalWorkspaceStorageKey(userId) {
  return `focusflow_local_ws_${String(userId || 'anon')}`;
}

export function readJsonStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw !== null ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJsonStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function normalizeQuickLinkUrl(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

export function getQuickLinkHostname(rawUrl) {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '');
  } catch {
    return rawUrl;
  }
}

