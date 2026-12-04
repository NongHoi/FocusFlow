import React, { useState, useMemo, useEffect, useLayoutEffect, useRef } from 'react';
import {
  api,
  buildApiUrl,
  DEFAULT_MEDIA_BRIDGE_URL,
  getAuthToken,
  getMediaBridgeUrl,
  getTodayKey,
  isUsingRemoteApi,
  normalizeBaseUrl,
  probeMediaBridge,
  setAuthToken,
  setMediaBridgeUrl,
} from './api.js';
import {
  Sun,
  Moon,
  CheckSquare,
  FileText,
  Calendar,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Target,
  PlusCircle,
  CalendarPlus,
  Play,
  Pause,
  RotateCcw,
  Check,
  Plus,
  Trash2,
  Link2,
  CheckCircle2,
  Clock,
  Sparkles,
  X,
  Layers,
  ArrowRight,
  Filter,
  SlidersHorizontal,
  Image as ImageIcon,
  Upload,
  Menu,
  Pin,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  Heading2,
  Eye,
  EyeOff,
  LogOut,
  Pencil,
  Music,
  SkipBack,
  SkipForward,
  Droplets,
  BarChart3,
  LayoutGrid,
  Volume2,
  VolumeX,
  AlignLeft,
  Maximize2,
  Minimize2,
  Minus,
  ChevronDown,
  Globe,
  ExternalLink,
  User,
  Camera,
  GripVertical,
  Mail,
  Lock,
} from 'lucide-react';

function shiftDateKey(dateKey, deltaDays) {
  const [y, m, d] = String(dateKey || getTodayKey())
    .split('-')
    .map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  return getTodayKey(dt);
}

function formatShortDateVi(dateKey) {
  const [y, m, d] = String(dateKey || getTodayKey())
    .split('-')
    .map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return new Intl.DateTimeFormat('vi-VN', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(dt);
}

function formatTaskDateMilestone(dateKey, todayKey = getTodayKey()) {
  const cleanKey = dateKey || todayKey;
  const formatted = formatShortDateVi(cleanKey);
  const shortDDMM = cleanKey.split('-').slice(1).reverse().join('/');
  if (cleanKey === todayKey) {
    return { title: `Hôm nay · ${formatted}`, short: 'Hôm nay' };
  }
  if (cleanKey === shiftDateKey(todayKey, 1)) {
    return { title: `Ngày mai · ${formatted}`, short: `Ngày mai (${shortDDMM})` };
  }
  if (cleanKey === shiftDateKey(todayKey, -1)) {
    return { title: `Hôm qua · ${formatted}`, short: `Hôm qua (${shortDDMM})` };
  }
  return { title: formatted, short: shortDDMM };
}

function getSuggestedNowHHMM(nowDate = new Date()) {
  const totalMins = nowDate.getHours() * 60 + nowDate.getMinutes();
  const rounded = Math.ceil((totalMins + 1) / 15) * 15;
  const clamped = Math.min(23 * 60 + 45, rounded);
  const hh = String(Math.floor(clamped / 60)).padStart(2, '0');
  const mm = String(clamped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function timeToMinutes(hhmm) {
  const [h, m] = String(hhmm || '00:00')
    .split(':')
    .map(Number);
  return (h || 0) * 60 + (m || 0);
}

function shiftMonthKey(monthKey, deltaMonths) {
  const [y, m] = String(monthKey || getTodayKey().slice(0, 7))
    .split('-')
    .map(Number);
  const dt = new Date(y, (m || 1) - 1 + deltaMonths, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthTitleVi(monthKey) {
  const [y, m] = String(monthKey || getTodayKey().slice(0, 7))
    .split('-')
    .map(Number);
  return `Tháng ${m || 1}, ${y || new Date().getFullYear()}`;
}

function getMonthGridCells(monthKey) {
  const [y, m] = String(monthKey || getTodayKey().slice(0, 7))
    .split('-')
    .map(Number);
  const firstDay = new Date(y, (m || 1) - 1, 1);
  const lastDay = new Date(y, m || 1, 0);
  // Monday = 0 ... Sunday = 6
  const startOffset = (firstDay.getDay() + 6) % 7;
  const totalCells = Math.ceil((startOffset + lastDay.getDate()) / 7) * 7;
  const cells = [];
  for (let i = 0; i < totalCells; i++) {
    const dt = new Date(y, (m || 1) - 1, 1 - startOffset + i);
    cells.push({
      dateKey: getTodayKey(dt),
      dayNumber: dt.getDate(),
      inCurrentMonth: dt.getMonth() === (m || 1) - 1 && dt.getFullYear() === y,
    });
  }
  return cells;
}

function formatDurationMMSS(totalSec) {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function buildTimedWords(rawBody, lineStartSec) {
  const inlineTagRe = /<(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?>/g;
  if (inlineTagRe.test(rawBody)) {
    inlineTagRe.lastIndex = 0;
    const parts = rawBody.split(/(<\d{1,2}:\d{2}(?:\.\d{1,3})?>)/);
    let cursorSec = lineStartSec;
    const timed = [];
    for (const part of parts) {
      const tm = part.match(/^<(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?>$/);
      if (tm) {
        const mins = Number(tm[1]) || 0;
        const secs = Number(tm[2]) || 0;
        const frac = tm[3] ? Number(tm[3].padEnd(3, '0')) / 1000 : 0;
        cursorSec = mins * 60 + secs + frac;
      } else {
        const chunkWords = part.trim().split(/\s+/).filter(Boolean);
        chunkWords.forEach((w) => {
          timed.push({ text: w, startSec: cursorSec });
        });
      }
    }
    if (timed.length > 0) {
      return {
        text: timed.map((w) => w.text).join(' '),
        words: timed,
        hasWordTimestamps: true,
      };
    }
  }

  const cleanText = rawBody.replace(/<\d{1,2}:\d{2}(?:\.\d{1,3})?>/g, '').trim();
  const tokens = cleanText.split(/\s+/).filter(Boolean);
  const weights = tokens.map((w) => Math.max(1.2, w.length + 0.7));
  const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
  let acc = 0;
  const words = tokens.map((w, idx) => {
    const startFrac = acc / totalWeight;
    acc += weights[idx];
    const endFrac = acc / totalWeight;
    return { text: w, startFrac, endFrac };
  });
  return { text: cleanText, words, hasWordTimestamps: false };
}

function parseLrcLyrics(lrcText) {
  if (!lrcText) return [];
  const rows = [];
  const lineRe = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\](.*)/;
  for (const rawLine of String(lrcText).split(/\r?\n/)) {
    const m = rawLine.match(lineRe);
    if (!m) continue;
    const mins = Number(m[1]) || 0;
    const secs = Number(m[2]) || 0;
    const frac = m[3] ? Number(m[3].padEnd(3, '0')) / 1000 : 0;
    const timeSec = mins * 60 + secs + frac;
    const parsed = buildTimedWords(m[4], timeSec);
    if (parsed.text) {
      rows.push({ timeSec, ...parsed });
    }
  }
  return rows.sort((a, b) => a.timeSec - b.timeSec);
}

const DEFAULT_SAVED_ACCOUNTS = [
  {
    id: 'acc-nhoi',
    name: 'Nhoi',
    email: 'nhoi@focusflow.app',
    password: '123456',
    role: 'Tài khoản mẫu',
    avatarBg: 'from-teal-500 to-indigo-600',
  },
];

const DEFAULT_QUICK_LINKS = [
  { id: 'ql-chatgpt', title: 'ChatGPT', url: 'https://chatgpt.com' },
  { id: 'ql-github', title: 'GitHub', url: 'https://github.com' },
  { id: 'ql-youtube', title: 'YouTube', url: 'https://www.youtube.com' },
  { id: 'ql-gmail', title: 'Gmail', url: 'https://mail.google.com' },
  { id: 'ql-drive', title: 'Google Drive', url: 'https://drive.google.com' },
  { id: 'ql-spotify', title: 'Spotify', url: 'https://open.spotify.com' },
];

function normalizeQuickLinkUrl(raw) {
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

function getQuickLinkHostname(rawUrl) {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '');
  } catch {
    return rawUrl;
  }
}

const AVATAR_BG_PRESETS = [
  { id: 'apple-blue', label: 'Apple Blue', cls: 'from-[#0A84FF] to-[#0071E3]' },
  { id: 'teal-indigo', label: 'Ngọc Chàm', cls: 'from-teal-500 to-indigo-600' },
  { id: 'rose-amber', label: 'San hô', cls: 'from-rose-500 to-orange-500' },
  { id: 'violet-fuchsia', label: 'Tím Lavender', cls: 'from-violet-600 to-fuchsia-500' },
  { id: 'emerald-cyan', label: 'Bạc hà', cls: 'from-emerald-500 to-cyan-500' },
  { id: 'amber-rose', label: 'Hoàng hôn', cls: 'from-amber-500 to-rose-500' },
  { id: 'sky-blue', label: 'Thiên thanh', cls: 'from-sky-500 to-blue-700' },
  { id: 'graphite', label: 'Graphite', cls: 'from-slate-600 to-slate-900' },
];

function renderUserAvatar(userObj, sizeClass = 'w-8 h-8', textClass = 'text-xs') {
  const initial = (userObj?.name || userObj?.email || 'B')[0].toUpperCase();
  const bg = userObj?.avatarBg || 'from-teal-500 to-indigo-600';
  return (
    <div
      className={`${sizeClass} relative rounded-full bg-gradient-to-br ${bg} text-white font-bold ${textClass} flex items-center justify-center shrink-0 overflow-hidden shadow-xs`}
    >
      <span>{initial}</span>
      {userObj?.avatarUrl ? (
        <img
          src={userObj.avatarUrl}
          alt={userObj?.name || 'Avatar'}
          className="absolute inset-0 w-full h-full object-cover"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
      ) : null}
    </div>
  );
}

function usePersistedState(key, initialValue) {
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

function clearLegacyWorkspaceStorage() {
  try {
    LEGACY_WORKSPACE_KEYS.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Ignore storage errors
  }
}

function getExtrasStorageKey(userId) {
  return `focusflow_extras_${String(userId || 'anon')}`;
}

function getLocalWorkspaceStorageKey(userId) {
  return `focusflow_local_ws_${String(userId || 'anon')}`;
}

function readJsonStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw !== null ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

const BG_PRESETS = [
  {
    id: 'aqua-lavender',
    name: 'Ngọc & Oải hương',
    swatch: 'linear-gradient(135deg, #5eead4 0%, #7dd3fc 50%, #c4b5fd 100%)',
    lightBg: 'linear-gradient(135deg, #ccfbf1 0%, #e0f2fe 48%, #ede9fe 100%)',
    darkBg: 'linear-gradient(135deg, #040816 0%, #0a1333 50%, #160d36 100%)',
    blobsLight: [
      'rgba(45,212,191,0.55)',
      'rgba(167,139,250,0.50)',
      'rgba(56,189,248,0.50)',
      'rgba(240,171,252,0.45)',
    ],
    blobsDark: [
      'rgba(34,211,238,0.34)',
      'rgba(99,102,241,0.38)',
      'rgba(59,130,246,0.34)',
      'rgba(168,85,247,0.30)',
    ],
  },
  {
    id: 'sunset-coral',
    name: 'Hoàng hôn San hô',
    swatch: 'linear-gradient(135deg, #fda4af 0%, #fdba74 50%, #c084fc 100%)',
    lightBg: 'linear-gradient(135deg, #ffe4e6 0%, #ffedd5 48%, #fae8ff 100%)',
    darkBg: 'linear-gradient(135deg, #1b0714 0%, #2b1024 50%, #1e1035 100%)',
    blobsLight: [
      'rgba(251,113,133,0.52)',
      'rgba(251,146,60,0.48)',
      'rgba(217,70,239,0.40)',
      'rgba(253,224,71,0.42)',
    ],
    blobsDark: [
      'rgba(244,63,94,0.36)',
      'rgba(249,115,22,0.30)',
      'rgba(192,132,252,0.32)',
      'rgba(251,191,36,0.22)',
    ],
  },
  {
    id: 'misty-emerald',
    name: 'Rừng Sương Mai',
    swatch: 'linear-gradient(135deg, #6ee7b7 0%, #2dd4bf 50%, #38bdf8 100%)',
    lightBg: 'linear-gradient(135deg, #d1fae5 0%, #ccfbf1 50%, #e0f2fe 100%)',
    darkBg: 'linear-gradient(135deg, #031512 0%, #052626 50%, #071b2e 100%)',
    blobsLight: [
      'rgba(16,185,129,0.48)',
      'rgba(20,184,166,0.46)',
      'rgba(56,189,248,0.44)',
      'rgba(163,230,53,0.34)',
    ],
    blobsDark: [
      'rgba(16,185,129,0.34)',
      'rgba(45,212,191,0.30)',
      'rgba(14,165,233,0.32)',
      'rgba(52,211,153,0.24)',
    ],
  },
  {
    id: 'cosmic-aurora',
    name: 'Cực Quang Tím',
    swatch: 'linear-gradient(135deg, #818cf8 0%, #c084fc 50%, #38bdf8 100%)',
    lightBg: 'linear-gradient(135deg, #e0e7ff 0%, #f3e8ff 50%, #dbeafe 100%)',
    darkBg: 'linear-gradient(135deg, #09051f 0%, #170a3b 50%, #091d3e 100%)',
    blobsLight: [
      'rgba(129,140,248,0.52)',
      'rgba(192,132,252,0.50)',
      'rgba(56,189,248,0.45)',
      'rgba(244,114,182,0.42)',
    ],
    blobsDark: [
      'rgba(139,92,246,0.42)',
      'rgba(232,121,249,0.30)',
      'rgba(34,211,238,0.32)',
      'rgba(99,102,241,0.38)',
    ],
  },
  {
    id: 'minimal-studio',
    name: 'Tối Giản Bạc',
    swatch: 'linear-gradient(135deg, #e2e8f0 0%, #cbd5e1 50%, #94a3b8 100%)',
    lightBg: 'linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 50%, #f8fafc 100%)',
    darkBg: 'linear-gradient(135deg, #09090b 0%, #18181b 50%, #0f172a 100%)',
    blobsLight: [
      'rgba(148,163,184,0.38)',
      'rgba(100,116,139,0.25)',
      'rgba(203,213,225,0.55)',
      'rgba(129,140,248,0.22)',
    ],
    blobsDark: [
      'rgba(100,116,139,0.28)',
      'rgba(71,85,105,0.24)',
      'rgba(99,102,241,0.20)',
      'rgba(56,189,248,0.18)',
    ],
  },
  {
    id: 'silk-waves',
    name: 'Sóng Lụa 3D',
    swatch: 'linear-gradient(135deg, #0ea5e9 0%, #6366f1 50%, #ec4899 100%)',
    imageLight: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1440 900'%3E%3Cdefs%3E%3ClinearGradient id='g1' x1='0%25' y1='0%25' x2='100%25' y2='100%25'%3E%3Cstop offset='0%25' stop-color='%23bae6fd'/%3E%3Cstop offset='50%25' stop-color='%23ddd6fe'/%3E%3Cstop offset='100%25' stop-color='%23fbcfe8'/%3E%3C/linearGradient%3E%3ClinearGradient id='g2' x1='0%25' y1='0%25' x2='100%25' y2='0%25'%3E%3Cstop offset='0%25' stop-color='%2338bdf8' stop-opacity='0.55'/%3E%3Cstop offset='50%25' stop-color='%23818cf8' stop-opacity='0.6'/%3E%3Cstop offset='100%25' stop-color='%23f472b6' stop-opacity='0.55'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='1440' height='900' fill='url(%23g1)'/%3E%3Cpath d='M0,320 C260,180 520,460 820,300 C1080,160 1260,340 1440,240 L1440,900 L0,900 Z' fill='url(%23g2)'/%3E%3Cpath d='M0,560 C320,400 620,700 980,520 C1180,420 1320,560 1440,480 L1440,900 L0,900 Z' fill='%232dd4bf' fill-opacity='0.35'/%3E%3Ccircle cx='280' cy='210' r='160' fill='%23ffffff' fill-opacity='0.45'/%3E%3Ccircle cx='1160' cy='220' r='200' fill='%23a78bfa' fill-opacity='0.38'/%3E%3C/svg%3E")`,
    imageDark: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1440 900'%3E%3Cdefs%3E%3ClinearGradient id='dg1' x1='0%25' y1='0%25' x2='100%25' y2='100%25'%3E%3Cstop offset='0%25' stop-color='%23040816'/%3E%3Cstop offset='50%25' stop-color='%231e1b4b'/%3E%3Cstop offset='100%25' stop-color='%233b0764'/%3E%3C/linearGradient%3E%3ClinearGradient id='dg2' x1='0%25' y1='0%25' x2='100%25' y2='0%25'%3E%3Cstop offset='0%25' stop-color='%230284c7' stop-opacity='0.45'/%3E%3Cstop offset='50%25' stop-color='%236366f1' stop-opacity='0.5'/%3E%3Cstop offset='100%25' stop-color='%23db2777' stop-opacity='0.45'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='1440' height='900' fill='url(%23dg1)'/%3E%3Cpath d='M0,320 C260,180 520,460 820,300 C1080,160 1260,340 1440,240 L1440,900 L0,900 Z' fill='url(%23dg2)'/%3E%3Cpath d='M0,560 C320,400 620,700 980,520 C1180,420 1320,560 1440,480 L1440,900 L0,900 Z' fill='%2306b6d4' fill-opacity='0.28'/%3E%3Ccircle cx='280' cy='210' r='160' fill='%2338bdf8' fill-opacity='0.22'/%3E%3Ccircle cx='1160' cy='220' r='200' fill='%23a855f7' fill-opacity='0.26'/%3E%3C/svg%3E")`,
  },
];

const PROJECTS = [
  {
    id: 'personal',
    name: 'Cá nhân',
    dotClass: 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.85)]',
    badgeClass:
      'bg-emerald-400/20 text-emerald-800 border border-emerald-300/60 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-400/30',
    blockClass:
      'bg-emerald-400/20 dark:bg-emerald-500/20 border border-emerald-300/70 dark:border-emerald-400/35 text-emerald-950 dark:text-emerald-50 shadow-[inset_0_1px_1px_rgba(255,255,255,0.55),0_6px_20px_rgba(16,185,129,0.12)]',
    metaClass: 'text-emerald-700 dark:text-emerald-300',
  },
  {
    id: 'work',
    name: 'Công việc',
    dotClass: 'bg-indigo-400 shadow-[0_0_10px_rgba(129,140,248,0.85)]',
    badgeClass:
      'bg-indigo-400/20 text-indigo-800 border border-indigo-300/60 dark:bg-indigo-500/20 dark:text-indigo-200 dark:border-indigo-400/30',
    blockClass:
      'bg-indigo-400/20 dark:bg-indigo-500/20 border border-indigo-300/70 dark:border-indigo-400/35 text-indigo-950 dark:text-indigo-50 shadow-[inset_0_1px_1px_rgba(255,255,255,0.55),0_6px_20px_rgba(99,102,241,0.14)]',
    metaClass: 'text-indigo-700 dark:text-indigo-300',
  },
  {
    id: 'learning',
    name: 'Học tập',
    dotClass: 'bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.85)]',
    badgeClass:
      'bg-amber-400/20 text-amber-900 border border-amber-300/60 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-400/30',
    blockClass:
      'bg-amber-400/20 dark:bg-amber-500/20 border border-amber-300/70 dark:border-amber-400/35 text-amber-950 dark:text-amber-50 shadow-[inset_0_1px_1px_rgba(255,255,255,0.55),0_6px_20px_rgba(245,158,11,0.12)]',
    metaClass: 'text-amber-800 dark:text-amber-300',
  },
];

const PRIORITY_STYLES = {
  Cao: 'bg-rose-500/15 text-rose-700 border border-rose-300/50 dark:bg-rose-500/20 dark:text-rose-200 dark:border-rose-400/30',
  'Trung bình':
    'bg-amber-500/15 text-amber-800 border border-amber-300/50 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-400/30',
  Thấp: 'bg-slate-500/10 text-slate-700 border border-slate-300/50 dark:bg-white/10 dark:text-slate-300 dark:border-white/15',
};

const TOP3_GLOW = {
  Cao: 'border-rose-300/75 dark:border-rose-400/35 shadow-[inset_0_1px_1px_rgba(255,255,255,0.7),0_8px_28px_rgba(244,63,94,0.10)]',
  'Trung bình':
    'border-indigo-300/75 dark:border-indigo-400/35 shadow-[inset_0_1px_1px_rgba(255,255,255,0.7),0_8px_28px_rgba(99,102,241,0.10)]',
  Thấp: 'border-emerald-300/75 dark:border-emerald-400/35 shadow-[inset_0_1px_1px_rgba(255,255,255,0.7),0_8px_28px_rgba(16,185,129,0.10)]',
};

const INITIAL_GOALS_BY_DATE = {};

const INITIAL_TASKS = [
  {
    id: 't1',
    title: 'Tối ưu hóa hiệu ứng khúc xạ viền Specular trên Safari & Chrome',
    priority: 'Cao',
    projectId: 'work',
    tag: 'UI/UX',
    duration: '45p',
    done: false,
  },
  {
    id: 't2',
    title: 'Viết đặc tả API đồng bộ lịch Google Calendar theo thời gian thực',
    priority: 'Cao',
    projectId: 'work',
    tag: 'Backend',
    duration: '60p',
    done: false,
  },
  {
    id: 't3',
    title: 'Luyện nghe Podcast tiếng Anh chủ đề Spatial Computing',
    priority: 'Trung bình',
    projectId: 'learning',
    tag: 'English',
    duration: '30p',
    done: false,
  },
  {
    id: 't4',
    title: 'Đặt lịch khám sức khỏe định kỳ & bổ sung vitamin D3',
    priority: 'Thấp',
    projectId: 'personal',
    tag: 'Sức khỏe',
    duration: '15p',
    done: false,
  },
  {
    id: 't5',
    title: 'Dọn dẹp hộp thư Gmail và phản hồi ghi chú từ đội thiết kế',
    priority: 'Trung bình',
    projectId: 'work',
    tag: 'Admin',
    duration: '25p',
    done: true,
  },
  {
    id: 't6',
    title: 'Tổng hợp tài liệu hệ thống màu động macOS Sonoma / visionOS',
    priority: 'Thấp',
    projectId: 'learning',
    tag: 'Research',
    duration: '40p',
    done: false,
  },
];

const INITIAL_NOTES = [
  {
    id: 'n1',
    title: 'Ngôn ngữ thiết kế Liquid Glass',
    updatedAt: '10:38 hôm nay',
    pinned: true,
    tags: ['#liquid-glass', '#visionos', '#focusflow'],
    linkedTaskIds: ['t1', 't6'],
    content: `1. Chất liệu Kính Lỏng (Liquid Glass)
• Sử dụng nền bán trong suốt kết hợp backdrop-blur-2xl và backdrop-saturate-150 để ánh sáng aurora phía sau xuyên qua tự nhiên.
• Viền khúc xạ ánh sáng (Specular Rim) 1px màu trắng mờ kết hợp inset highlight 1px ở cạnh trên tạo chiều sâu vật lý.

2. Tương tác lỏng (Fluid Micro-interactions)
• Mọi thẻ đều nâng nhẹ (-translate-y-0.5) và tăng độ sáng bề mặt khi người dùng lướt chuột qua.
• Các khối Time-block mang sắc thái kính màu (Tinted Glass) giúp nhận diện nhanh từng dự án mà không gây nặng nề.`,
  },
  {
    id: 'n2',
    title: 'Tóm tắt Designing Data-Intensive Apps',
    updatedAt: 'Hôm qua',
    tags: ['#hoctap', '#system-design'],
    linkedTaskIds: ['t2'],
    content: `Chương 4: Encoding and Evolution
• Backward compatibility: code mới đọc được dữ liệu do code cũ ghi ra.
• Forward compatibility: code cũ vẫn đọc được dữ liệu do code mới ghi ra (bỏ qua field lạ).
• Protocol Buffers & Avro dùng tag/schema thay vì tên field để tối ưu hiệu năng truyền tải.`,
  },
  {
    id: 'n3',
    title: 'Checklist Sprint tuần 48',
    updatedAt: '30/11/2026',
    tags: ['#congviec', '#sprint'],
    linkedTaskIds: ['t1', 't5'],
    content: `• Hoàn thiện bản mẫu Liquid Glass cho cả Light Mode (Ngọc - Oải hương) và Dark Mode (Xanh đêm - Chàm).
• Kiểm tra tính năng Đưa lên lịch và tìm kiếm nhanh Cmd + K.
• Chuẩn bị buổi demo lúc 15:00 chiều thứ Năm.`,
  },
  {
    id: 'n4',
    title: 'Nhịp sống & Cân bằng năng lượng',
    updatedAt: '28/11/2026',
    tags: ['#canhan', '#wellness'],
    linkedTaskIds: ['t4'],
    content: `• Chạy bộ 5km công viên sáng thứ 7.
• Thực hành quy tắc 20-20-20 để bảo vệ mắt khi làm việc sâu.
• Uống đủ 2L nước mỗi ngày và giữ giấc ngủ trước 23:00.`,
  },
];

const INITIAL_SCHEDULE_BY_DATE = {};

const GLASS_PANEL =
  'liquid-panel border border-white/60 dark:border-white/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.65),0_12px_40px_rgba(15,23,42,0.08)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.14),0_16px_44px_rgba(0,0,0,0.45)]';

const GLASS_CARD =
  'liquid-card border border-white/60 dark:border-white/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.6),0_8px_32px_rgba(0,0,0,0.06)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.12),0_8px_28px_rgba(0,0,0,0.35)] transition-[transform,background-color,border-color,opacity] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-white/85 dark:hover:border-white/25';

export default function App() {
  const [savedAccounts, setSavedAccounts] = usePersistedState(
    'focusflow_saved_accounts',
    DEFAULT_SAVED_ACCOUNTS
  );
  const [persistedUser, setPersistedUser] = usePersistedState('focusflow_session_user', null);
  const [sessionUser, setSessionUser] = useState(() => persistedUser);
  const initialUserId = persistedUser?.id || '';
  const initialIsLocalOnly = Boolean(
    persistedUser && (persistedUser.id === 'guest' || !getAuthToken())
  );
  const initialLocalWs = initialIsLocalOnly
    ? readJsonStorage(getLocalWorkspaceStorageKey(initialUserId), null)
    : null;
  const initialExtras = initialUserId
    ? readJsonStorage(getExtrasStorageKey(initialUserId), null)
    : null;
  const allowDemoStarter = initialUserId === 'guest' || initialUserId === 'acc-nhoi';

  const [darkMode, setDarkMode] = useState(() =>
    typeof initialExtras?.darkMode === 'boolean' ? initialExtras.darkMode : false
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('today');
  const [selectedProject, setSelectedProject] = useState('all');

  // Glass & Background customization states
  const [glassOpacity, setGlassOpacity] = useState(() =>
    typeof initialExtras?.glassOpacity === 'number' ? initialExtras.glassOpacity : 45
  );
  const [glassBlur, setGlassBlur] = useState(() =>
    typeof initialExtras?.glassBlur === 'number' ? initialExtras.glassBlur : 32
  );
  const [bgPresetId, setBgPresetId] = useState(() =>
    typeof initialExtras?.bgPresetId === 'string' ? initialExtras.bgPresetId : 'aqua-lavender'
  );
  const [customBgUrl, setCustomBgUrl] = useState(() =>
    typeof initialExtras?.customBgUrl === 'string' ? initialExtras.customBgUrl : ''
  );
  const [customUrlInput, setCustomUrlInput] = useState('');
  const [appearanceOpen, setAppearanceOpen] = useState(false);

  const [now, setNow] = useState(() => new Date());
  const systemTodayKey = useMemo(() => getTodayKey(now), [now]);
  const [selectedDate, setSelectedDate] = useState(() => getTodayKey());
  const prevSystemTodayRef = useRef(systemTodayKey);
  const selectedDateRef = useRef(selectedDate);
  selectedDateRef.current = selectedDate;

  const [goalsByDate, setGoalsByDate] = useState(() =>
    initialLocalWs?.goalsByDate ?? (initialIsLocalOnly && allowDemoStarter ? INITIAL_GOALS_BY_DATE : {})
  );
  const [tasks, setTasks] = useState(() =>
    initialLocalWs?.tasks ?? (initialIsLocalOnly && allowDemoStarter ? INITIAL_TASKS : [])
  );
  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;
  const [scheduleByDate, setScheduleByDate] = useState(() =>
    initialLocalWs?.scheduleByDate ?? INITIAL_SCHEDULE_BY_DATE
  );
  const [notes, setNotes] = useState(() =>
    initialLocalWs?.notes ?? (initialIsLocalOnly && allowDemoStarter ? INITIAL_NOTES : [])
  );
  const [activeNoteId, setActiveNoteId] = useState(() => {
    const startNotes =
      initialLocalWs?.notes ?? (initialIsLocalOnly && allowDemoStarter ? INITIAL_NOTES : []);
    return startNotes[0]?.id || '';
  });

  const [priorityFilter, setPriorityFilter] = useState('Tất cả');
  const [taskDateScope, setTaskDateScope] = useState('all'); // 'all' | 'selected'
  const [taskViewMode, setTaskViewMode] = usePersistedState('focusflow_task_view', 'list'); // 'list' | 'cards'
  const [dragTaskState, setDragTaskState] = useState(null);
  const [dropTargetDateKey, setDropTargetDateKey] = useState(null);
  const mainScrollRef = useRef(null);
  const dragOverlayRef = useRef(null);
  const dragOverlayPosRef = useRef({ x: 0, y: 0 });
  const taskCardElsRef = useRef(new Map());
  const dateGroupElsRef = useRef(new Map());
  const pendingFlipRectsRef = useRef(null);
  const lastSwapTargetRef = useRef(null);
  const didTaskDragRef = useRef(false);
  const lastSelfTaskReorderAtRef = useRef(0);
  const [scheduleViewMode, setScheduleViewMode] = usePersistedState('focusflow_schedule_view', 'list'); // 'list' | 'calendar'
  const [scheduleOpen, setScheduleOpen] = usePersistedState('focusflow_schedule_open', true);
  const [calendarMonth, setCalendarMonth] = useState(() => selectedDate.slice(0, 7));

  // Resizable top-level Liquid Glass panel widths (persisted)
  const [sidebarWidth, setSidebarWidth] = usePersistedState('focusflow_sidebar_width', 240);
  const [scheduleWidth, setScheduleWidth] = usePersistedState('focusflow_schedule_width', 348);
  const [notesListWidth, setNotesListWidth] = usePersistedState('focusflow_notes_list_width', 280);
  const [isDesktopLg, setIsDesktopLg] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [isTabletMd, setIsTabletMd] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [resizingPanel, setResizingPanel] = useState(null);
  const [tabTransitionDir, setTabTransitionDir] = useState(0);
  const [isNavScrubbing, setIsNavScrubbing] = useState(false);
  const [navMorphTick, setNavMorphTick] = useState(0);
  const mobileNavRef = useRef(null);
  const mobileNavPillTrackRef = useRef(null);
  const mobileNavPillInnerRef = useRef(null);
  const mobileNavIconRefs = useRef([]);
  const didMobileNavScrubRef = useRef(false);

  const triggerNavPillMorph = () => {
    setNavMorphTick((n) => n + 1);
  };

  const handleSwitchTab = (tabId, { skipMorph = false } = {}) => {
    const tabOrder = ['today', 'tasks', 'notes', 'calendar'];
    const prevIdx = tabOrder.indexOf(activeTab);
    const nextIdx = tabOrder.indexOf(tabId);
    if (prevIdx !== -1 && nextIdx !== -1 && prevIdx !== nextIdx) {
      setTabTransitionDir(nextIdx > prevIdx ? 1 : -1);
      if (!skipMorph) triggerNavPillMorph();
    } else {
      setTabTransitionDir(0);
    }
    setActiveTab(tabId);
    if (tabId === 'today') {
      setSelectedDate(systemTodayKey);
    } else if (tabId === 'tasks') {
      setTaskDateScope('all');
    }
  };

  const startMobileNavScrub = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const navEl = mobileNavRef.current;
    if (!navEl) return;
    const rect = navEl.getBoundingClientRect();
    const padX = 6;
    const trackW = Math.max(1, rect.width - padX * 2);
    const slotW = trackW / 4;
    const tabOrder = ['today', 'tasks', 'notes', 'calendar'];

    const calcFloatIndex = (clientX) => {
      const raw = (clientX - (rect.left + padX)) / slotW - 0.5;
      if (raw < 0) return Math.max(-0.14, raw * 0.22);
      if (raw > 3) return 3 + Math.min(0.14, (raw - 3) * 0.22);
      return raw;
    };

    const startX = e.clientX;
    let lastX = startX;
    let latestClientX = startX;
    let latestDx = 0;
    let scrubbing = false;
    let currentLiveTab = activeTab;
    let rafId = null;

    const applyVisualScrub = () => {
      rafId = null;
      if (!scrubbing) return;
      const floatIndex = calcFloatIndex(latestClientX);
      const targetIndex = Math.max(0, Math.min(3, Math.round(floatIndex)));
      const nextTabId = tabOrder[targetIndex];
      if (nextTabId && nextTabId !== currentLiveTab) {
        currentLiveTab = nextTabId;
        handleSwitchTab(nextTabId, { skipMorph: true });
      }

      const trackEl = mobileNavPillTrackRef.current;
      if (trackEl) {
        trackEl.style.transform = `translate3d(${(floatIndex * 100).toFixed(2)}%, 0, 0)`;
      }
      const innerEl = mobileNavPillInnerRef.current;
      if (innerEl) {
        const stretchX = 1.07 + Math.min(0.1, Math.abs(latestDx) * 0.008);
        innerEl.style.transform = `scale3d(${stretchX.toFixed(3)}, 1.13, 1)`;
      }

      mobileNavIconRefs.current.forEach((iconEl, idx) => {
        if (!iconEl) return;
        const prox = Math.max(0, 1 - Math.abs(floatIndex - idx));
        const scale = 1 + prox * 0.2;
        const liftY = -prox * 1.5;
        iconEl.style.transition = 'none';
        iconEl.style.transform = `translate3d(0, ${liftY.toFixed(2)}px, 0) scale(${scale.toFixed(3)})`;
      });
      latestDx = 0;
    };

    const scheduleVisualScrub = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(applyVisualScrub);
    };

    const engageScrub = (clientX) => {
      if (scrubbing) return;
      scrubbing = true;
      didMobileNavScrubRef.current = true;
      latestClientX = clientX;
      setIsNavScrubbing(true);
      scheduleVisualScrub();
    };

    const holdTimer = setTimeout(() => {
      engageScrub(lastX);
    }, 145);

    const onPointerMove = (moveEvt) => {
      const cx = moveEvt.clientX;
      latestDx += cx - lastX;
      lastX = cx;
      latestClientX = cx;
      if (!scrubbing) {
        if (Math.abs(cx - startX) < 6) return;
        clearTimeout(holdTimer);
        engageScrub(cx);
        return;
      }
      if (moveEvt.cancelable) moveEvt.preventDefault();
      scheduleVisualScrub();
    };

    const finishScrub = () => {
      clearTimeout(holdTimer);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', finishScrub);
      window.removeEventListener('pointercancel', finishScrub);
      if (scrubbing) {
        if (mobileNavPillInnerRef.current) {
          mobileNavPillInnerRef.current.style.transform = '';
        }
        mobileNavIconRefs.current.forEach((iconEl) => {
          if (!iconEl) return;
          iconEl.style.transition = '';
          iconEl.style.transform = '';
        });
        setIsNavScrubbing(false);
        triggerNavPillMorph();
        setTimeout(() => {
          didMobileNavScrubRef.current = false;
        }, 40);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', finishScrub);
    window.addEventListener('pointercancel', finishScrub);
  };
  const [quickTaskText, setQuickTaskText] = useState('');
  const [quickTaskPriority, setQuickTaskPriority] = useState('Trung bình');
  const [quickTaskProject, setQuickTaskProject] = useState('work');
  const [editingTask, setEditingTask] = useState(null);
  const [editingGoal, setEditingGoal] = useState(null);
  const [newTagInput, setNewTagInput] = useState('');
  const [noteSearchQuery, setNoteSearchQuery] = useState('');
  const [mobileNoteView, setMobileNoteView] = useState('list'); // 'list' | 'editor'
  const [linkPickerOpen, setLinkPickerOpen] = useState(false);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [scheduleModal, setScheduleModal] = useState(null);
  const [sseConnected, setSseConnected] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const [pomodoroMinutes, setPomodoroMinutes] = usePersistedState('focusflow_pomodoro_minutes', 25);
  const [secondsLeft, setSecondsLeft] = useState(() => pomodoroMinutes * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [pomodoroEditOpen, setPomodoroEditOpen] = useState(false);
  const [pomodoroCustomInput, setPomodoroCustomInput] = useState('');

  // Multi-Widget Hub & Realtime Device Media states
  const [widgetsOpen, setWidgetsOpen] = usePersistedState('focusflow_widgets_open', true);
  const [enabledWidgets, setEnabledWidgets] = usePersistedState('focusflow_enabled_widgets', [
    'media',
    'stats',
    'hydration',
    'scratch',
    'links',
  ]);
  const [widgetPickerOpen, setWidgetPickerOpen] = useState(false);
  const [quickLinks, setQuickLinks] = useState(
    () => initialExtras?.quickLinks ?? DEFAULT_QUICK_LINKS
  );
  const [quickLinkAddOpen, setQuickLinkAddOpen] = useState(false);
  const [quickLinkTitleInput, setQuickLinkTitleInput] = useState('');
  const [quickLinkUrlInput, setQuickLinkUrlInput] = useState('');

  useEffect(() => {
    try {
      const migratedKey = 'focusflow_links_widget_added_v1';
      if (!window.localStorage.getItem(migratedKey)) {
        window.localStorage.setItem(migratedKey, '1');
        setEnabledWidgets((prev) => (prev.includes('links') ? prev : [...prev, 'links']));
      }
    } catch {
      // Ignore storage errors
    }
  }, []);
  const [deviceMedia, setDeviceMedia] = useState({
    supported: true,
    active: false,
    app: '',
    title: '',
    artist: '',
    album: '',
    status: 'Closed',
    playbackRate: 1,
    pos: 0,
    end: 0,
    posMs: 0,
    endMs: 0,
    volume: 50,
    muted: false,
    syncAt: 0,
    artworkDataUrl: '',
  });
  const [mediaClockMs, setMediaClockMs] = useState(() => Date.now());
  const [mediaSeekPos, setMediaSeekPos] = useState(null);
  const mediaSeekingRef = useRef(false);
  const [mediaControlBusy, setMediaControlBusy] = useState(false);
  const [mediaBridgeUrl, setMediaBridgeUrlState] = useState(() => getMediaBridgeUrl());
  const [mediaBridgeInput, setMediaBridgeInput] = useState(
    () => getMediaBridgeUrl() || DEFAULT_MEDIA_BRIDGE_URL
  );
  const [mediaBridgeConnecting, setMediaBridgeConnecting] = useState(false);
  const [mediaBridgeHelpOpen, setMediaBridgeHelpOpen] = useState(false);
  const [mediaBridgeProbeNonce, setMediaBridgeProbeNonce] = useState(0);
  const mediaBridgeUrlRef = useRef(mediaBridgeUrl);
  mediaBridgeUrlRef.current = mediaBridgeUrl;
  const [lyricsOpen, setLyricsOpen] = useState(false);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [lyricsState, setLyricsState] = useState({
    trackKey: '',
    found: false,
    source: '',
    syncedLines: [],
    plainText: '',
  });
  const [mediaFullscreen, setMediaFullscreen] = useState(false);
  const compactLyricsContainerRef = useRef(null);
  const compactActiveLyricRef = useRef(null);
  const fullLyricsContainerRef = useRef(null);
  const fullActiveLyricRef = useRef(null);
  const lyricsAutoPausedUntilRef = useRef(0);
  const lyricsPauseTimerRef = useRef(null);
  const [lyricsAutoFocusPaused, setLyricsAutoFocusPaused] = useState(false);
  const [waterByDate, setWaterByDate] = useState(() => initialExtras?.waterByDate ?? {});
  const [pomodoroSessionsByDate, setPomodoroSessionsByDate] = useState(
    () => initialExtras?.pomodoroSessionsByDate ?? {}
  );
  const [quickScratch, setQuickScratch] = useState(() => initialExtras?.quickScratch ?? '');
  const volumeDebounceRef = useRef(null);
  const mediaVolumeDraggingRef = useRef(false);

  // Auth & Saved Accounts states
  const activeWorkspaceOwnerRef = useRef(initialUserId);
  const remoteLoadedOwnerRef = useRef('');
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register'
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState(() => savedAccounts[0]?.email || '');
  const [authPassword, setAuthPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberAccount, setRememberAccount] = useState(true);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [dbConnected, setDbConnected] = useState(false);
  const [googleConfig, setGoogleConfig] = useState({ enabled: false, clientId: '' });
  const [googleGuideOpen, setGoogleGuideOpen] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileDraft, setProfileDraft] = useState({
    name: '',
    role: '',
    bio: '',
    avatarBg: 'from-[#0A84FF] to-[#0071E3]',
    avatarUrl: '',
    currentPassword: '',
    newPassword: '',
  });
  const [profilePasswordOpen, setProfilePasswordOpen] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState('');

  const noteSyncTimersRef = useRef({});
  const pendingNotePatchesRef = useRef({});
  const noteInFlightRef = useRef({});
  const noteDirtyAtRef = useRef({});
  const lastSelfNoteEventAtRef = useRef(0);
  const noteTextareaRef = useRef(null);
  const noteTitleComposingRef = useRef(false);
  const noteContentComposingRef = useRef(false);
  const lastSyncedNoteEditorKeyRef = useRef('');
  const [noteSaveStatus, setNoteSaveStatus] = useState('saved'); // 'saved' | 'saving' | 'error'
  const [noteTitleDraft, setNoteTitleDraft] = useState(() => notes[0]?.title || '');
  const [noteContentDraft, setNoteContentDraft] = useState(() => notes[0]?.content || '');
  const tempToRealIdRef = useRef({});
  const tempToRealTaskIdRef = useRef({});
  const tempToRealGoalIdRef = useRef({});
  const tempToRealBlockIdRef = useRef({});
  const prefSyncTimerRef = useRef(null);
  const prefDraggingRef = useRef(false);
  const prefDirtyAtRef = useRef(0);
  const lastSelfPrefEventAtRef = useRef(0);
  const skipPrefSyncSigRef = useRef(
    JSON.stringify({ darkMode, glassOpacity, glassBlur, bgPresetId, customBgUrl })
  );
  const latestPrefsRef = useRef({
    darkMode,
    glassOpacity,
    glassBlur,
    bgPresetId,
    customBgUrl,
  });
  latestPrefsRef.current = {
    darkMode,
    glassOpacity,
    glassBlur,
    bgPresetId,
    customBgUrl,
  };
  const sseRefreshTimerRef = useRef(null);
  const isRemoteSyncReady = Boolean(
    dbConnected && sessionUser && sessionUser.id !== 'guest' && getAuthToken()
  );

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  // Đồng hồ realtime theo hệ thống & tự động chuyển ngày mới khi qua 00:00
  useEffect(() => {
    const tick = () => setNow(new Date());
    const interval = setInterval(tick, 1000);
    const onFocus = () => tick();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  useEffect(() => {
    if (systemTodayKey !== prevSystemTodayRef.current) {
      if (selectedDateRef.current === prevSystemTodayRef.current) {
        setSelectedDate(systemTodayKey);
      }
      prevSystemTodayRef.current = systemTodayKey;
    }
  }, [systemTodayKey]);

  useEffect(() => {
    const onResize = () => {
      setIsDesktopLg(window.innerWidth >= 1024);
      setIsTabletMd(window.innerWidth >= 768);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const startResize = (panel, e) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth =
      panel === 'sidebar'
        ? sidebarWidth
        : panel === 'schedule'
          ? scheduleWidth
          : notesListWidth;

    setResizingPanel(panel);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onPointerMove = (moveEvt) => {
      const dx = moveEvt.clientX - startX;
      if (panel === 'sidebar') {
        const maxSide = Math.max(220, Math.min(380, window.innerWidth - scheduleWidth - 360));
        const next = Math.round(Math.max(180, Math.min(maxSide, startWidth + dx)));
        setSidebarWidth(next);
      } else if (panel === 'schedule') {
        const leftWidth = sidebarCollapsed ? 76 : sidebarWidth;
        const maxSched = Math.max(280, Math.min(580, window.innerWidth - leftWidth - 360));
        const next = Math.round(Math.max(260, Math.min(maxSched, startWidth - dx)));
        setScheduleWidth(next);
      } else if (panel === 'notes') {
        const next = Math.round(Math.max(200, Math.min(440, startWidth + dx)));
        setNotesListWidth(next);
      }
    };

    const onPointerUp = () => {
      setResizingPanel(null);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  const resetPanelWidth = (panel) => {
    if (panel === 'sidebar') setSidebarWidth(240);
    else if (panel === 'schedule') setScheduleWidth(348);
    else if (panel === 'notes') setNotesListWidth(280);
    showToast('Đã đặt lại độ rộng mặc định');
  };

  useEffect(() => {
    clearLegacyWorkspaceStorage();
  }, []);

  const resetWorkspaceForAccount = (
    nextUser,
    { isRemote = false, useStarterDemo = false } = {}
  ) => {
    Object.values(noteSyncTimersRef.current).forEach((t) => clearTimeout(t));
    noteSyncTimersRef.current = {};
    pendingNotePatchesRef.current = {};
    noteInFlightRef.current = {};
    noteDirtyAtRef.current = {};
    lastSelfNoteEventAtRef.current = 0;
    tempToRealIdRef.current = {};
    tempToRealTaskIdRef.current = {};
    tempToRealGoalIdRef.current = {};
    tempToRealBlockIdRef.current = {};
    if (prefSyncTimerRef.current) {
      clearTimeout(prefSyncTimerRef.current);
      prefSyncTimerRef.current = null;
    }
    if (sseRefreshTimerRef.current) {
      clearTimeout(sseRefreshTimerRef.current);
      sseRefreshTimerRef.current = null;
    }
    prefDraggingRef.current = false;
    prefDirtyAtRef.current = 0;
    lastSelfPrefEventAtRef.current = 0;
    skipPrefSyncSigRef.current = '';
    noteTitleComposingRef.current = false;
    noteContentComposingRef.current = false;
    lastSyncedNoteEditorKeyRef.current = '';

    clearLegacyWorkspaceStorage();

    const nextId = nextUser?.id || '';
    activeWorkspaceOwnerRef.current = nextId;
    remoteLoadedOwnerRef.current = '';

    const extras = nextId ? readJsonStorage(getExtrasStorageKey(nextId), null) : null;
    const localWs =
      nextId && !isRemote ? readJsonStorage(getLocalWorkspaceStorageKey(nextId), null) : null;
    const starterAllowed = !isRemote && useStarterDemo;

    const nextGoals =
      localWs?.goalsByDate ?? (starterAllowed ? INITIAL_GOALS_BY_DATE : {});
    const nextTasks = localWs?.tasks ?? (starterAllowed ? INITIAL_TASKS : []);
    const nextSchedule =
      localWs?.scheduleByDate ?? INITIAL_SCHEDULE_BY_DATE;
    const nextNotes = localWs?.notes ?? (starterAllowed ? INITIAL_NOTES : []);

    setGoalsByDate(nextGoals);
    setTasks(nextTasks);
    setScheduleByDate(nextSchedule);
    setNotes(nextNotes);
    setActiveNoteId(nextNotes[0]?.id || '');
    setNoteTitleDraft(nextNotes[0]?.title || '');
    setNoteContentDraft(nextNotes[0]?.content || '');
    setNoteSaveStatus('saved');

    setWaterByDate(extras?.waterByDate ?? {});
    setPomodoroSessionsByDate(extras?.pomodoroSessionsByDate ?? {});
    setQuickScratch(extras?.quickScratch ?? '');
    setQuickLinks(extras?.quickLinks ?? DEFAULT_QUICK_LINKS);

    const nextDark = typeof extras?.darkMode === 'boolean' ? extras.darkMode : false;
    const nextOpacity = typeof extras?.glassOpacity === 'number' ? extras.glassOpacity : 45;
    const nextBlur = typeof extras?.glassBlur === 'number' ? extras.glassBlur : 32;
    const nextBgId = typeof extras?.bgPresetId === 'string' ? extras.bgPresetId : 'aqua-lavender';
    const nextCustomBg = typeof extras?.customBgUrl === 'string' ? extras.customBgUrl : '';

    skipPrefSyncSigRef.current = JSON.stringify({
      darkMode: nextDark,
      glassOpacity: nextOpacity,
      glassBlur: nextBlur,
      bgPresetId: nextBgId,
      customBgUrl: nextCustomBg,
    });
    setDarkMode(nextDark);
    setGlassOpacity(nextOpacity);
    setGlassBlur(nextBlur);
    setBgPresetId(nextBgId);
    setCustomBgUrl(nextCustomBg);

    setSelectedProject('all');
    setEditingTask(null);
    setDragTaskState(null);
    setDropTargetDateKey(null);
    setEditingGoal(null);
    setScheduleModal(null);
    setProfileOpen(false);
    setSearchOpen(false);
    setSearchQuery('');
    setLinkPickerOpen(false);
    setLyricsOpen(false);
    setMediaFullscreen(false);
    setLyricsState({ trackKey: '', found: false, source: '', syncedLines: [], plainText: '' });
  };

  useEffect(() => {
    const uid = sessionUser?.id;
    if (!uid || activeWorkspaceOwnerRef.current !== uid) return;
    const payload = {
      waterByDate,
      pomodoroSessionsByDate,
      quickScratch,
      quickLinks,
      darkMode,
      glassOpacity,
      glassBlur,
      bgPresetId,
      customBgUrl,
    };
    const ok = writeJsonStorage(getExtrasStorageKey(uid), payload);
    if (!ok && customBgUrl) {
      writeJsonStorage(getExtrasStorageKey(uid), { ...payload, customBgUrl: '' });
    }
  }, [
    sessionUser?.id,
    waterByDate,
    pomodoroSessionsByDate,
    quickScratch,
    quickLinks,
    darkMode,
    glassOpacity,
    glassBlur,
    bgPresetId,
    customBgUrl,
  ]);

  useEffect(() => {
    const uid = sessionUser?.id;
    if (!uid || activeWorkspaceOwnerRef.current !== uid) return;
    if (isRemoteSyncReady && remoteLoadedOwnerRef.current !== uid) return;
    writeJsonStorage(getLocalWorkspaceStorageKey(uid), {
      goalsByDate,
      tasks,
      scheduleByDate,
      notes,
    });
  }, [sessionUser?.id, isRemoteSyncReady, goalsByDate, tasks, scheduleByDate, notes]);

  useEffect(() => {
    setCalendarMonth(selectedDate.slice(0, 7));
  }, [selectedDate]);

  const applyWorkspacePayload = (
    data,
    fallbackDate = selectedDateRef.current,
    { replaceAll = false, expectedUserId = null } = {}
  ) => {
    if (expectedUserId && activeWorkspaceOwnerRef.current !== expectedUserId) return;
    if (
      activeWorkspaceOwnerRef.current &&
      (Array.isArray(data?.tasks) || Array.isArray(data?.notes) || Array.isArray(data?.goals))
    ) {
      remoteLoadedOwnerRef.current = activeWorkspaceOwnerRef.current;
    }
    const targetDate = data?.date || fallbackDate || getTodayKey();
    if (Array.isArray(data?.goals)) {
      if (replaceAll) {
        setGoalsByDate({ [targetDate]: data.goals });
      } else {
        setGoalsByDate((prev) => ({ ...prev, [targetDate]: data.goals }));
      }
    }
    if (Array.isArray(data?.tasks)) setTasks(data.tasks);
    if (Array.isArray(data?.allScheduleBlocks)) {
      const grouped = {};
      data.allScheduleBlocks.forEach((b) => {
        if (!grouped[b.date]) grouped[b.date] = [];
        grouped[b.date].push(b);
      });
      const resolvedDayBlocks = Array.isArray(data?.scheduleBlocks)
        ? data.scheduleBlocks
        : grouped[targetDate] || [];
      if (replaceAll) {
        setScheduleByDate({ ...grouped, [targetDate]: resolvedDayBlocks });
      } else {
        setScheduleByDate((prev) => ({
          ...prev,
          ...grouped,
          [targetDate]: resolvedDayBlocks,
        }));
      }
    } else if (Array.isArray(data?.scheduleBlocks)) {
      if (replaceAll) {
        setScheduleByDate({ [targetDate]: data.scheduleBlocks });
      } else {
        setScheduleByDate((prev) => ({ ...prev, [targetDate]: data.scheduleBlocks }));
      }
    }
    if (Array.isArray(data?.notes)) {
      if (replaceAll) {
        const freshNotes = data.notes.map((sn) => ({ ...sn, clientKey: sn.id }));
        setNotes(freshNotes);
        setActiveNoteId(freshNotes[0]?.id || '');
        setNoteTitleDraft(freshNotes[0]?.title || '');
        setNoteContentDraft(freshNotes[0]?.content || '');
      } else {
        setNotes((prev) => {
          const nowTs = Date.now();
          const prevById = new Map();
          prev.forEach((pn) => {
            prevById.set(pn.id, pn);
            const mapped = tempToRealIdRef.current[pn.id];
            if (mapped) {
              prevById.set(mapped, pn);
            }
          });

          const mergedRemote = data.notes.map((sn) => {
            const pn = prevById.get(sn.id);
            const pid = pn?.id || sn.id;
            const isDirty = Boolean(
              pendingNotePatchesRef.current[sn.id] ||
              pendingNotePatchesRef.current[pid] ||
              noteSyncTimersRef.current[sn.id] ||
              noteSyncTimersRef.current[pid] ||
              (noteInFlightRef.current[sn.id] || 0) > 0 ||
              (noteInFlightRef.current[pid] || 0) > 0 ||
              nowTs - Math.max(noteDirtyAtRef.current[sn.id] || 0, noteDirtyAtRef.current[pid] || 0) < 4000
            );
            if (pn && isDirty) {
              return {
                ...sn,
                title: pn.title,
                content: pn.content,
                pinned: pn.pinned,
                tags: pn.tags,
                linkedTaskIds: pn.linkedTaskIds,
                updatedAt: pn.updatedAt || sn.updatedAt,
                clientKey: pn.clientKey || pn.id,
              };
            }
            return {
              ...sn,
              clientKey: pn?.clientKey || sn.id,
            };
          });

          const unsyncedLocal = prev.filter(
            (pn) =>
              pn.id.startsWith('n-') &&
              !tempToRealIdRef.current[pn.id] &&
              !mergedRemote.some((mn) => mn.id === pn.id)
          );
          const finalNotes = [...unsyncedLocal, ...mergedRemote];
          setActiveNoteId((cur) => {
            const resolvedCur = tempToRealIdRef.current[cur] || cur;
            if (
              finalNotes.some(
                (n) => n.id === cur || n.id === resolvedCur || (n.clientKey && n.clientKey === cur)
              )
            ) {
              return finalNotes.some((n) => n.id === resolvedCur) ? resolvedCur : cur;
            }
            return finalNotes[0]?.id || '';
          });
          return finalNotes;
        });
      }
    }
    const prefProtected =
      !replaceAll &&
      (prefDraggingRef.current || Date.now() - prefDirtyAtRef.current < 4500);
    if (data?.preferences && !prefProtected) {
      const p = data.preferences;
      const nextDark =
        typeof p.darkMode === 'boolean' ? p.darkMode : latestPrefsRef.current.darkMode;
      const nextOpacity =
        typeof p.glassOpacity === 'number' ? p.glassOpacity : latestPrefsRef.current.glassOpacity;
      const nextBlur =
        typeof p.glassBlur === 'number' ? p.glassBlur : latestPrefsRef.current.glassBlur;
      const nextBgId =
        typeof p.bgPresetId === 'string' ? p.bgPresetId : latestPrefsRef.current.bgPresetId;
      const nextCustomBg =
        typeof p.customBgUrl === 'string' ? p.customBgUrl : latestPrefsRef.current.customBgUrl;

      skipPrefSyncSigRef.current = JSON.stringify({
        darkMode: nextDark,
        glassOpacity: nextOpacity,
        glassBlur: nextBlur,
        bgPresetId: nextBgId,
        customBgUrl: nextCustomBg,
      });
      setDarkMode(nextDark);
      setGlassOpacity(nextOpacity);
      setGlassBlur(nextBlur);
      setBgPresetId(nextBgId);
      setCustomBgUrl(nextCustomBg);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [health, gCfg] = await Promise.all([
          api.health(),
          api.googleConfig().catch(() => ({ enabled: false, clientId: '' })),
        ]);
        if (cancelled) return;
        const connected = Boolean(health?.dbConnected);
        setDbConnected(connected);
        if (gCfg && typeof gCfg.enabled === 'boolean') {
          setGoogleConfig({ enabled: gCfg.enabled, clientId: gCfg.clientId || '' });
        }
        const token = getAuthToken();
        if (connected && token) {
          try {
            const [meRes, wsRes] = await Promise.all([
              api.me(),
              api.workspace(selectedDateRef.current),
            ]);
            if (cancelled) return;
            if (meRes?.user) {
              if (activeWorkspaceOwnerRef.current !== meRes.user.id) {
                resetWorkspaceForAccount(meRes.user, { isRemote: true });
              }
              activeWorkspaceOwnerRef.current = meRes.user.id;
              setSessionUser({ ...meRes.user, remembered: Boolean(persistedUser) });
              if (wsRes) {
                applyWorkspacePayload(wsRes, selectedDateRef.current, {
                  replaceAll: true,
                  expectedUserId: meRes.user.id,
                });
              }
            }
          } catch (authErr) {
            if (cancelled) return;
            if (authErr?.status === 401) {
              setAuthToken('', false);
              setPersistedUser(null);
              setSessionUser(null);
              resetWorkspaceForAccount(null, { isRemote: false });
            }
          }
        } else if (connected && !token && persistedUser && persistedUser.id !== 'guest') {
          setPersistedUser(null);
          setSessionUser(null);
          resetWorkspaceForAccount(null, { isRemote: false });
        } else if (!connected && persistedUser && persistedUser.id !== 'guest') {
          const cachedWs = readJsonStorage(getLocalWorkspaceStorageKey(persistedUser.id), null);
          if (cachedWs) {
            resetWorkspaceForAccount(persistedUser, { isRemote: false });
            showToast('Chưa kết nối MongoDB Atlas — đang dùng bản lưu cục bộ gần nhất.');
          } else {
            showToast('Chưa kết nối được MongoDB Atlas (kiểm tra IP whitelist / mạng) để tải dữ liệu cloud.');
          }
        }
      } catch {
        if (!cancelled) {
          setDbConnected(false);
          if (persistedUser && persistedUser.id !== 'guest') {
            const cachedWs = readJsonStorage(getLocalWorkspaceStorageKey(persistedUser.id), null);
            if (cachedWs) {
              resetWorkspaceForAccount(persistedUser, { isRemote: false });
              showToast('Máy chủ tạm ngắt kết nối — đang dùng bản lưu cục bộ gần nhất.');
            }
          }
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Tải lại mục tiêu & lịch trình khi người dùng đổi ngày
  useEffect(() => {
    if (!isRemoteSyncReady) return;
    let cancelled = false;
    api
      .workspace(selectedDate)
      .then((ws) => {
        if (!cancelled && ws) applyWorkspacePayload(ws, selectedDate);
      })
      .catch(() => { });
    return () => {
      cancelled = true;
    };
  }, [selectedDate, isRemoteSyncReady]);

  // Đồng bộ Realtime SSE với Backend & cập nhật khi quay lại tab
  useEffect(() => {
    if (!isRemoteSyncReady) {
      setSseConnected(false);
      return undefined;
    }
    const token = getAuthToken();
    if (!token || typeof EventSource === 'undefined') return undefined;

    const es = new EventSource(buildApiUrl(`/stream?token=${encodeURIComponent(token)}`));
    const triggerRefresh = () => {
      if (sseRefreshTimerRef.current) clearTimeout(sseRefreshTimerRef.current);
      sseRefreshTimerRef.current = setTimeout(() => {
        const activeDate = selectedDateRef.current;
        api
          .workspace(activeDate)
          .then((ws) => {
            if (ws) applyWorkspacePayload(ws, activeDate);
          })
          .catch(() => { });
      }, 150);
    };

    es.addEventListener('connected', () => setSseConnected(true));
    es.addEventListener('sync', (evt) => {
      try {
        const payload = JSON.parse(evt.data || '{}');
        if (
          payload.resource === 'notes' &&
          Date.now() - lastSelfNoteEventAtRef.current < 3000
        ) {
          return;
        }
        if (
          payload.resource === 'tasks' &&
          Date.now() - lastSelfTaskReorderAtRef.current < 2200
        ) {
          return;
        }
        if (
          payload.resource === 'preferences' &&
          (prefDraggingRef.current ||
            Date.now() - lastSelfPrefEventAtRef.current < 3500 ||
            Date.now() - prefDirtyAtRef.current < 4500)
        ) {
          return;
        }
        if (
          payload.date &&
          payload.date !== selectedDateRef.current &&
          payload.resource !== 'tasks' &&
          payload.resource !== 'notes'
        ) {
          return;
        }
      } catch {
        // Ignore parse issues and still refresh
      }
      triggerRefresh();
    });
    es.onerror = () => setSseConnected(false);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        triggerRefresh();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      setSseConnected(false);
      if (sseRefreshTimerRef.current) clearTimeout(sseRefreshTimerRef.current);
      document.removeEventListener('visibilitychange', onVisibility);
      es.close();
    };
  }, [isRemoteSyncReady]);

  const commitPreferencesToServer = (overridePatch = null, { notifyOnError = false } = {}) => {
    const payload = overridePatch
      ? { ...latestPrefsRef.current, ...overridePatch }
      : { ...latestPrefsRef.current };
    latestPrefsRef.current = payload;
    prefDirtyAtRef.current = Date.now();
    if (!isRemoteSyncReady) return;
    if (prefSyncTimerRef.current) {
      clearTimeout(prefSyncTimerRef.current);
      prefSyncTimerRef.current = null;
    }
    skipPrefSyncSigRef.current = JSON.stringify(payload);
    lastSelfPrefEventAtRef.current = Date.now();
    api
      .updatePreferences(payload)
      .then(() => {
        lastSelfPrefEventAtRef.current = Date.now();
      })
      .catch(() => {
        if (notifyOnError) {
          showToast('Chưa thể đồng bộ hình nền lên máy chủ.');
        }
      });
  };

  const beginPrefDrag = () => {
    prefDraggingRef.current = true;
    prefDirtyAtRef.current = Date.now();
    if (prefSyncTimerRef.current) {
      clearTimeout(prefSyncTimerRef.current);
      prefSyncTimerRef.current = null;
    }
    const endDrag = () => {
      if (!prefDraggingRef.current) return;
      prefDraggingRef.current = false;
      prefDirtyAtRef.current = Date.now();
      commitPreferencesToServer();
    };
    window.addEventListener('pointerup', endDrag, { once: true });
    window.addEventListener('pointercancel', endDrag, { once: true });
    window.addEventListener('touchend', endDrag, { once: true });
  };

  useEffect(() => {
    const currentSig = JSON.stringify(latestPrefsRef.current);
    if (skipPrefSyncSigRef.current === currentSig) {
      return undefined;
    }
    skipPrefSyncSigRef.current = '';
    prefDirtyAtRef.current = Date.now();
    if (!isRemoteSyncReady || prefDraggingRef.current) return undefined;
    if (prefSyncTimerRef.current) clearTimeout(prefSyncTimerRef.current);
    prefSyncTimerRef.current = setTimeout(() => {
      prefSyncTimerRef.current = null;
      commitPreferencesToServer();
    }, 320);
    return () => {
      if (prefSyncTimerRef.current) clearTimeout(prefSyncTimerRef.current);
    };
  }, [darkMode, glassOpacity, glassBlur, bgPresetId, customBgUrl, isRemoteSyncReady]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setScheduleModal(null);
        setAppearanceOpen(false);
        setProfileOpen(false);
        setMobileMenuOpen(false);
        setEditingTask(null);
        setEditingGoal(null);
        setMediaFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          setPomodoroSessionsByDate((map) => ({
            ...map,
            [systemTodayKey]: (map[systemTodayKey] || 0) + 1,
          }));
          showToast(`Hoàn thành phiên tập trung ${pomodoroMinutes} phút!`);
          return pomodoroMinutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning, pomodoroMinutes, systemTodayKey]);

  const applyDeviceMediaSnap = (snap, { preserveArtworkOnEmpty = false } = {}) => {
    if (!snap) return;
    const receivedAt = Date.now();
    const basePosMs =
      typeof snap.posMs === 'number' ? snap.posMs : (Number(snap.pos) || 0) * 1000;
    const totalEndMs =
      typeof snap.endMs === 'number' ? snap.endMs : (Number(snap.end) || 0) * 1000;
    setDeviceMedia((prev) => ({
      ...prev,
      ...snap,
      posMs: mediaSeekingRef.current ? prev.posMs : basePosMs,
      endMs: totalEndMs,
      playbackRate: Number(snap.playbackRate) > 0 ? Number(snap.playbackRate) : 1,
      volume:
        mediaVolumeDraggingRef.current
          ? prev.volume
          : typeof snap.volume === 'number'
            ? snap.volume
            : prev.volume,
      muted: typeof snap.muted === 'boolean' ? snap.muted : prev.muted,
      syncAt: mediaSeekingRef.current ? prev.syncAt : receivedAt,
      artworkDataUrl:
        snap.artworkDataUrl || (preserveArtworkOnEmpty ? prev.artworkDataUrl : '') || '',
    }));
    setMediaClockMs(receivedAt);
  };

  const handleConnectMediaBridge = async (rawUrl = mediaBridgeInput) => {
    if (mediaBridgeConnecting) return;
    const targetUrl = normalizeBaseUrl(rawUrl || DEFAULT_MEDIA_BRIDGE_URL);
    setMediaBridgeConnecting(true);
    try {
      const found = await probeMediaBridge(targetUrl);
      if (found) {
        setMediaBridgeUrl(found.url);
        mediaBridgeUrlRef.current = found.url;
        setMediaBridgeUrlState(found.url);
        setMediaBridgeInput(found.url);
        applyDeviceMediaSnap(found.snap);
        setMediaBridgeHelpOpen(false);
        setMediaBridgeProbeNonce((n) => n + 1);
        showToast('Đã kết nối Local Media Bridge');
        return;
      }
      if (targetUrl) {
        setMediaBridgeUrl(targetUrl);
        setMediaBridgeInput(targetUrl);
      }
      showToast('Chưa thấy Media Bridge. Hãy chạy: npm run media-bridge');
    } finally {
      setMediaBridgeConnecting(false);
    }
  };

  // Realtime Media thiết bị (Spotify / Trình duyệt / Windows SMTC hoặc Local Media Bridge)
  useEffect(() => {
    const mediaActiveInUi =
      Boolean(sessionUser) && widgetsOpen && enabledWidgets.includes('media');
    if (!mediaActiveInUi) return undefined;

    let cancelled = false;
    let poll = null;
    let tick = null;
    let consecutiveErrors = 0;
    const remoteMode = isUsingRemoteApi();

    const stopPolling = () => {
      if (poll) {
        clearInterval(poll);
        poll = null;
      }
      if (tick) {
        clearInterval(tick);
        tick = null;
      }
    };

    const startPolling = () => {
      if (!poll) {
        poll = setInterval(fetchMedia, 1500);
      }
      if (!tick) {
        tick = setInterval(() => {
          setMediaClockMs(Date.now());
        }, 250);
      }
    };

    const fetchMedia = async () => {
      try {
        const activeBridge = remoteMode ? mediaBridgeUrlRef.current : '';
        const snap = await api.mediaNow(activeBridge);
        if (cancelled) return;
        consecutiveErrors = 0;
        if (snap) {
          applyDeviceMediaSnap(snap);
          if (remoteMode && !activeBridge && snap.supported === false) {
            stopPolling();
          }
        }
      } catch {
        if (cancelled) return;
        consecutiveErrors += 1;
        if (remoteMode && mediaBridgeUrlRef.current && consecutiveErrors >= 2) {
          mediaBridgeUrlRef.current = '';
          setMediaBridgeUrlState('');
          setDeviceMedia((prev) => ({
            ...prev,
            supported: false,
            active: false,
          }));
          stopPolling();
        }
      }
    };

    (async () => {
      if (remoteMode && !mediaBridgeUrlRef.current) {
        const found = await probeMediaBridge(mediaBridgeInput);
        if (cancelled) return;
        if (found) {
          setMediaBridgeUrl(found.url);
          mediaBridgeUrlRef.current = found.url;
          setMediaBridgeUrlState(found.url);
          setMediaBridgeInput(found.url);
          applyDeviceMediaSnap(found.snap);
          startPolling();
          return;
        }
        try {
          const snap = await api.mediaNow('');
          if (cancelled) return;
          if (snap) applyDeviceMediaSnap(snap);
          if (snap?.supported) {
            startPolling();
          }
        } catch {
          if (!cancelled) {
            setDeviceMedia((prev) => ({ ...prev, supported: false, active: false }));
          }
        }
        return;
      }

      await fetchMedia();
      if (!cancelled && (!remoteMode || mediaBridgeUrlRef.current)) {
        startPolling();
      }
    })();

    return () => {
      cancelled = true;
      stopPolling();
    };
  }, [sessionUser, widgetsOpen, enabledWidgets, mediaBridgeProbeNonce]);

  const { mediaDisplayPosSec, mediaDisplayPosFloatSec, mediaDisplayEndSec, mediaDisplayPercent } =
    useMemo(() => {
      const endMs = deviceMedia.endMs || (deviceMedia.end || 0) * 1000;
      const basePosMs = deviceMedia.posMs || (deviceMedia.pos || 0) * 1000;
      const elapsedMs =
        deviceMedia.active && deviceMedia.status === 'Playing' && deviceMedia.syncAt
          ? Math.max(0, mediaClockMs - deviceMedia.syncAt) * (deviceMedia.playbackRate || 1)
          : 0;
      const rawCurrentMs = Math.max(0, basePosMs + elapsedMs);
      const clampedMs =
        mediaSeekPos !== null
          ? Math.max(0, Math.min(endMs || Infinity, mediaSeekPos * 1000))
          : endMs > 0
            ? Math.min(endMs, rawCurrentMs)
            : rawCurrentMs;
      const posFloatSec = clampedMs / 1000;
      const posSec = Math.floor(posFloatSec);
      const endSec = Math.floor(endMs / 1000);
      const pct = endMs > 0 ? Math.min(100, Math.max(0, (clampedMs / endMs) * 100)) : 0;
      return {
        mediaDisplayPosSec: posSec,
        mediaDisplayPosFloatSec: posFloatSec,
        mediaDisplayEndSec: endSec,
        mediaDisplayPercent: pct,
      };
    }, [deviceMedia, mediaClockMs, mediaSeekPos]);

  useEffect(() => {
    const needSmoothWords =
      (lyricsOpen || mediaFullscreen) &&
      deviceMedia.active &&
      deviceMedia.status === 'Playing' &&
      lyricsState.syncedLines.length > 0;
    if (!needSmoothWords) return undefined;

    let rafId = 0;
    let lastTick = 0;
    const loop = (ts) => {
      if (ts - lastTick >= 28) {
        lastTick = ts;
        setMediaClockMs(Date.now());
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [
    lyricsOpen,
    mediaFullscreen,
    deviceMedia.active,
    deviceMedia.status,
    lyricsState.syncedLines.length,
  ]);

  const handleMediaSeekCommit = async (targetSec) => {
    const cleanSec = Math.max(
      0,
      Math.min(mediaDisplayEndSec || Number.MAX_SAFE_INTEGER, Math.round(Number(targetSec) || 0))
    );
    const nowAt = Date.now();
    setMediaSeekPos(null);
    setDeviceMedia((prev) => ({
      ...prev,
      pos: cleanSec,
      posMs: cleanSec * 1000,
      syncAt: nowAt,
    }));
    setMediaClockMs(nowAt);
    try {
      const activeBridge = isUsingRemoteApi() ? mediaBridgeUrlRef.current : '';
      const snap = await api.mediaSeek(cleanSec, activeBridge);
      if (snap) {
        applyDeviceMediaSnap(snap, { preserveArtworkOnEmpty: true });
      }
    } catch {
      // Keep optimistic position
    } finally {
      mediaSeekingRef.current = false;
    }
  };

  const toggleWidget = (widgetId) => {
    setEnabledWidgets((prev) =>
      prev.includes(widgetId) ? prev.filter((id) => id !== widgetId) : [...prev, widgetId]
    );
  };

  const handleAddQuickLink = (e) => {
    e.preventDefault();
    const safeUrl = normalizeQuickLinkUrl(quickLinkUrlInput);
    if (!safeUrl) {
      showToast('URL không hợp lệ (ví dụ: notion.so hoặc https://...)');
      return;
    }
    const host = getQuickLinkHostname(safeUrl);
    const cleanTitle =
      quickLinkTitleInput.trim() || host.split('.')[0] || 'Trang web';
    const nextItem = {
      id: `ql-${Date.now()}`,
      title: cleanTitle,
      url: safeUrl,
    };
    setQuickLinks((prev) => [nextItem, ...prev]);
    setQuickLinkTitleInput('');
    setQuickLinkUrlInput('');
    setQuickLinkAddOpen(false);
    showToast(`Đã lưu: ${cleanTitle}`);
  };

  const handleRemoveQuickLink = (id) => {
    setQuickLinks((prev) => prev.filter((item) => item.id !== id));
    showToast('Đã xóa trang web đã lưu');
  };

  const handleDeviceMediaControl = async (action) => {
    if (mediaControlBusy) return;
    setMediaControlBusy(true);
    try {
      const activeBridge = isUsingRemoteApi() ? mediaBridgeUrlRef.current : '';
      const snap = await api.mediaControl(action, activeBridge);
      if (snap) {
        applyDeviceMediaSnap(snap);
      }
    } catch {
      showToast('Không thể điều khiển media thiết bị');
    } finally {
      setMediaControlBusy(false);
    }
  };

  // Tải lời bài hát tự động khi mở nút Lời bài hát, Toàn màn hình hoặc chuyển bài
  useEffect(() => {
    if ((!lyricsOpen && !mediaFullscreen) || !deviceMedia.active || !deviceMedia.title) return;
    const key = `${deviceMedia.title}|${deviceMedia.artist}`;
    if (lyricsState.trackKey === key) return;

    let cancelled = false;
    setLyricsLoading(true);
    api
      .mediaLyrics({ title: deviceMedia.title, artist: deviceMedia.artist })
      .then((res) => {
        if (cancelled) return;
        const syncedLines = parseLrcLyrics(res?.syncedLyrics || '');
        setLyricsState({
          trackKey: key,
          found: Boolean(res?.found),
          source: res?.source || '',
          syncedLines,
          plainText: res?.plainLyrics || '',
        });
      })
      .catch(() => {
        if (!cancelled) {
          setLyricsState({
            trackKey: key,
            found: false,
            source: '',
            syncedLines: [],
            plainText: '',
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLyricsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [
    lyricsOpen,
    mediaFullscreen,
    deviceMedia.active,
    deviceMedia.title,
    deviceMedia.artist,
    lyricsState.trackKey,
  ]);

  const activeLyricIdx = useMemo(() => {
    if (!lyricsState.syncedLines || lyricsState.syncedLines.length === 0) return -1;
    let idx = -1;
    for (let i = 0; i < lyricsState.syncedLines.length; i++) {
      if (lyricsState.syncedLines[i].timeSec <= mediaDisplayPosFloatSec + 0.18) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  }, [lyricsState.syncedLines, mediaDisplayPosFloatSec]);

  const centerLyricLine = (container, lineEl, instant = false) => {
    if (!container || !lineEl) return;
    const targetTop = lineEl.offsetTop - container.clientHeight / 2 + lineEl.clientHeight / 2;
    container.scrollTo({
      top: Math.max(0, targetTop),
      behavior: instant ? 'instant' : 'smooth',
    });
  };

  const pauseLyricsAutoFocus = () => {
    lyricsAutoPausedUntilRef.current = Date.now() + 4000;
    setLyricsAutoFocusPaused(true);
    if (lyricsPauseTimerRef.current) clearTimeout(lyricsPauseTimerRef.current);
    lyricsPauseTimerRef.current = setTimeout(() => {
      if (Date.now() >= lyricsAutoPausedUntilRef.current - 50) {
        setLyricsAutoFocusPaused(false);
        if (lyricsOpen) {
          centerLyricLine(compactLyricsContainerRef.current, compactActiveLyricRef.current);
        }
        if (mediaFullscreen) {
          centerLyricLine(fullLyricsContainerRef.current, fullActiveLyricRef.current);
        }
      }
    }, 4050);
  };

  const resumeLyricsAutoFocus = () => {
    lyricsAutoPausedUntilRef.current = 0;
    setLyricsAutoFocusPaused(false);
    if (lyricsPauseTimerRef.current) clearTimeout(lyricsPauseTimerRef.current);
    requestAnimationFrame(() => {
      if (lyricsOpen) {
        centerLyricLine(compactLyricsContainerRef.current, compactActiveLyricRef.current);
      }
      if (mediaFullscreen) {
        centerLyricLine(fullLyricsContainerRef.current, fullActiveLyricRef.current);
      }
    });
  };

  useEffect(() => {
    if (activeLyricIdx < 0) return;
    if (Date.now() < lyricsAutoPausedUntilRef.current) return;
    const raf = requestAnimationFrame(() => {
      if (lyricsOpen) {
        centerLyricLine(compactLyricsContainerRef.current, compactActiveLyricRef.current);
      }
      if (mediaFullscreen) {
        centerLyricLine(fullLyricsContainerRef.current, fullActiveLyricRef.current);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [activeLyricIdx, lyricsState.trackKey, lyricsOpen, mediaFullscreen]);

  useEffect(() => {
    if (!lyricsOpen && !mediaFullscreen) return undefined;
    lyricsAutoPausedUntilRef.current = 0;
    setLyricsAutoFocusPaused(false);
    const t = setTimeout(() => {
      if (lyricsOpen) {
        centerLyricLine(compactLyricsContainerRef.current, compactActiveLyricRef.current, true);
      }
      if (mediaFullscreen) {
        centerLyricLine(fullLyricsContainerRef.current, fullActiveLyricRef.current, true);
      }
    }, 80);
    return () => clearTimeout(t);
  }, [lyricsOpen, mediaFullscreen, lyricsState.syncedLines.length]);

  useEffect(() => {
    return () => {
      if (lyricsPauseTimerRef.current) clearTimeout(lyricsPauseTimerRef.current);
    };
  }, []);

  const renderLyricsStage = ({ compact = false, containerRef, activeLineRef }) => {
    if (lyricsLoading) {
      return (
        <div
          className={`flex items-center justify-center text-slate-500 dark:text-slate-400 ${compact ? 'py-6 text-[11px]' : 'flex-1 py-10 text-xs'
            }`}
        >
          Đang tìm lời bài hát...
        </div>
      );
    }

    if (lyricsState.syncedLines.length > 0) {
      return (
        <div
          ref={containerRef}
          onWheel={pauseLyricsAutoFocus}
          onTouchStart={pauseLyricsAutoFocus}
          className={`relative overflow-y-auto liquid-scroll apple-lyric-stage flex flex-col ${compact
            ? 'max-h-44 gap-1 px-1 py-12'
            : 'flex-1 min-h-0 gap-2 px-1.5 py-24 sm:py-28'
            }`}
        >
          {lyricsState.syncedLines.map((line, i) => {
            const isCur = i === activeLyricIdx;
            const dist = activeLyricIdx >= 0 ? Math.abs(i - activeLyricIdx) : -1;

            let toneClass = 'opacity-75 blur-0 scale-100 text-slate-700 dark:text-slate-200';
            if (dist === 0) {
              toneClass = compact
                ? 'opacity-100 blur-none scale-[1.015] translate-x-0.5 backdrop-blur-xl bg-white/25 dark:bg-white/[0.08] border border-white/45 dark:border-white/15 text-slate-950 dark:text-white text-[12.5px] font-extrabold shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_6px_18px_rgba(15,23,42,0.06)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.12),0_8px_22px_rgba(0,0,0,0.28)]'
                : 'opacity-100 blur-none scale-[1.02] translate-x-1 backdrop-blur-xl bg-white/20 dark:bg-white/[0.08] border border-white/45 dark:border-white/15 text-slate-950 dark:text-white text-base sm:text-[19px] font-extrabold tracking-tight shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_10px_28px_rgba(15,23,42,0.06)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.12),0_10px_28px_rgba(0,0,0,0.32)]';
            } else if (dist === 1) {
              toneClass = compact
                ? 'opacity-70 blur-[0.2px] scale-[0.985] border border-transparent text-slate-700 dark:text-slate-200 text-[11px] font-semibold'
                : 'opacity-70 blur-[0.2px] scale-[0.985] border border-transparent text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold';
            } else if (dist === 2) {
              toneClass = compact
                ? 'opacity-45 blur-[0.65px] scale-[0.97] border border-transparent text-slate-600 dark:text-slate-300 text-[10.5px] font-medium'
                : 'opacity-45 blur-[0.65px] scale-[0.97] border border-transparent text-slate-600 dark:text-slate-300 text-xs sm:text-sm font-medium';
            } else if (dist >= 3) {
              toneClass = compact
                ? 'opacity-30 blur-[1.1px] scale-[0.955] border border-transparent text-slate-500 dark:text-slate-400 text-[10.5px] font-medium'
                : 'opacity-30 blur-[1.1px] scale-[0.955] border border-transparent text-slate-500 dark:text-slate-400 text-xs sm:text-sm font-medium';
            }

            const nextLine = lyricsState.syncedLines[i + 1];
            const rawSpan = nextLine
              ? nextLine.timeSec - line.timeSec
              : Math.max(2.6, (line.words?.length || 5) * 0.42);
            const singSpan = Math.max(0.85, Math.min(9.5, rawSpan * 0.88));
            const lineProgress = Math.max(
              0,
              Math.min(1, (mediaDisplayPosFloatSec - line.timeSec) / singSpan)
            );

            return (
              <button
                type="button"
                key={`${line.timeSec}-${i}`}
                ref={isCur ? activeLineRef : undefined}
                onClick={() => {
                  lyricsAutoPausedUntilRef.current = 0;
                  setLyricsAutoFocusPaused(false);
                  handleMediaSeekCommit(line.timeSec);
                }}
                title="Bấm để tua đến câu hát này"
                data-active={isCur ? 'true' : 'false'}
                className={`apple-lyric-line w-full text-left flex items-center cursor-pointer leading-snug ${compact ? 'px-2.5 py-1.5 rounded-xl' : 'px-3.5 py-2.5 rounded-2xl'
                  } ${isCur
                    ? ''
                    : 'hover:opacity-95 hover:blur-none hover:translate-x-0.5 hover:bg-white/20 dark:hover:bg-white/[0.06] hover:backdrop-blur-md'
                  } ${toneClass}`}
              >
                {isCur && line.words && line.words.length > 0 ? (
                  <span className="min-w-0 flex-1 break-words">
                    {line.words.map((word, wIdx) => {
                      let wRatio = 0;
                      if (line.hasWordTimestamps) {
                        const wStart = word.startSec ?? line.timeSec;
                        const nextWord = line.words[wIdx + 1];
                        const wEnd =
                          nextWord?.startSec ??
                          Math.max(wStart + 0.35, line.timeSec + singSpan);
                        wRatio = Math.max(
                          0,
                          Math.min(1, (mediaDisplayPosFloatSec - wStart) / Math.max(0.18, wEnd - wStart))
                        );
                      } else {
                        const wSpan = Math.max(0.04, word.endFrac - word.startFrac);
                        wRatio = Math.max(
                          0,
                          Math.min(1, (lineProgress - word.startFrac) / wSpan)
                        );
                      }
                      const fillPct = (wRatio * 100).toFixed(1);
                      const isSingingWord = wRatio > 0.04 && wRatio < 0.98;
                      return (
                        <React.Fragment key={`${i}-${wIdx}`}>
                          <span
                            style={{
                              '--word-fill': `${fillPct}%`,
                              transform: isSingingWord
                                ? 'translateY(-1.5px) scale(1.03)'
                                : wRatio >= 0.98
                                  ? 'translateY(-0.5px) scale(1)'
                                  : 'translateY(0px) scale(1)',
                            }}
                            className="apple-karaoke-word"
                          >
                            {word.text}
                          </span>
                          {wIdx < line.words.length - 1 ? ' ' : ''}
                        </React.Fragment>
                      );
                    })}
                  </span>
                ) : (
                  <span className="min-w-0 flex-1 break-words">{line.text}</span>
                )}
              </button>
            );
          })}
        </div>
      );
    }

    if (lyricsState.plainText) {
      return (
        <div
          className={`overflow-y-auto liquid-scroll pr-1 ${compact ? 'max-h-40' : 'flex-1 min-h-0'
            }`}
        >
          <pre
            className={`whitespace-pre-wrap font-sans text-slate-700 dark:text-slate-200 leading-relaxed ${compact ? 'text-[11px]' : 'text-xs sm:text-sm'
              }`}
          >
            {lyricsState.plainText}
          </pre>
        </div>
      );
    }

    return (
      <div
        className={`flex items-center justify-center text-center text-slate-500 dark:text-slate-400 ${compact ? 'py-4 text-[11px]' : 'flex-1 text-xs'
          }`}
      >
        Chưa tìm thấy lời bài hát cho "{deviceMedia.title}".
      </div>
    );
  };

  const handleVolumeChange = (nextPct) => {
    const pct = Math.max(0, Math.min(100, Math.round(Number(nextPct) || 0)));
    setDeviceMedia((prev) => ({ ...prev, volume: pct, muted: pct === 0 }));
    if (volumeDebounceRef.current) clearTimeout(volumeDebounceRef.current);
    volumeDebounceRef.current = setTimeout(() => {
      const activeBridge = isUsingRemoteApi() ? mediaBridgeUrlRef.current : '';
      api
        .mediaVolume({ volume: pct, muted: pct === 0 }, activeBridge)
        .catch(() => { })
        .finally(() => {
          mediaVolumeDraggingRef.current = false;
        });
    }, 80);
  };

  const handleToggleMute = async () => {
    const nextMuted = !deviceMedia.muted;
    setDeviceMedia((prev) => ({ ...prev, muted: nextMuted }));
    try {
      const activeBridge = isUsingRemoteApi() ? mediaBridgeUrlRef.current : '';
      const snap = await api.mediaVolume({ toggleMute: true }, activeBridge);
      if (snap && typeof snap.muted === 'boolean') {
        setDeviceMedia((prev) => ({
          ...prev,
          muted: snap.muted,
          volume: typeof snap.volume === 'number' ? snap.volume : prev.volume,
        }));
      }
    } catch {
      // Keep optimistic mute
    }
  };

  const renderMediaBridgeBox = ({ compact = true } = {}) => (
    <div
      className={`rounded-2xl bg-white/60 dark:bg-white/[0.07] border border-white/75 dark:border-white/15 flex flex-col gap-2 ${
        compact ? 'p-2.5 text-left' : 'p-4 text-left w-full max-w-md'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
            Cần Local Media Bridge trên Windows
          </p>
          <p className="text-[10.5px] text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">
            Chạy lệnh sau ở máy tính Windows rồi bấm kết nối để đọc Spotify / âm lượng máy:
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMediaBridgeHelpOpen((o) => !o)}
          className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-300 hover:underline shrink-0 cursor-pointer"
        >
          {mediaBridgeHelpOpen ? 'Ẩn URL' : 'Đổi URL'}
        </button>
      </div>

      <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900/5 dark:bg-black/30 border border-black/5 dark:border-white/10">
        <code className="font-mono-timer text-[10.5px] text-slate-800 dark:text-slate-200 flex-1 truncate">
          npm run media-bridge
        </code>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText('npm run media-bridge').catch(() => {});
            showToast('Đã sao chép lệnh npm run media-bridge');
          }}
          className="px-2 py-0.5 rounded-lg bg-white/80 dark:bg-white/10 border border-white/70 dark:border-white/15 text-[10px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-white cursor-pointer shrink-0"
        >
          Copy
        </button>
      </div>

      {mediaBridgeHelpOpen && (
        <input
          type="url"
          value={mediaBridgeInput}
          onChange={(e) => setMediaBridgeInput(e.target.value)}
          placeholder={DEFAULT_MEDIA_BRIDGE_URL}
          aria-label="URL Local Media Bridge"
          className="w-full h-8 px-2.5 rounded-xl bg-white/80 dark:bg-white/10 border border-white/75 dark:border-white/15 text-[11px] font-mono-timer text-slate-800 dark:text-slate-100 outline-none focus:border-indigo-500"
        />
      )}

      <button
        type="button"
        disabled={mediaBridgeConnecting}
        onClick={() => handleConnectMediaBridge(mediaBridgeInput)}
        className="h-8 px-3 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-60 text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer apple-press"
      >
        <RotateCcw className={`w-3 h-3 ${mediaBridgeConnecting ? 'animate-spin' : ''}`} />
        <span>{mediaBridgeConnecting ? 'Đang kết nối...' : 'Kết nối Local Bridge'}</span>
      </button>
    </div>
  );

  const updateWaterCount = (delta) => {
    setWaterByDate((prev) => {
      const cur = prev[systemTodayKey] || 0;
      const next = Math.max(0, Math.min(12, cur + delta));
      return { ...prev, [systemTodayKey]: next };
    });
  };

  const handleScratchToNote = async () => {
    const text = quickScratch.trim();
    if (!text) return;
    const firstLine = text.split('\n')[0].slice(0, 48) || 'Ghi chú nhanh';
    const tempId = `n-${Date.now()}`;
    const newNote = {
      id: tempId,
      clientKey: tempId,
      title: firstLine,
      updatedAt: 'Vừa xong',
      pinned: false,
      tags: ['#ghinhanh'],
      linkedTaskIds: [],
      content: text,
    };
    setNotes((prev) => [newNote, ...prev]);
    setQuickScratch('');
    showToast('Đã lưu vào mục Ghi chú');
    if (isRemoteSyncReady) {
      lastSelfNoteEventAtRef.current = Date.now();
      try {
        const res = await api.createNote(newNote);
        if (res?.note) {
          lastSelfNoteEventAtRef.current = Date.now();
          tempToRealIdRef.current[tempId] = res.note.id;
          setNotes((prev) =>
            prev.map((n) => (n.id === tempId ? { ...res.note, clientKey: tempId } : n))
          );
        }
      } catch {
        // Keep optimistic note
      }
    }
  };

  const handleScratchToTask = async () => {
    const title = quickScratch.trim().split('\n')[0];
    if (!title) return;
    const tempId = `t-${Date.now()}`;
    const newTask = {
      id: tempId,
      date: selectedDate,
      title,
      priority: 'Trung bình',
      projectId: selectedProject !== 'all' ? selectedProject : 'work',
      tag: 'Nháp',
      duration: '30p',
      done: false,
    };
    setTasks((prev) => [newTask, ...prev]);
    setQuickScratch('');
    showToast(`Đã tạo công việc "${title}"`);
    if (isRemoteSyncReady) {
      try {
        const res = await api.createTask(newTask);
        if (res?.task) {
          tempToRealTaskIdRef.current[tempId] = res.task.id;
          setTasks((prev) => prev.map((t) => (t.id === tempId ? res.task : t)));
        }
      } catch {
        // Keep optimistic task
      }
    }
  };

  const applyPomodoroDuration = (rawMinutes) => {
    const parsed = Math.round(Number(rawMinutes));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      showToast('Vui lòng nhập số phút hợp lệ (1 – 180 phút)');
      return;
    }
    const cleanMins = Math.max(1, Math.min(180, parsed));
    setTimerRunning(false);
    setPomodoroMinutes(cleanMins);
    setSecondsLeft(cleanMins * 60);
    setPomodoroEditOpen(false);
    setPomodoroCustomInput('');
    showToast(`Đã đặt Pomodoro: ${cleanMins} phút`);
  };

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? '' : cur));
    }, 2800);
  };

  const formattedTime = useMemo(() => {
    const mins = Math.floor(secondsLeft / 60);
    const secs = secondsLeft % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }, [secondsLeft]);

  const nowTimeFull = useMemo(() => {
    const h = String(now.getHours()).padStart(2, '0');
    const m = String(now.getMinutes()).padStart(2, '0');
    const s = String(now.getSeconds()).padStart(2, '0');
    return `${h}:${m}:${s}`;
  }, [now]);

  const nowTimeHHMM = nowTimeFull.slice(0, 5);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const isSelectedToday = selectedDate === systemTodayKey;

  const greetingText = useMemo(() => {
    const hour = now.getHours();
    const prefix =
      hour < 12 ? 'Chào buổi sáng' : hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
    return sessionUser?.name ? `${prefix}, ${sessionUser.name}!` : `${prefix}!`;
  }, [sessionUser, now]);

  const currentDateLabel = useMemo(() => {
    return new Intl.DateTimeFormat('vi-VN', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }).format(now);
  }, [now]);

  const currentGoals = useMemo(
    () => goalsByDate[selectedDate] || [],
    [goalsByDate, selectedDate]
  );

  const currentScheduleBlocks = useMemo(() => {
    const list = scheduleByDate[selectedDate] || [];
    return [...list].sort((a, b) => String(a.hour || '').localeCompare(String(b.hour || '')));
  }, [scheduleByDate, selectedDate]);

  const findLinkedTaskForBlock = (block) => {
    if (!block) return null;
    if (block.taskId) {
      const resolvedBlockTaskId = tempToRealTaskIdRef.current[block.taskId] || block.taskId;
      const matchedById = tasks.find((t) => {
        const resolvedT = tempToRealTaskIdRef.current[t.id] || t.id;
        return (
          t.id === block.taskId ||
          t.id === resolvedBlockTaskId ||
          resolvedT === block.taskId ||
          resolvedT === resolvedBlockTaskId
        );
      });
      if (matchedById) return matchedById;
    }
    const blockDate = block.date || selectedDate;
    const cleanTitle = String(block.title || '').trim().toLowerCase();
    if (!cleanTitle) return null;
    return (
      tasks.find(
        (t) =>
          (t.date || systemTodayKey) === blockDate &&
          String(t.title || '').trim().toLowerCase() === cleanTitle
      ) || null
    );
  };

  const monthGridCells = useMemo(
    () => getMonthGridCells(calendarMonth),
    [calendarMonth]
  );

  const tasksByDateMap = useMemo(() => {
    const map = {};
    tasks.forEach((t) => {
      const k = t.date || systemTodayKey;
      if (!map[k]) map[k] = [];
      map[k].push(t);
    });
    return map;
  }, [tasks, systemTodayKey]);

  const projectMap = useMemo(() => {
    const map = {};
    PROJECTS.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, []);

  const projectTaskCounts = useMemo(() => {
    const counts = { personal: 0, work: 0, learning: 0 };
    tasks.forEach((t) => {
      if (!t.done && counts[t.projectId] !== undefined) counts[t.projectId] += 1;
    });
    return counts;
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      const taskDate = t.date || systemTodayKey;
      const matchProject = selectedProject === 'all' || t.projectId === selectedProject;
      const matchPriority = priorityFilter === 'Tất cả' || t.priority === priorityFilter;
      const matchDate = taskDateScope === 'all' || taskDate === selectedDate;
      return matchProject && matchPriority && matchDate;
    });
  }, [tasks, selectedProject, priorityFilter, taskDateScope, selectedDate, systemTodayKey]);

  const groupedTasksByDate = useMemo(() => {
    const groups = {};
    filteredTasks.forEach((t) => {
      const dateKey = t.date || systemTodayKey;
      if (!groups[dateKey]) groups[dateKey] = [];
      groups[dateKey].push(t);
    });
    return Object.entries(groups)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([dateKey, items]) => ({
        dateKey,
        meta: formatTaskDateMilestone(dateKey, systemTodayKey),
        items,
      }));
  }, [filteredTasks, systemTodayKey]);

  const remainingTaskCount = useMemo(
    () =>
      tasks.filter(
        (t) => !t.done && (taskDateScope === 'all' || (t.date || systemTodayKey) === selectedDate)
      ).length,
    [tasks, taskDateScope, selectedDate, systemTodayKey]
  );

  const scheduledHoursCount = currentScheduleBlocks.length;

  const activeNote = useMemo(
    () => notes.find((n) => n.id === activeNoteId || n.clientKey === activeNoteId) || notes[0],
    [notes, activeNoteId]
  );

  const activeNoteEditorKey = activeNote?.clientKey || activeNote?.id || '';

  useEffect(() => {
    if (!activeNote) return;
    const keyChanged = lastSyncedNoteEditorKeyRef.current !== activeNoteEditorKey;
    const resolvedId = tempToRealIdRef.current[activeNote.id] || activeNote.id;
    const isLocallyDirty = Boolean(
      pendingNotePatchesRef.current[activeNote.id] ||
      pendingNotePatchesRef.current[resolvedId] ||
      noteSyncTimersRef.current[resolvedId] ||
      (noteInFlightRef.current[resolvedId] || 0) > 0 ||
      Date.now() - Math.max(noteDirtyAtRef.current[activeNote.id] || 0, noteDirtyAtRef.current[resolvedId] || 0) < 4000
    );

    if (keyChanged) {
      lastSyncedNoteEditorKeyRef.current = activeNoteEditorKey;
      noteTitleComposingRef.current = false;
      noteContentComposingRef.current = false;
      setNoteTitleDraft(activeNote.title || '');
      setNoteContentDraft(activeNote.content || '');
      return;
    }

    if (!isLocallyDirty) {
      if (!noteTitleComposingRef.current && noteTitleDraft !== (activeNote.title || '')) {
        setNoteTitleDraft(activeNote.title || '');
      }
      if (!noteContentComposingRef.current && noteContentDraft !== (activeNote.content || '')) {
        setNoteContentDraft(activeNote.content || '');
      }
    }
  }, [activeNote, activeNoteEditorKey]);

  const filteredNotes = useMemo(() => {
    const q = noteSearchQuery.trim().toLowerCase();
    const list = q
      ? notes.filter(
        (n) =>
          (n.title || '').toLowerCase().includes(q) ||
          (n.content || '').toLowerCase().includes(q) ||
          (n.tags || []).some((t) => (t || '').toLowerCase().includes(q))
      )
      : notes;
    return [...list].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  }, [notes, noteSearchQuery]);

  const activeNoteWordCount = useMemo(() => {
    const words = (noteContentDraft || '').trim().split(/\s+/).filter(Boolean);
    return words.length;
  }, [noteContentDraft]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return {
        tasks: tasks.slice(0, 4),
        notes: notes.slice(0, 3),
      };
    }
    return {
      tasks: tasks.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.tag.toLowerCase().includes(q) ||
          projectMap[t.projectId]?.name.toLowerCase().includes(q)
      ),
      notes: notes.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.tags.some((tg) => tg.toLowerCase().includes(q))
      ),
    };
  }, [searchQuery, tasks, notes, projectMap]);

  const toggleGoal = (id) => {
    const current = currentGoals.find((g) => g.id === id);
    const nextDone = current ? !current.done : true;
    const goalDate = current?.date || selectedDate;
    setGoalsByDate((prev) => ({
      ...prev,
      [goalDate]: (prev[goalDate] || []).map((g) =>
        g.id === id ? { ...g, done: nextDone } : g
      ),
    }));
    if (isRemoteSyncReady) {
      const realId = tempToRealGoalIdRef.current[id] || id;
      if (!String(realId).startsWith('g-')) {
        api.updateGoal(realId, { done: nextDone }).catch(() => { });
      }
    }
  };

  const openNewGoalModal = () => {
    const nextIdx = currentGoals.length + 1;
    setEditingGoal({
      isNew: true,
      date: selectedDate,
      label: `Mục tiêu #${nextIdx}`,
      title: '',
      priority: 'Cao',
      projectId: 'work',
      timeHint: isSelectedToday ? `${nowTimeHHMM} · Hôm nay` : selectedDate,
    });
  };

  const openEditGoalModal = (goal) => {
    setEditingGoal({
      isNew: false,
      id: goal.id,
      date: goal.date || selectedDate,
      label: goal.label || 'Mục tiêu',
      title: goal.title || '',
      priority: goal.priority || 'Cao',
      projectId: goal.projectId || 'work',
      timeHint: goal.timeHint || 'Hôm nay',
    });
  };

  const handleSaveGoal = async (e) => {
    e.preventDefault();
    if (!editingGoal) return;
    const title = editingGoal.title.trim();
    if (!title) return;
    const targetDate = editingGoal.date || selectedDate;

    if (editingGoal.isNew) {
      const tempId = `g-${Date.now()}`;
      const newGoal = {
        id: tempId,
        date: targetDate,
        label: editingGoal.label.trim() || `Mục tiêu #${(goalsByDate[targetDate] || []).length + 1}`,
        title,
        priority: editingGoal.priority || 'Cao',
        projectId: editingGoal.projectId || 'work',
        timeHint: editingGoal.timeHint.trim() || 'Hôm nay',
        done: false,
      };
      setGoalsByDate((prev) => ({
        ...prev,
        [targetDate]: [...(prev[targetDate] || []), newGoal],
      }));
      setEditingGoal(null);
      showToast('Đã thêm mục tiêu trọng tâm');
      if (isRemoteSyncReady) {
        try {
          const res = await api.createGoal(newGoal);
          if (res?.goal) {
            tempToRealGoalIdRef.current[tempId] = res.goal.id;
            setGoalsByDate((prev) => ({
              ...prev,
              [targetDate]: (prev[targetDate] || []).map((g) =>
                g.id === tempId ? res.goal : g
              ),
            }));
          }
        } catch {
          // Keep optimistic item
        }
      }
      return;
    }

    const goalId = editingGoal.id;
    const patch = {
      date: targetDate,
      label: editingGoal.label.trim() || 'Mục tiêu',
      title,
      priority: editingGoal.priority || 'Cao',
      projectId: editingGoal.projectId || 'work',
      timeHint: editingGoal.timeHint.trim() || 'Hôm nay',
    };
    setGoalsByDate((prev) => {
      const cleaned = {};
      for (const [k, list] of Object.entries(prev)) {
        cleaned[k] = list.filter((g) => g.id !== goalId);
      }
      const existing = (prev[selectedDate] || []).find((g) => g.id === goalId);
      cleaned[targetDate] = [
        ...(cleaned[targetDate] || []),
        { ...(existing || {}), id: goalId, ...patch },
      ];
      return cleaned;
    });
    setEditingGoal(null);
    showToast('Đã cập nhật mục tiêu');
    if (isRemoteSyncReady) {
      const realId = tempToRealGoalIdRef.current[goalId] || goalId;
      if (!String(realId).startsWith('g-')) {
        api.updateGoal(realId, patch).catch(() => { });
      }
    }
  };

  const handleDeleteGoal = (goalId, goalDate = selectedDate) => {
    setGoalsByDate((prev) => ({
      ...prev,
      [goalDate]: (prev[goalDate] || []).filter((g) => g.id !== goalId),
    }));
    if (editingGoal?.id === goalId) setEditingGoal(null);
    showToast('Đã xóa mục tiêu');
    if (isRemoteSyncReady) {
      const realId = tempToRealGoalIdRef.current[goalId] || goalId;
      if (!String(realId).startsWith('g-')) {
        api.deleteGoal(realId).catch(() => { });
      }
    }
  };

  const toggleTaskDone = (id) => {
    const current = tasks.find((t) => t.id === id);
    const nextDone = current ? !current.done : true;
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: nextDone } : t)));
    if (isRemoteSyncReady) {
      const realId = tempToRealTaskIdRef.current[id] || id;
      if (!String(realId).startsWith('t-')) {
        api.updateTask(realId, { done: nextDone }).catch(() => { });
      }
    }
  };

  const handleAddTask = async (e) => {
    e.preventDefault();
    const title = quickTaskText.trim();
    if (!title) return;
    const tempId = `t-${Date.now()}`;
    const newTask = {
      id: tempId,
      date: selectedDate,
      title,
      priority: quickTaskPriority,
      projectId: selectedProject !== 'all' ? selectedProject : quickTaskProject,
      tag: 'Mới',
      duration: '30p',
      done: false,
    };
    setTasks((prev) => [newTask, ...prev]);
    setQuickTaskText('');
    showToast(`Đã thêm "${title}" (${formatTaskDateMilestone(selectedDate, systemTodayKey).short})`);
    if (isRemoteSyncReady) {
      try {
        const res = await api.createTask(newTask);
        if (res?.task) {
          tempToRealTaskIdRef.current[tempId] = res.task.id;
          setTasks((prev) => prev.map((t) => (t.id === tempId ? res.task : t)));
        }
      } catch {
        // Keep optimistic task locally if request fails
      }
    }
  };

  const openCreateTaskModal = () => {
    setEditingTask({
      isNew: true,
      date: selectedDate,
      title: '',
      priority: 'Trung bình',
      projectId: selectedProject !== 'all' ? selectedProject : 'work',
      tag: 'Công việc',
      duration: '30p',
      done: false,
    });
  };

  const openEditTaskModal = (task) => {
    setEditingTask({ ...task, date: task.date || systemTodayKey, isNew: false });
  };

  const handleSaveTaskModal = async (e) => {
    e.preventDefault();
    if (!editingTask) return;
    const cleanTitle = editingTask.title.trim();
    if (!cleanTitle) {
      showToast('Vui lòng nhập tên công việc');
      return;
    }
    const cleanTag = editingTask.tag.trim().replace(/^#*/, '') || 'Mới';
    const taskDate = editingTask.date || selectedDate;

    if (editingTask.isNew) {
      const tempId = `t-${Date.now()}`;
      const newTask = {
        id: tempId,
        date: taskDate,
        title: cleanTitle,
        priority: editingTask.priority,
        projectId: editingTask.projectId,
        tag: cleanTag,
        duration: editingTask.duration || '30p',
        done: Boolean(editingTask.done),
      };
      setTasks((prev) => [newTask, ...prev]);
      setEditingTask(null);
      showToast(`Đã tạo công việc "${cleanTitle}"`);
      if (isRemoteSyncReady) {
        try {
          const res = await api.createTask(newTask);
          if (res?.task) {
            tempToRealTaskIdRef.current[tempId] = res.task.id;
            setTasks((prev) => prev.map((t) => (t.id === tempId ? res.task : t)));
          }
        } catch {
          // Keep optimistic task locally
        }
      }
      return;
    }

    const patch = {
      date: taskDate,
      title: cleanTitle,
      priority: editingTask.priority,
      projectId: editingTask.projectId,
      tag: cleanTag,
      duration: editingTask.duration || '30p',
      done: Boolean(editingTask.done),
    };
    const targetId = editingTask.id;
    setTasks((prev) => prev.map((t) => (t.id === targetId ? { ...t, ...patch } : t)));
    setEditingTask(null);
    showToast('Đã cập nhật công việc');
    if (isRemoteSyncReady) {
      const realId = tempToRealTaskIdRef.current[targetId] || targetId;
      if (!String(realId).startsWith('t-')) {
        api.updateTask(realId, patch).catch(() => { });
      }
    }
  };

  const handleDeleteTask = (taskId) => {
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    setNotes((prev) =>
      prev.map((n) => ({
        ...n,
        linkedTaskIds: (n.linkedTaskIds || []).filter((id) => id !== taskId),
      }))
    );
    if (editingTask?.id === taskId) {
      setEditingTask(null);
    }
    showToast('Đã xóa công việc');
    if (isRemoteSyncReady) {
      const realId = tempToRealTaskIdRef.current[taskId] || taskId;
      if (!String(realId).startsWith('t-')) {
        api.deleteTask(realId).catch(() => { });
      }
    }
  };

  const registerTaskCardEl = (taskId) => (el) => {
    if (el) taskCardElsRef.current.set(taskId, el);
    else taskCardElsRef.current.delete(taskId);
  };

  const registerDateGroupEl = (dateKey) => (el) => {
    if (el) dateGroupElsRef.current.set(dateKey, el);
    else dateGroupElsRef.current.delete(dateKey);
  };

  useLayoutEffect(() => {
    const beforeRects = pendingFlipRectsRef.current;
    if (!beforeRects || beforeRects.size === 0) return;
    pendingFlipRectsRef.current = null;
    const activeId = dragTaskState?.taskId;
    taskCardElsRef.current.forEach((el, id) => {
      if (!el || !el.isConnected || id === activeId) return;
      const prev = beforeRects.get(id);
      if (!prev) return;
      const next = el.getBoundingClientRect();
      const dx = prev.left - next.left;
      const dy = prev.top - next.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      if (el._flipTimer) clearTimeout(el._flipTimer);
      el.style.transition = 'none';
      el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
      el.getBoundingClientRect();
      el.style.transition = 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)';
      el.style.transform = 'translate3d(0, 0, 0)';
      el._flipTimer = setTimeout(() => {
        el._flipTimer = null;
        if (el.isConnected) {
          el.style.transition = '';
          el.style.transform = '';
        }
      }, 280);
    });
  }, [tasks, dragTaskState?.taskId]);

  const persistTasksOrder = async (nextTasks) => {
    if (!isRemoteSyncReady) return;
    lastSelfTaskReorderAtRef.current = Date.now();
    const items = nextTasks
      .map((t, idx) => ({
        id: tempToRealTaskIdRef.current[t.id] || t.id,
        order: idx,
        date: t.date || systemTodayKey,
      }))
      .filter((item) => !String(item.id).startsWith('t-'));
    if (items.length === 0) return;
    try {
      await api.reorderTasks(items);
      lastSelfTaskReorderAtRef.current = Date.now();
    } catch {
      showToast('Chưa thể lưu thứ tự công việc lên máy chủ');
    }
  };

  const captureFlipRects = () => {
    const map = new Map();
    taskCardElsRef.current.forEach((el, id) => {
      if (el && el.isConnected) {
        map.set(id, el.getBoundingClientRect());
      }
    });
    pendingFlipRectsRef.current = map;
  };

  const liveReorderTask = (sourceId, { targetTaskId = null, targetDateKey = null } = {}) => {
    const current = tasksRef.current;
    const origSourceIdx = current.findIndex((t) => t.id === sourceId);
    if (origSourceIdx === -1) return null;
    const dragged = current[origSourceIdx];
    const sourceDate = dragged.date || systemTodayKey;
    const withoutDragged = current.filter((t) => t.id !== sourceId);

    let nextDate = sourceDate;
    let insertIdx = withoutDragged.length;

    if (targetTaskId) {
      if (targetTaskId === sourceId) return null;
      const origTargetIdx = current.findIndex((t) => t.id === targetTaskId);
      const targetIdx = withoutDragged.findIndex((t) => t.id === targetTaskId);
      if (origTargetIdx === -1 || targetIdx === -1) return null;
      nextDate = current[origTargetIdx].date || systemTodayKey;
      insertIdx = origSourceIdx < origTargetIdx ? targetIdx + 1 : targetIdx;
    } else if (targetDateKey) {
      if (sourceDate === targetDateKey) return null;
      nextDate = targetDateKey;
      const lastSameDateIdx = withoutDragged.reduce(
        (lastIdx, t, idx) => ((t.date || systemTodayKey) === targetDateKey ? idx : lastIdx),
        -1
      );
      insertIdx = lastSameDateIdx >= 0 ? lastSameDateIdx + 1 : withoutDragged.length;
    } else {
      return null;
    }

    captureFlipRects();
    const moved = { ...dragged, date: nextDate };
    const nextList = [...withoutDragged];
    nextList.splice(insertIdx, 0, moved);
    const nextWithOrder = nextList.map((t, idx) => ({ ...t, order: idx }));
    tasksRef.current = nextWithOrder;
    setTasks(nextWithOrder);
    return { nextWithOrder, movedDateChanged: sourceDate !== nextDate, nextDate };
  };

  const startTaskPointerDrag = (e, task, isCards) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target.closest('button, input, textarea, select, a')) return;

    const isHandle = Boolean(e.target.closest('[data-task-drag-handle="true"]'));
    if (isHandle) {
      e.preventDefault();
    }

    const cardEl = e.currentTarget;
    const startRect = cardEl.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const offsetX = startX - startRect.left;
    const offsetY = startY - startRect.top;
    const initialSig = tasksRef.current
      .map((t) => `${t.id}:${t.date || systemTodayKey}`)
      .join('|');
    const initialDate = task.date || systemTodayKey;

    let active = false;
    let hoveredDateKey = null;
    let pointerX = startX;
    let pointerY = startY;
    let autoScrollRaf = null;
    lastSwapTargetRef.current = null;

    const tickAutoScroll = () => {
      if (!active) return;
      const scroller = mainScrollRef.current;
      if (scroller) {
        const sr = scroller.getBoundingClientRect();
        const edge = 58;
        if (pointerY < sr.top + edge) {
          scroller.scrollTop -= Math.max(4, Math.round(((sr.top + edge - pointerY) / edge) * 14));
        } else if (pointerY > sr.bottom - edge) {
          scroller.scrollTop += Math.max(4, Math.round(((pointerY - (sr.bottom - edge)) / edge) * 14));
        }
      }
      autoScrollRaf = window.requestAnimationFrame(tickAutoScroll);
    };

    const activateDrag = (evt) => {
      active = true;
      didTaskDragRef.current = true;
      document.body.style.userSelect = 'none';
      document.body.style.cursor = 'grabbing';
      dragOverlayPosRef.current = {
        x: evt.clientX - offsetX,
        y: evt.clientY - offsetY,
      };
      setDragTaskState({
        taskId: task.id,
        offsetX,
        offsetY,
        width: startRect.width,
        height: startRect.height,
        isCards,
      });
      autoScrollRaf = window.requestAnimationFrame(tickAutoScroll);
    };

    const onPointerMove = (moveEvt) => {
      pointerX = moveEvt.clientX;
      pointerY = moveEvt.clientY;
      if (!active) {
        if (Math.hypot(pointerX - startX, pointerY - startY) < (isHandle ? 2 : 6)) {
          return;
        }
        activateDrag(moveEvt);
      }

      const nextX = pointerX - offsetX;
      const nextY = pointerY - offsetY;
      dragOverlayPosRef.current = { x: nextX, y: nextY };
      if (dragOverlayRef.current) {
        dragOverlayRef.current.style.transform = `translate3d(${nextX.toFixed(1)}px, ${nextY.toFixed(1)}px, 0) ${isCards ? 'scale(1.03) rotate(0.8deg)' : 'scale(1.015)'
          }`;
      }

      if (lastSwapTargetRef.current) {
        const prevEl = taskCardElsRef.current.get(lastSwapTargetRef.current);
        if (!prevEl || !prevEl.isConnected) {
          lastSwapTargetRef.current = null;
        } else {
          const pr = prevEl.getBoundingClientRect();
          if (
            pointerX < pr.left ||
            pointerX > pr.right ||
            pointerY < pr.top ||
            pointerY > pr.bottom
          ) {
            lastSwapTargetRef.current = null;
          }
        }
      }

      let matchedCardId = null;
      taskCardElsRef.current.forEach((el, candidateId) => {
        if (matchedCardId || candidateId === task.id || !el || !el.isConnected) return;
        const r = el.getBoundingClientRect();
        const padX = Math.min(18, r.width * 0.14);
        const padY = Math.min(12, r.height * 0.16);
        if (
          pointerX >= r.left + padX &&
          pointerX <= r.right - padX &&
          pointerY >= r.top + padY &&
          pointerY <= r.bottom - padY
        ) {
          matchedCardId = candidateId;
        }
      });

      if (matchedCardId) {
        if (hoveredDateKey !== null) {
          hoveredDateKey = null;
          setDropTargetDateKey(null);
        }
        if (matchedCardId !== lastSwapTargetRef.current) {
          const res = liveReorderTask(task.id, { targetTaskId: matchedCardId });
          if (res) {
            lastSwapTargetRef.current = matchedCardId;
          }
        }
        return;
      }

      const draggedCurrent = tasksRef.current.find((t) => t.id === task.id);
      const curDate = draggedCurrent?.date || systemTodayKey;
      let nextGroupDate = null;
      dateGroupElsRef.current.forEach((el, dKey) => {
        if (nextGroupDate || dKey === curDate || !el || !el.isConnected) return;
        const r = el.getBoundingClientRect();
        if (
          pointerX >= r.left &&
          pointerX <= r.right &&
          pointerY >= r.top &&
          pointerY <= r.bottom
        ) {
          nextGroupDate = dKey;
        }
      });
      if (nextGroupDate !== hoveredDateKey) {
        hoveredDateKey = nextGroupDate;
        setDropTargetDateKey(nextGroupDate);
      }
    };

    const finishDrag = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
      if (autoScrollRaf) window.cancelAnimationFrame(autoScrollRaf);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';

      if (active) {
        if (hoveredDateKey) {
          liveReorderTask(task.id, { targetDateKey: hoveredDateKey });
        }
        const finalTasks = tasksRef.current;
        const finalSig = finalTasks
          .map((t) => `${t.id}:${t.date || systemTodayKey}`)
          .join('|');
        const finalDragged = finalTasks.find((t) => t.id === task.id);
        const finalDate = finalDragged?.date || initialDate;

        if (finalSig !== initialSig) {
          persistTasksOrder(finalTasks);
          if (finalDate !== initialDate) {
            showToast(
              `Đã chuyển sang ${formatTaskDateMilestone(finalDate, systemTodayKey).short} & lưu vị trí`
            );
          } else {
            showToast('Đã lưu vị trí công việc');
          }
        }
        setTimeout(() => {
          didTaskDragRef.current = false;
        }, 40);
      }

      lastSwapTargetRef.current = null;
      setDragTaskState(null);
      setDropTargetDateKey(null);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
  };

  const getTaskDragProps = (task, isCards) => {
    const isDragging = dragTaskState?.taskId === task.id;
    return {
      ref: registerTaskCardEl(task.id),
      onPointerDown: (e) => startTaskPointerDrag(e, task, isCards),
      onClickCapture: (e) => {
        if (didTaskDragRef.current) {
          e.preventDefault();
          e.stopPropagation();
        }
      },
      isDragging,
      dragClasses: isDragging
        ? 'relative border-2 border-dashed border-indigo-500/80 dark:border-indigo-400/80 bg-indigo-500/10 dark:bg-indigo-400/12 shadow-[inset_0_0_24px_rgba(99,102,241,0.14)] select-none'
        : Boolean(dragTaskState)
          ? 'select-none'
          : '',
    };
  };

  const openNewScheduleModal = (prefillTask = null) => {
    setScheduleModal({
      isNew: true,
      date: prefillTask?.date || selectedDate,
      hour: getSuggestedNowHHMM(now),
      title: prefillTask ? prefillTask.title : '',
      projectId: prefillTask ? prefillTask.projectId : 'work',
      duration: prefillTask ? prefillTask.duration || '45p' : '60p',
      taskId: prefillTask ? prefillTask.id : null,
    });
  };

  const openEditScheduleModal = (block) => {
    setScheduleModal({
      isNew: false,
      id: block.id,
      date: block.date || selectedDate,
      hour: block.hour || getSuggestedNowHHMM(now),
      title: block.title || '',
      projectId: block.projectId || 'work',
      duration: block.duration || '60p',
      taskId: block.taskId || null,
    });
  };

  const handleScheduleTask = (task) => {
    openNewScheduleModal(task);
  };

  const createOrUpdateScheduleBlock = async ({
    isNew = true,
    id = null,
    date = selectedDate,
    hour,
    title,
    projectId = 'work',
    duration = '60p',
    taskId = null,
  }) => {
    const cleanTitle = String(title || '').trim();
    const cleanHour = String(hour || '').trim();
    const targetDate = date || selectedDate;
    if (!cleanTitle || !/^([01]\d|2[0-3]):[0-5]\d$/.test(cleanHour)) return;

    if (isNew) {
      const tempId = `s-${Date.now()}`;
      let optimisticTaskId = taskId;
      let tempTaskId = null;
      let newTaskPayload = null;

      if (!optimisticTaskId) {
        tempTaskId = `t-${Date.now() + 1}`;
        optimisticTaskId = tempTaskId;
        newTaskPayload = {
          id: tempTaskId,
          date: targetDate,
          title: cleanTitle,
          priority: 'Trung bình',
          projectId,
          tag: `Lịch ${cleanHour}`,
          duration: duration || '60p',
          done: false,
        };
        setTasks((prev) => [newTaskPayload, ...prev]);
      }

      const newBlock = {
        id: tempId,
        date: targetDate,
        hour: cleanHour,
        title: cleanTitle,
        projectId,
        duration: duration || '60p',
        taskId: optimisticTaskId,
      };

      setScheduleByDate((prev) => ({
        ...prev,
        [targetDate]: [...(prev[targetDate] || []), newBlock],
      }));
      setScheduleModal(null);
      const dateLabel = formatTaskDateMilestone(targetDate, systemTodayKey).short;
      showToast(
        newTaskPayload
          ? `Đã lên lịch ${cleanHour} (${dateLabel}) & thêm vào công việc`
          : `Đã lên lịch ${cleanHour} (${dateLabel})`
      );

      if (isRemoteSyncReady) {
        try {
          let resolvedTaskId = taskId
            ? tempToRealTaskIdRef.current[taskId] || taskId
            : null;
          if (!resolvedTaskId && newTaskPayload) {
            const taskRes = await api.createTask(newTaskPayload);
            if (taskRes?.task) {
              tempToRealTaskIdRef.current[tempTaskId] = taskRes.task.id;
              resolvedTaskId = taskRes.task.id;
              setTasks((prev) =>
                prev.map((t) => (t.id === tempTaskId ? taskRes.task : t))
              );
            }
          }
          const res = await api.createScheduleBlock({
            ...newBlock,
            taskId: resolvedTaskId && !String(resolvedTaskId).startsWith('t-') ? resolvedTaskId : null,
          });
          if (res?.block) {
            tempToRealBlockIdRef.current[tempId] = res.block.id;
            setScheduleByDate((prev) => ({
              ...prev,
              [targetDate]: (prev[targetDate] || []).map((b) =>
                b.id === tempId ? res.block : b
              ),
            }));
          }
        } catch {
          // Keep optimistic block & task
        }
      }
      return;
    }

    const resolvedTaskId = taskId
      ? tempToRealTaskIdRef.current[taskId] || taskId
      : null;
    const patch = {
      date: targetDate,
      hour: cleanHour,
      title: cleanTitle,
      projectId,
      duration: duration || '60p',
      taskId: resolvedTaskId && !String(resolvedTaskId).startsWith('t-') ? resolvedTaskId : taskId,
    };
    setScheduleByDate((prev) => {
      const next = {};
      for (const [k, list] of Object.entries(prev)) {
        next[k] = list.filter((b) => b.id !== id);
      }
      next[targetDate] = [...(next[targetDate] || []), { id, ...patch }];
      return next;
    });
    if (taskId) {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId || t.id === resolvedTaskId
            ? {
              ...t,
              date: targetDate,
              title: cleanTitle,
              projectId,
              tag: String(t.tag || '').startsWith('Lịch ') ? `Lịch ${cleanHour}` : t.tag,
            }
            : t
        )
      );
      if (isRemoteSyncReady && resolvedTaskId && !String(resolvedTaskId).startsWith('t-')) {
        api
          .updateTask(resolvedTaskId, {
            date: targetDate,
            title: cleanTitle,
            projectId,
          })
          .catch(() => { });
      }
    }
    setScheduleModal(null);
    showToast(`Đã cập nhật lịch lúc ${cleanHour} (${formatTaskDateMilestone(targetDate, systemTodayKey).short})`);
    if (isRemoteSyncReady) {
      const realId = tempToRealBlockIdRef.current[id] || id;
      if (!String(realId).startsWith('s-')) {
        api.updateScheduleBlock(realId, patch).catch(() => { });
      }
    }
  };

  const handleSaveScheduleBlock = (e) => {
    e.preventDefault();
    if (!scheduleModal) return;
    createOrUpdateScheduleBlock(scheduleModal);
  };

  const handleRemoveScheduleBlock = (blockId, blockDate = selectedDate) => {
    setScheduleByDate((prev) => ({
      ...prev,
      [blockDate]: (prev[blockDate] || []).filter((b) => b.id !== blockId),
    }));
    if (scheduleModal?.id === blockId) setScheduleModal(null);
    showToast('Đã xóa khung giờ');
    if (isRemoteSyncReady) {
      const realId = tempToRealBlockIdRef.current[blockId] || blockId;
      if (!String(realId).startsWith('s-')) {
        api.deleteScheduleBlock(realId).catch(() => { });
      }
    }
  };

  const commitNotePatchToServer = async (resolvedId, patch) => {
    if (!isRemoteSyncReady || !resolvedId || resolvedId.startsWith('n-')) return;
    noteInFlightRef.current[resolvedId] = (noteInFlightRef.current[resolvedId] || 0) + 1;
    lastSelfNoteEventAtRef.current = Date.now();
    setNoteSaveStatus('saving');
    try {
      await api.updateNote(resolvedId, patch);
      lastSelfNoteEventAtRef.current = Date.now();
    } catch {
      pendingNotePatchesRef.current[resolvedId] = {
        ...patch,
        ...(pendingNotePatchesRef.current[resolvedId] || {}),
      };
      setNoteSaveStatus('error');
      return;
    } finally {
      noteInFlightRef.current[resolvedId] = Math.max(
        0,
        (noteInFlightRef.current[resolvedId] || 1) - 1
      );
    }
    const hasAnyPending =
      Object.keys(pendingNotePatchesRef.current).length > 0 ||
      Object.values(noteInFlightRef.current).some((c) => c > 0);
    if (!hasAnyPending) {
      setNoteSaveStatus('saved');
    }
  };

  const flushPendingNoteSync = (targetId) => {
    if (!isRemoteSyncReady || !targetId) return;
    const resolvedId = tempToRealIdRef.current[targetId] || targetId;
    if (noteSyncTimersRef.current[resolvedId]) {
      clearTimeout(noteSyncTimersRef.current[resolvedId]);
      delete noteSyncTimersRef.current[resolvedId];
    }
    if (resolvedId.startsWith('n-')) return;
    const merged = pendingNotePatchesRef.current[resolvedId];
    if (merged) {
      delete pendingNotePatchesRef.current[resolvedId];
      commitNotePatchToServer(resolvedId, merged);
    }
  };

  const handleCreateNote = async () => {
    if (activeNote?.id) flushPendingNoteSync(activeNote.id);
    const tempId = `n-${Date.now()}`;
    const newNote = {
      id: tempId,
      clientKey: tempId,
      title: 'Ghi chú mới',
      updatedAt: 'Vừa xong',
      pinned: false,
      tags: ['#ghichu'],
      linkedTaskIds: [],
      content: 'Bắt đầu viết ý tưởng hoặc checklist tại đây...\n',
    };
    setNotes((prev) => [newNote, ...prev]);
    setActiveNoteId(tempId);
    setActiveTab('notes');
    setMobileNoteView('editor');
    showToast('Đã tạo ghi chú mới');
    if (isRemoteSyncReady) {
      lastSelfNoteEventAtRef.current = Date.now();
      setNoteSaveStatus('saving');
      try {
        const res = await api.createNote(newNote);
        if (res?.note) {
          lastSelfNoteEventAtRef.current = Date.now();
          tempToRealIdRef.current[tempId] = res.note.id;
          const queued = pendingNotePatchesRef.current[tempId];
          if (queued) {
            delete pendingNotePatchesRef.current[tempId];
            noteDirtyAtRef.current[res.note.id] = Date.now();
            commitNotePatchToServer(res.note.id, queued);
          } else {
            setNoteSaveStatus('saved');
          }
          setNotes((prev) =>
            prev.map((n) =>
              n.id === tempId ? { ...res.note, clientKey: tempId, ...(queued || {}) } : n
            )
          );
          setActiveNoteId((cur) => (cur === tempId ? res.note.id : cur));
        }
      } catch {
        setNoteSaveStatus('error');
      }
    }
  };

  const togglePinNote = (id) => {
    const target = notes.find((n) => n.id === id);
    const nextPinned = target ? !target.pinned : true;
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, pinned: nextPinned } : n))
    );
    showToast(nextPinned ? 'Đã ghim ghi chú lên đầu' : 'Đã bỏ ghim ghi chú');
    if (isRemoteSyncReady) {
      const realId = tempToRealIdRef.current[id] || id;
      noteDirtyAtRef.current[realId] = Date.now();
      if (realId.startsWith('n-')) {
        pendingNotePatchesRef.current[realId] = {
          ...(pendingNotePatchesRef.current[realId] || {}),
          pinned: nextPinned,
        };
      } else {
        commitNotePatchToServer(realId, { pinned: nextPinned });
      }
    }
  };

  const deleteNote = (id) => {
    if (notes.length <= 1) {
      showToast('Cần giữ lại ít nhất 1 ghi chú');
      return;
    }
    const realId = tempToRealIdRef.current[id] || id;
    if (noteSyncTimersRef.current[realId]) {
      clearTimeout(noteSyncTimersRef.current[realId]);
      delete noteSyncTimersRef.current[realId];
    }
    delete pendingNotePatchesRef.current[realId];
    delete pendingNotePatchesRef.current[id];
    const remaining = notes.filter((n) => n.id !== id);
    setNotes(remaining);
    if (activeNoteId === id && remaining[0]) {
      setActiveNoteId(remaining[0].id);
    }
    setMobileNoteView('list');
    showToast('Đã xóa ghi chú');
    if (isRemoteSyncReady && !realId.startsWith('n-')) {
      lastSelfNoteEventAtRef.current = Date.now();
      api.deleteNote(realId).catch(() => { });
    }
  };

  const appendNoteSnippet = (snippet) => {
    if (!activeNote) return;
    const el = noteTextareaRef.current;
    const base = noteContentDraft ?? activeNote.content ?? '';
    let nextContent = '';
    let nextCaret = base.length;
    if (el && typeof el.selectionStart === 'number') {
      const start = el.selectionStart;
      const end = el.selectionEnd ?? start;
      const before = base.slice(0, start);
      const after = base.slice(end);
      const needNewlineBefore = before.length > 0 && !before.endsWith('\n') ? '\n' : '';
      const needNewlineAfter = after.length > 0 && !snippet.endsWith('\n') && !after.startsWith('\n') ? '\n' : '';
      const insertChunk = `${needNewlineBefore}${snippet}${needNewlineAfter}`;
      nextContent = `${before}${insertChunk}${after}`;
      nextCaret = before.length + needNewlineBefore.length + snippet.length;
    } else {
      const prefix = base.endsWith('\n') || base.length === 0 ? '' : '\n';
      nextContent = `${base}${prefix}${snippet}`;
      nextCaret = nextContent.length;
    }
    setNoteContentDraft(nextContent);
    updateActiveNote({ content: nextContent });
    requestAnimationFrame(() => {
      const ta = noteTextareaRef.current;
      if (ta) {
        ta.focus();
        ta.setSelectionRange(nextCaret, nextCaret);
      }
    });
  };

  const updateActiveNote = (patch, targetNoteId = activeNote?.id) => {
    if (!targetNoteId) return;
    const nowAt = Date.now();
    noteDirtyAtRef.current[targetNoteId] = nowAt;
    setNotes((prev) =>
      prev.map((n) =>
        n.id === targetNoteId ? { ...n, ...patch, updatedAt: 'Vừa xong' } : n
      )
    );
    if (isRemoteSyncReady) {
      const resolvedId = tempToRealIdRef.current[targetNoteId] || targetNoteId;
      noteDirtyAtRef.current[resolvedId] = nowAt;
      pendingNotePatchesRef.current[resolvedId] = {
        ...(pendingNotePatchesRef.current[resolvedId] || {}),
        ...patch,
      };
      setNoteSaveStatus('saving');
      if (resolvedId.startsWith('n-')) return;
      if (noteSyncTimersRef.current[resolvedId]) {
        clearTimeout(noteSyncTimersRef.current[resolvedId]);
      }
      noteSyncTimersRef.current[resolvedId] = setTimeout(() => {
        delete noteSyncTimersRef.current[resolvedId];
        const merged = pendingNotePatchesRef.current[resolvedId];
        delete pendingNotePatchesRef.current[resolvedId];
        if (merged) {
          commitNotePatchToServer(resolvedId, merged);
        }
      }, 450);
    }
  };

  const toggleNoteLinkedTask = (taskId) => {
    const exists = activeNote.linkedTaskIds.includes(taskId);
    const nextLinks = exists
      ? activeNote.linkedTaskIds.filter((id) => id !== taskId)
      : [...activeNote.linkedTaskIds, taskId];
    updateActiveNote({ linkedTaskIds: nextLinks });
  };

  const handleAddNoteTag = (e) => {
    e.preventDefault();
    const clean = newTagInput.trim().replace(/^#*/, '');
    if (!clean) return;
    const formatted = `#${clean.toLowerCase()}`;
    if (!activeNote.tags.includes(formatted)) {
      updateActiveNote({ tags: [...activeNote.tags, formatted] });
    }
    setNewTagInput('');
  };

  const navItems = [
    { id: 'today', label: 'Hôm nay', icon: Sun },
    { id: 'tasks', label: 'Công việc', icon: CheckSquare },
    { id: 'notes', label: 'Ghi chú', icon: FileText },
    { id: 'calendar', label: 'Lịch trình', icon: Calendar },
  ];

  const top3DoneCount = currentGoals.filter((g) => g.done).length;
  const activeTabIndex = Math.max(0, navItems.findIndex((n) => n.id === activeTab));

  const activeBgPreset = useMemo(
    () => BG_PRESETS.find((p) => p.id === bgPresetId) || BG_PRESETS[0],
    [bgPresetId]
  );

  const glassVars = useMemo(() => {
    const alpha = Math.max(0.08, Math.min(0.88, glassOpacity / 100));
    const cardAlpha = Math.min(0.92, alpha + 0.04);
    const hoverAlpha = Math.min(0.96, alpha + 0.16);
    if (darkMode) {
      return {
        '--glass-bg': `rgba(15, 23, 42, ${alpha.toFixed(2)})`,
        '--glass-card-bg': `rgba(15, 23, 42, ${cardAlpha.toFixed(2)})`,
        '--glass-card-hover': `rgba(30, 41, 59, ${hoverAlpha.toFixed(2)})`,
        '--glass-blur': `${glassBlur}px`,
      };
    }
    return {
      '--glass-bg': `rgba(255, 255, 255, ${alpha.toFixed(2)})`,
      '--glass-card-bg': `rgba(255, 255, 255, ${cardAlpha.toFixed(2)})`,
      '--glass-card-hover': `rgba(255, 255, 255, ${hoverAlpha.toFixed(2)})`,
      '--glass-blur': `${glassBlur}px`,
    };
  }, [glassOpacity, glassBlur, darkMode]);

  const handleUploadBg = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const rawDataUrl = reader.result;
      const img = new window.Image();
      img.onload = () => {
        const encodeScaled = (maxW, maxH, quality) => {
          const ratio = Math.min(1, maxW / img.width, maxH / img.height);
          const targetW = Math.max(1, Math.round(img.width * ratio));
          const targetH = Math.max(1, Math.round(img.height * ratio));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) return rawDataUrl;
          ctx.drawImage(img, 0, 0, targetW, targetH);
          return canvas.toDataURL('image/jpeg', quality);
        };
        let finalUrl = encodeScaled(1920, 1080, 0.84);
        if (finalUrl.length > 1500000) {
          finalUrl = encodeScaled(1440, 900, 0.72);
        }
        setCustomBgUrl(finalUrl);
        setBgPresetId('custom');
        commitPreferencesToServer(
          { bgPresetId: 'custom', customBgUrl: finalUrl },
          { notifyOnError: true }
        );
        showToast('Đã áp dụng & lưu ảnh nền tùy chỉnh!');
      };
      img.onerror = () => {
        setCustomBgUrl(rawDataUrl);
        setBgPresetId('custom');
        commitPreferencesToServer(
          { bgPresetId: 'custom', customBgUrl: rawDataUrl },
          { notifyOnError: true }
        );
        showToast('Đã áp dụng ảnh nền tùy chỉnh!');
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleApplyCustomUrl = (e) => {
    e.preventDefault();
    const url = customUrlInput.trim();
    if (!url) return;
    setCustomBgUrl(url);
    setBgPresetId('custom');
    commitPreferencesToServer(
      { bgPresetId: 'custom', customBgUrl: url },
      { notifyOnError: true }
    );
    showToast('Đã cập nhật & lưu ảnh nền từ liên kết!');
  };

  const completeRemoteAuth = async (
    res,
    {
      remember = rememberAccount,
      fallbackPassword = '',
      toastMessagePrefix = 'Đã đồng bộ MongoDB Atlas',
    } = {}
  ) => {
    const userObj = {
      ...res.user,
      ...(fallbackPassword ? { password: fallbackPassword } : {}),
      remembered: remember,
    };
    setAuthToken(res.token, remember);
    resetWorkspaceForAccount(userObj, { isRemote: true });

    const ws = await api.workspace(selectedDateRef.current).catch(() => null);
    if (ws) {
      applyWorkspacePayload(ws, selectedDateRef.current, {
        replaceAll: true,
        expectedUserId: userObj.id,
      });
    }

    if (remember) {
      const emailKey = (userObj.email || '').toLowerCase();
      setSavedAccounts((prev) => {
        const existsInList = prev.some((a) => (a.email || '').toLowerCase() === emailKey);
        return existsInList
          ? prev.map((a) => ((a.email || '').toLowerCase() === emailKey ? userObj : a))
          : [userObj, ...prev];
      });
      setPersistedUser(userObj);
    } else {
      setPersistedUser(null);
    }
    setSessionUser(userObj);
    setAuthPassword('');
    setAuthError('');
    setGoogleGuideOpen(false);
    showToast(`${toastMessagePrefix}: ${userObj.name}!`);
  };

  const enterLocalAccount = (
    userObj,
    { remember = false, allowStarterDemo = false, toastMsg = '' } = {}
  ) => {
    setAuthToken('', false);
    resetWorkspaceForAccount(userObj, { isRemote: false, useStarterDemo: allowStarterDemo });
    setPersistedUser(remember ? userObj : null);
    setSessionUser(userObj);
    setAuthError('');
    setAuthPassword('');
    if (toastMsg) showToast(toastMsg);
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    const cleanEmail = authEmail.trim().toLowerCase();
    const cleanPass = authPassword.trim();
    const cleanName = authName.trim();

    if (!cleanEmail || !cleanEmail.includes('@')) {
      setAuthError('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }
    if (cleanPass.length < 4) {
      setAuthError('Mật khẩu cần tối thiểu 4 ký tự.');
      return;
    }
    if (authMode === 'register' && cleanName.length < 2) {
      setAuthError('Vui lòng nhập tên hiển thị.');
      return;
    }

    if (dbConnected) {
      setAuthLoading(true);
      setAuthError('');
      try {
        const res =
          authMode === 'login'
            ? await api.login({ email: cleanEmail, password: cleanPass })
            : await api.register({ name: cleanName, email: cleanEmail, password: cleanPass });

        await completeRemoteAuth(res, {
          remember: rememberAccount,
          fallbackPassword: cleanPass,
          toastMessagePrefix: 'Đã đồng bộ MongoDB Atlas',
        });
      } catch (err) {
        setAuthError(err.message || 'Không thể xác thực với máy chủ.');
      } finally {
        setAuthLoading(false);
      }
      return;
    }

    const existing = savedAccounts.find((a) => a.email.toLowerCase() === cleanEmail);

    if (authMode === 'login') {
      const userObj = existing
        ? { ...existing, remembered: rememberAccount }
        : {
          id: `acc-${Date.now()}`,
          name: cleanEmail.split('@')[0],
          email: cleanEmail,
          password: cleanPass,
          role: 'Thành viên',
          avatarBg: 'from-sky-500 to-indigo-600',
          remembered: rememberAccount,
        };

      if (existing && existing.password && existing.password !== cleanPass) {
        setAuthError('Mật khẩu chưa đúng (gợi ý tài khoản mẫu: 123456).');
        return;
      }

      if (rememberAccount) {
        setSavedAccounts((prev) => {
          const existsInList = prev.some((a) => a.email.toLowerCase() === cleanEmail);
          return existsInList
            ? prev.map((a) => (a.email.toLowerCase() === cleanEmail ? userObj : a))
            : [userObj, ...prev];
        });
      }
      enterLocalAccount(userObj, {
        remember: rememberAccount,
        allowStarterDemo: userObj.id === 'acc-nhoi',
        toastMsg: `Chào mừng ${userObj.name} đến với FocusFlow!`,
      });
      return;
    }

    if (existing) {
      setAuthError('Email này đã tồn tại trong tài khoản đã lưu.');
      return;
    }
    const newAccount = {
      id: `acc-${Date.now()}`,
      name: cleanName,
      email: cleanEmail,
      password: cleanPass,
      role: 'Tài khoản cá nhân',
      avatarBg: 'from-emerald-500 to-teal-600',
      remembered: rememberAccount,
    };
    if (rememberAccount) {
      setSavedAccounts((prev) => [newAccount, ...prev]);
    }
    enterLocalAccount(newAccount, {
      remember: rememberAccount,
      allowStarterDemo: false,
      toastMsg: `Đã tạo & lưu tài khoản ${newAccount.name}!`,
    });
  };

  const handleQuickLoginSaved = async (acc) => {
    if (dbConnected) {
      if (acc.authProvider === 'google' && !acc.password) {
        handleGoogleSignInClick();
        return;
      }
      if (!acc.password) {
        setAuthMode('login');
        setAuthEmail(acc.email || '');
        setAuthPassword('');
        setAuthError('Vui lòng nhập mật khẩu để đăng nhập lại tài khoản này.');
        return;
      }
      setAuthLoading(true);
      setAuthError('');
      try {
        const res = await api.login({ email: acc.email, password: acc.password });
        await completeRemoteAuth(res, {
          remember: true,
          fallbackPassword: acc.password,
          toastMessagePrefix: 'Đăng nhập nhanh (MongoDB Atlas)',
        });
        return;
      } catch (err) {
        setAuthError(err.message);
        return;
      } finally {
        setAuthLoading(false);
      }
    }
    const active = { ...acc, remembered: true };
    enterLocalAccount(active, {
      remember: true,
      allowStarterDemo: active.id === 'acc-nhoi',
      toastMsg: `Đăng nhập nhanh: ${acc.name}`,
    });
  };

  const handleRemoveSavedAccount = (e, accId) => {
    e.stopPropagation();
    setSavedAccounts((prev) => prev.filter((a) => a.id !== accId));
    showToast('Đã xóa tài khoản đã lưu');
  };

  const handleGuestLogin = () => {
    const guest = {
      id: 'guest',
      name: 'Bạn',
      email: 'Chế độ Khách',
      role: 'Khách',
      avatarBg: 'from-slate-500 to-slate-700',
      remembered: false,
    };
    enterLocalAccount(guest, {
      remember: false,
      allowStarterDemo: true,
    });
  };

  const handleLogout = () => {
    setAuthToken('', false);
    setPersistedUser(null);
    setSessionUser(null);
    resetWorkspaceForAccount(null, { isRemote: false });
    setMobileMenuOpen(false);
    setAuthPassword('');
    setAuthError('');
    showToast('Đã đăng xuất khỏi FocusFlow');
  };

  const applyAuthenticatedUser = async (res, fallbackPassword = '') => {
    await completeRemoteAuth(res, {
      remember: rememberAccount,
      fallbackPassword,
      toastMessagePrefix: 'Đăng nhập thành công',
    });
  };

  const handleGoogleSignInClick = () => {
    setAuthError('');
    if (!dbConnected) {
      setAuthError('Cần kết nối MongoDB Atlas để đăng nhập bằng Google.');
      return;
    }
    if (!googleConfig.enabled || !googleConfig.clientId) {
      setGoogleGuideOpen((o) => !o);
      return;
    }
    const gOAuth2 = window.google?.accounts?.oauth2;
    if (!gOAuth2) {
      setAuthError('Chưa tải được Google Identity Services. Kiểm tra mạng và thử lại.');
      return;
    }
    setGoogleLoading(true);
    try {
      const client = gOAuth2.initTokenClient({
        client_id: googleConfig.clientId,
        scope: 'openid email profile',
        callback: async (tokenResponse) => {
          if (!tokenResponse || tokenResponse.error || !tokenResponse.access_token) {
            setGoogleLoading(false);
            if (tokenResponse?.error && tokenResponse.error !== 'popup_closed_by_user') {
              setAuthError('Đăng nhập Google không thành công hoặc đã bị hủy.');
            }
            return;
          }
          try {
            const res = await api.googleLogin({ accessToken: tokenResponse.access_token });
            await applyAuthenticatedUser(res);
          } catch (err) {
            setAuthError(err.message || 'Không thể xác thực tài khoản Google.');
          } finally {
            setGoogleLoading(false);
          }
        },
        error_callback: (err) => {
          setGoogleLoading(false);
          const origin = typeof window !== 'undefined' ? window.location.origin : '';
          if (err?.type === 'popup_failed_to_open') {
            setAuthError('Trình duyệt đã chặn cửa sổ popup Google. Hãy cho phép popup cho trang này rồi thử lại.');
            return;
          }
          setAuthError(
            origin
              ? `Cửa sổ đăng nhập Google đã đóng (hoặc domain ${origin} chưa có trong Authorized JavaScript origins trên Google Cloud).`
              : 'Cửa sổ đăng nhập Google đã đóng hoặc bị chặn popup.'
          );
        },
      });
      client.requestAccessToken({ prompt: 'select_account' });
    } catch {
      setGoogleLoading(false);
      setAuthError('Không thể khởi tạo đăng nhập Google.');
    }
  };

  const openProfileModal = () => {
    if (!sessionUser) return;
    setProfileDraft({
      name: sessionUser.name || '',
      role: sessionUser.role || 'Thành viên',
      bio: sessionUser.bio || '',
      avatarBg: sessionUser.avatarBg || 'from-[#0A84FF] to-[#0071E3]',
      avatarUrl: sessionUser.avatarUrl || '',
      currentPassword: '',
      newPassword: '',
    });
    setProfilePasswordOpen(false);
    setProfileError('');
    setProfileOpen(true);
  };

  const handleAvatarFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const img = new window.Image();
      img.onload = () => {
        const size = 240;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const compressed = canvas.toDataURL('image/jpeg', 0.86);
        setProfileDraft((prev) => ({ ...prev, avatarUrl: compressed }));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const cleanName = profileDraft.name.trim();
    if (cleanName.length < 2) {
      setProfileError('Tên hiển thị cần ít nhất 2 ký tự.');
      return;
    }
    const cleanRole = profileDraft.role.trim() || 'Thành viên';
    const cleanBio = profileDraft.bio.trim();
    const cleanAvatarUrl = profileDraft.avatarUrl.trim();
    const newPassword = profileDraft.newPassword;

    if (newPassword && newPassword.length < 4) {
      setProfileError('Mật khẩu mới cần tối thiểu 4 ký tự.');
      return;
    }

    setProfileError('');
    if (isRemoteSyncReady) {
      setProfileSaving(true);
      try {
        const res = await api.updateProfile({
          name: cleanName,
          role: cleanRole,
          bio: cleanBio,
          avatarBg: profileDraft.avatarBg,
          avatarUrl: cleanAvatarUrl,
          ...(newPassword
            ? {
              currentPassword: profileDraft.currentPassword,
              newPassword,
            }
            : {}),
        });
        const updatedUser = {
          ...sessionUser,
          ...(res?.user || {}),
          remembered: sessionUser?.remembered,
        };
        setSessionUser(updatedUser);
        if (sessionUser?.remembered) {
          setPersistedUser(updatedUser);
        }
        const emailKey = (updatedUser.email || '').toLowerCase();
        setSavedAccounts((prev) =>
          prev.map((a) =>
            (a.email || '').toLowerCase() === emailKey || a.id === updatedUser.id
              ? { ...a, ...updatedUser }
              : a
          )
        );
        setProfileOpen(false);
        showToast('Đã cập nhật hồ sơ cá nhân!');
      } catch (err) {
        setProfileError(err.message || 'Không thể lưu hồ sơ.');
      } finally {
        setProfileSaving(false);
      }
      return;
    }

    const updatedLocal = {
      ...sessionUser,
      name: cleanName,
      role: cleanRole,
      bio: cleanBio,
      avatarBg: profileDraft.avatarBg,
      avatarUrl: cleanAvatarUrl,
    };
    setSessionUser(updatedLocal);
    if (sessionUser?.remembered) {
      setPersistedUser(updatedLocal);
    }
    setSavedAccounts((prev) =>
      prev.map((a) =>
        a.id === updatedLocal.id || (a.email && a.email === updatedLocal.email)
          ? { ...a, ...updatedLocal }
          : a
      )
    );
    setProfileOpen(false);
    showToast('Đã cập nhật hồ sơ cá nhân!');
  };

  const rootBgStyle = useMemo(() => {
    if (bgPresetId === 'custom' && customBgUrl) {
      return {
        backgroundImage: `url("${customBgUrl}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      };
    }
    const presetImage = darkMode
      ? activeBgPreset.imageDark
      : activeBgPreset.imageLight;
    if (presetImage) {
      return {
        backgroundImage: presetImage,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      };
    }
    return {
      background: darkMode ? activeBgPreset.darkBg : activeBgPreset.lightBg,
    };
  }, [bgPresetId, customBgUrl, activeBgPreset, darkMode]);

  const activeBlobs = darkMode
    ? activeBgPreset.blobsDark
    : activeBgPreset.blobsLight;

  return (
    <div
      style={glassVars}
      className={`relative min-h-screen lg:h-screen w-full lg:overflow-hidden p-2.5 sm:p-3 ${sessionUser ? 'pb-24 lg:pb-3' : 'pb-3'
        } flex flex-col lg:flex-row gap-3 lg:gap-0 text-slate-900 dark:text-slate-100 transition-colors duration-300`}
    >
      {/* FIXED VIEWPORT BACKGROUND (KHÔNG CUỘN THEO NỘI DUNG) */}
      <div
        aria-hidden="true"
        style={rootBgStyle}
        className="pointer-events-none fixed inset-0 z-0"
      />
      {/* AMBIENT MESH / AURORA BACKGROUND */}
      {bgPresetId !== 'custom' && activeBlobs && (
        <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
          <div
            className="animate-aurora-1 absolute -top-28 -left-20 w-[680px] h-[680px] rounded-full opacity-80 dark:opacity-65"
            style={{
              background: `radial-gradient(circle, ${activeBlobs[0]} 0%, transparent 70%)`,
            }}
          />
          <div
            className="animate-aurora-2 absolute top-1/4 left-1/3 w-[720px] h-[720px] rounded-full opacity-80 dark:opacity-65"
            style={{
              background: `radial-gradient(circle, ${activeBlobs[1]} 0%, transparent 70%)`,
            }}
          />
          <div
            className="animate-aurora-1 absolute -bottom-28 right-0 w-[640px] h-[640px] rounded-full opacity-80 dark:opacity-65"
            style={{
              background: `radial-gradient(circle, ${activeBlobs[2]} 0%, transparent 70%)`,
            }}
          />
          <div
            className="animate-aurora-2 absolute -top-12 right-1/4 w-[500px] h-[500px] rounded-full opacity-70 dark:opacity-55"
            style={{
              background: `radial-gradient(circle, ${activeBlobs[3]} 0%, transparent 70%)`,
            }}
          />
        </div>
      )}
      {bgPresetId === 'custom' && customBgUrl && darkMode && (
        <div className="pointer-events-none fixed inset-0 z-0 bg-slate-950/35" />
      )}

      {/* MÀN HÌNH ĐĂNG NHẬP LIQUID GLASS (KHI CHƯA ĐĂNG NHẬP) */}
      {!sessionUser ? (
        <div className="relative z-10 w-full min-h-[calc(100vh-24px)] lg:h-full lg:overflow-y-auto liquid-scroll flex flex-col items-center justify-center p-2 sm:p-4 lg:p-6">
          {/* Top Floating Controls */}
          <div className="fixed top-4 right-4 z-30 flex items-center gap-2">
            <button
              onClick={() => setAppearanceOpen((o) => !o)}
              className="h-9 px-3.5 rounded-full liquid-panel border border-white/70 dark:border-white/20 text-xs font-semibold flex items-center gap-1.5 apple-press cursor-pointer shadow-[inset_0_1px_1px_rgba(255,255,255,0.7),0_6px_18px_rgba(15,23,42,0.08)]"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Kính & Nền</span>
            </button>
            <button
              onClick={() => setDarkMode((d) => !d)}
              aria-label="Đổi Sáng / Tối"
              className="w-9 h-9 rounded-full liquid-panel border border-white/70 dark:border-white/20 flex items-center justify-center text-slate-700 dark:text-amber-300 apple-press cursor-pointer shadow-[inset_0_1px_1px_rgba(255,255,255,0.7),0_6px_18px_rgba(15,23,42,0.08)]"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          <div
            className={`my-auto w-full max-w-[440px] lg:max-w-[900px] rounded-[32px] ${GLASS_PANEL} overflow-hidden flex flex-col lg:flex-row animate-apple-sheet shadow-[inset_0_1px_1px_rgba(255,255,255,0.75),0_28px_72px_rgba(15,23,42,0.16)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.16),0_32px_80px_rgba(0,0,0,0.55)]`}
          >
            {/* Left Showcase Panel (Desktop) */}
            <div className="hidden lg:flex lg:w-[44%] relative overflow-hidden p-8 flex-col justify-between text-white bg-gradient-to-br from-[#0A84FF]/90 via-indigo-600/90 to-violet-600/85 dark:from-slate-900/90 dark:via-indigo-950/90 dark:to-slate-900/90 border-r border-white/25 dark:border-white/10">
              <div className="pointer-events-none absolute -top-20 -left-16 w-64 h-64 rounded-full bg-cyan-300/30 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-24 -right-12 w-72 h-72 rounded-full bg-fuchsia-400/25 blur-3xl" />

              <div className="relative z-10 flex flex-col gap-6">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2.5">
                    <div className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur-md border border-white/35 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.6),0_10px_24px_rgba(0,0,0,0.15)]">
                      <Layers className="w-5 h-5 text-white" strokeWidth={2} />
                    </div>
                    <div>
                      <div className="text-base font-bold tracking-tight leading-none">
                        FocusFlow
                      </div>
                      <div className="text-[11px] text-white/75 font-medium mt-1">
                        Nhoi Daily Workspace
                      </div>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-white/15 border border-white/25 text-[10.5px] font-semibold backdrop-blur-md">
                    Realtime
                  </span>
                </div>

                <div className="flex flex-col gap-2.5 pt-2">
                  <h2 className="text-[26px] font-bold tracking-[-0.03em] leading-[1.18]">
                    Tổ chức ngày làm việc nhẹ nhàng & tập trung.
                  </h2>
                  <p className="text-[13px] text-white/80 leading-relaxed">
                    Không gian kính lỏng kết hợp công việc, lịch trình time-block, ghi chú và media đồng bộ tức thì.
                  </p>
                </div>

                <div className="flex flex-col gap-2.5 pt-1">
                  {[
                    {
                      icon: Target,
                      title: 'Mục tiêu & Time-blocking',
                      desc: 'Theo dõi việc ưu tiên và khung giờ trực quan',
                    },
                    {
                      icon: FileText,
                      title: 'Ghi chú liên kết công việc',
                      desc: 'Gắn thẻ nhiệm vụ & đồng bộ đa thiết bị qua SSE',
                    },
                    {
                      icon: Music,
                      title: 'Pomodoro & Media Lyrics',
                      desc: 'Giữ nhịp tập trung kèm điều khiển nhạc hệ thống',
                    },
                  ].map((feat) => {
                    const FeatIcon = feat.icon;
                    return (
                      <div
                        key={feat.title}
                        className="flex items-start gap-3 p-3 rounded-2xl bg-white/12 dark:bg-white/[0.06] border border-white/20 dark:border-white/10 backdrop-blur-md"
                      >
                        <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0 mt-0.5">
                          <FeatIcon className="w-4 h-4 text-white" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[12.5px] font-semibold text-white leading-snug">
                            {feat.title}
                          </div>
                          <div className="text-[11px] text-white/75 leading-snug mt-0.5">
                            {feat.desc}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="relative z-10 pt-6 flex items-center justify-between gap-2 text-[11px] text-white/80 border-t border-white/20">
                <div className="inline-flex items-center gap-1.5 font-medium">
                  <span
                    className={`w-2 h-2 rounded-full ${dbConnected ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]' : 'bg-amber-300'
                      }`}
                  />
                  <span>{dbConnected ? 'MongoDB Atlas: Sẵn sàng' : 'Local Mode'}</span>
                </div>
                <span className="font-mono-timer text-white/90">{nowTimeHHMM}</span>
              </div>
            </div>

            {/* Right Auth Form Panel */}
            <div className="flex-1 p-6 sm:p-8 lg:p-9 flex flex-col justify-between gap-5 bg-white/35 dark:bg-slate-950/25">
              <div className="flex flex-col gap-5">
                {/* Mobile Brand Header */}
                <div className="flex lg:hidden items-center justify-center gap-2.5 pt-1">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-b from-[#0A84FF] to-[#0071E3] text-white flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.55),0_10px_24px_rgba(0,113,227,0.3)]">
                    <Layers className="w-5 h-5" strokeWidth={2} />
                  </div>
                  <div className="text-left">
                    <div className="text-base font-bold tracking-tight text-slate-900 dark:text-white leading-none">
                      FocusFlow
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Nhoi Daily Workspace
                    </div>
                  </div>
                </div>

                {/* Segmented Auth Mode Switcher + Title */}
                <div className="flex flex-col gap-3.5">
                  <div className="grid grid-cols-2 p-1 rounded-2xl bg-black/[0.05] dark:bg-white/[0.08] border border-white/50 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('login');
                        setAuthError('');
                      }}
                      className={`py-2 rounded-xl text-[12.5px] font-semibold transition-all cursor-pointer ${authMode === 'login'
                        ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                    >
                      Đăng nhập
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('register');
                        setAuthError('');
                      }}
                      className={`py-2 rounded-xl text-[12.5px] font-semibold transition-all cursor-pointer ${authMode === 'register'
                        ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                    >
                      Tạo tài khoản
                    </button>
                  </div>

                  <div className="text-center lg:text-left">
                    <h1 className="text-[22px] sm:text-[24px] font-bold tracking-[-0.025em] text-slate-900 dark:text-white leading-tight">
                      {authMode === 'login' ? 'Chào mừng trở lại' : 'Bắt đầu với FocusFlow'}
                    </h1>
                    <p className="text-[12.5px] text-slate-600/90 dark:text-slate-300/80 mt-1">
                      {authMode === 'login'
                        ? 'Đăng nhập nhanh để tiếp tục công việc và lịch trình của bạn.'
                        : 'Tạo tài khoản miễn phí để đồng bộ không gian làm việc.'}
                    </p>
                  </div>
                </div>

                {/* Saved Accounts — Quick Switcher */}
                {savedAccounts.length > 0 && authMode === 'login' && (
                  <div className="flex flex-col gap-2">
                    <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-0.5">
                      Đăng nhập nhanh
                    </span>
                    <div className="flex flex-col gap-1.5 max-h-[144px] overflow-y-auto liquid-scroll pr-0.5">
                      {savedAccounts.map((acc) => (
                        <div
                          key={acc.id}
                          onClick={() => handleQuickLoginSaved(acc)}
                          className="group flex items-center justify-between gap-3 px-3 py-2 rounded-2xl bg-white/70 hover:bg-white dark:bg-white/[0.08] dark:hover:bg-white/[0.14] border border-white/80 dark:border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_4px_12px_rgba(15,23,42,0.04)] cursor-pointer transition-all apple-press"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {renderUserAvatar(acc, 'w-8 h-8', 'text-xs')}
                            <div className="min-w-0 text-left">
                              <div className="text-[12.5px] font-semibold tracking-[-0.01em] text-slate-900 dark:text-white truncate">
                                {acc.name}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {acc.email}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => handleRemoveSavedAccount(e, acc.id)}
                              title="Quên tài khoản này"
                              className="opacity-70 lg:opacity-0 lg:group-hover:opacity-100 p-1 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-slate-400 hover:text-rose-500 transition-opacity cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                            <div className="w-7 h-7 rounded-full bg-indigo-500/10 dark:bg-white/10 flex items-center justify-center text-indigo-600 dark:text-slate-200 group-hover:bg-[#0071E3] group-hover:text-white transition-colors">
                              <ArrowRight className="w-3.5 h-3.5" />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Google Sign-In Primary Social Button */}
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={handleGoogleSignInClick}
                    disabled={googleLoading}
                    className="w-full h-11 rounded-2xl bg-white/85 hover:bg-white dark:bg-white/10 dark:hover:bg-white/16 border border-black/[0.08] dark:border-white/20 text-slate-800 dark:text-white text-[13.5px] font-semibold flex items-center justify-center gap-2.5 apple-press cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_14px_rgba(15,23,42,0.05)] disabled:opacity-60 transition-all"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                      />
                    </svg>
                    <span>
                      {googleLoading ? 'Đang mở Google...' : 'Tiếp tục với Google'}
                    </span>
                  </button>

                  <div
                    className="apple-collapse"
                    data-open={googleGuideOpen ? 'true' : 'false'}
                    aria-hidden={!googleGuideOpen}
                  >
                    <div className="apple-collapse-inner">
                      <div className="rounded-2xl bg-amber-500/10 dark:bg-amber-400/10 border border-amber-400/30 p-3 text-[11px] text-slate-700 dark:text-slate-200 flex flex-col gap-1.5 leading-relaxed">
                        <div className="font-bold text-amber-800 dark:text-amber-200">
                          Cấu hình Google Sign-In (.env)
                        </div>
                        <p>
                          Thêm <code className="px-1 py-0.5 rounded bg-black/5 dark:bg-white/10 font-mono-timer text-[10px]">GOOGLE_CLIENT_ID=...</code> vào file <code className="font-mono-timer text-[10px]">.env</code> (Authorized JavaScript Origin: <code className="font-mono-timer text-[10px]">http://localhost:5173</code>) rồi khởi động lại backend.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                    <div className="flex-1 h-px bg-black/[0.08] dark:bg-white/10" />
                    <span>hoặc bằng email</span>
                    <div className="flex-1 h-px bg-black/[0.08] dark:bg-white/10" />
                  </div>
                </div>

                {/* Email & Password Form */}
                <form onSubmit={handleAuthSubmit} className="flex flex-col gap-3">
                  {authMode === 'register' && (
                    <div className="flex items-center gap-2.5 h-11 px-3.5 rounded-2xl bg-white/75 dark:bg-white/[0.08] border border-black/[0.08] dark:border-white/15 focus-within:border-[#0071E3] focus-within:ring-2 focus-within:ring-[#0071E3]/25 transition-all shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
                      <User className="w-4 h-4 text-slate-400 shrink-0" />
                      <input
                        type="text"
                        value={authName}
                        onChange={(e) => setAuthName(e.target.value)}
                        placeholder="Họ và tên"
                        className="flex-1 min-w-0 bg-transparent text-[13.5px] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                      />
                    </div>
                  )}

                  <div className="flex items-center gap-2.5 h-11 px-3.5 rounded-2xl bg-white/75 dark:bg-white/[0.08] border border-black/[0.08] dark:border-white/15 focus-within:border-[#0071E3] focus-within:ring-2 focus-within:ring-[#0071E3]/25 transition-all shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
                    <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                    <input
                      type="email"
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      placeholder="Email hoặc tài khoản FocusFlow"
                      className="flex-1 min-w-0 bg-transparent text-[13.5px] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-2.5 h-11 px-3.5 rounded-2xl bg-white/75 dark:bg-white/[0.08] border border-black/[0.08] dark:border-white/15 focus-within:border-[#0071E3] focus-within:ring-2 focus-within:ring-[#0071E3]/25 transition-all shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
                    <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      placeholder="Mật khẩu (mẫu: 123456)"
                      className="flex-1 min-w-0 bg-transparent text-[13.5px] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {authError && (
                    <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 px-3 py-2 text-[12px] font-medium text-rose-600 dark:text-rose-300 text-center">
                      {authError}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => setRememberAccount((r) => !r)}
                      className="flex items-center gap-2 py-0.5 cursor-pointer select-none"
                    >
                      <span
                        className={`w-4 h-4 rounded-[5px] border flex items-center justify-center transition-all ${rememberAccount
                          ? 'bg-[#0071E3] border-[#0071E3] text-white shadow-xs'
                          : 'bg-white/60 dark:bg-white/10 border-slate-300 dark:border-white/25'
                          }`}
                      >
                        {rememberAccount && <Check className="w-3 h-3" strokeWidth={2.5} />}
                      </span>
                      <span className="text-[12.5px] font-medium text-slate-700 dark:text-slate-200">
                        Lưu tài khoản trên thiết bị
                      </span>
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full h-11 mt-1 rounded-2xl bg-gradient-to-r from-[#0A84FF] to-[#4F46E5] hover:brightness-105 disabled:opacity-60 text-white text-[14px] font-semibold tracking-[-0.01em] flex items-center justify-center gap-2 apple-press cursor-pointer shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_10px_24px_rgba(37,99,235,0.3)] transition-all"
                  >
                    <span>
                      {authLoading
                        ? 'Đang kết nối...'
                        : authMode === 'login'
                          ? 'Đăng nhập ngay'
                          : 'Tạo tài khoản'}
                    </span>
                    {!authLoading && <ArrowRight className="w-4 h-4" />}
                  </button>
                </form>
              </div>

              {/* Footer Guest & Mobile DB Status */}
              <div className="flex flex-col items-center gap-2 pt-2 border-t border-black/[0.06] dark:border-white/10 text-center">
                <button
                  type="button"
                  onClick={handleGuestLogin}
                  className="text-[12.5px] font-medium text-slate-600 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-white transition-colors cursor-pointer"
                >
                  Trải nghiệm nhanh với chế độ Khách →
                </button>
                <div className="inline-flex lg:hidden items-center gap-1.5 text-[10.5px] text-slate-500 dark:text-slate-400">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${dbConnected ? 'bg-emerald-500' : 'bg-amber-400'
                      }`}
                  />
                  <span>
                    {dbConnected
                      ? 'MongoDB Atlas: Đã kết nối'
                      : 'Local Mode (chưa kết nối Atlas)'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
      <>

          {/* MOBILE WEB HEADER (< lg) — APPLE FLOATING GLASS BAR */}
          <div className={`relative z-20 lg:hidden rounded-full ${GLASS_PANEL} px-2.5 py-2 flex items-center justify-between gap-2 min-w-0`}>
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <button
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Mở menu"
                className="w-9 h-9 shrink-0 rounded-full bg-white/60 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.7)] cursor-pointer transition-all active:scale-95"
              >
                <Menu className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={openProfileModal}
                title="Tùy chỉnh hồ sơ cá nhân"
                className="flex items-center gap-2 min-w-0 text-left rounded-full py-0.5 pr-2 hover:bg-white/40 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                {renderUserAvatar(sessionUser, 'w-7 h-7', 'text-xs')}
                <div className="min-w-0">
                  <div className="text-[13px] font-bold tracking-tight text-slate-900 dark:text-white truncate">
                    {sessionUser?.name}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate leading-none">
                    {sessionUser?.role || (sessionUser?.remembered ? 'Đã lưu' : sessionUser?.email)}
                  </div>
                </div>
              </button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Tìm kiếm nhanh"
                title="Tìm kiếm nhanh"
                className="w-9 h-9 rounded-full bg-white/60 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 text-slate-700 dark:text-slate-200 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.7)] cursor-pointer transition-transform active:scale-95"
              >
                <Search className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setAppearanceOpen((o) => !o)}
                title="Tùy chỉnh Kính & Nền"
                aria-label="Tùy chỉnh Kính & Nền"
                className={`h-9 w-9 sm:w-auto sm:px-3 rounded-full border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-95 ${appearanceOpen
                  ? 'bg-indigo-600/90 text-white border-indigo-400 shadow-sm'
                  : 'bg-white/60 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border-white/70 dark:border-white/20 shadow-[inset_0_1px_1px_rgba(255,255,255,0.7)]'
                  }`}
              >
                <SlidersHorizontal className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                <span className="hidden sm:inline">Kính & Nền</span>
              </button>
              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                aria-label="Đổi Sáng / Tối"
                className="w-9 h-9 rounded-full bg-white/60 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 text-slate-700 dark:text-amber-300 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.7)] cursor-pointer transition-transform active:scale-95"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* BACKDROP FOR MOBILE DRAWER */}
          {mobileMenuOpen && (
            <div
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 z-40 bg-slate-950/35 backdrop-blur-xs lg:hidden animate-apple-backdrop"
            />
          )}

          {/* CỘT 1: SIDEBAR KÍNH NỔI */}
          <aside
            style={
              isDesktopLg && !sidebarCollapsed && !mobileMenuOpen
                ? { width: `${sidebarWidth}px` }
                : undefined
            }
            className={`${mobileMenuOpen
              ? 'fixed inset-y-3 left-3 z-50 w-[260px] flex animate-apple-drawer'
              : 'hidden lg:flex relative z-10'
              } ${sidebarCollapsed ? 'lg:w-[76px] lg:mr-3' : ''} shrink-0 lg:h-full rounded-2xl ${GLASS_PANEL} p-2 flex-col overflow-hidden ${resizingPanel ? '' : 'transition-[width] duration-400 ease-[cubic-bezier(0.22,1.15,0.36,1)]'
              }`}
          >
            <div
              className={`liquid-scroll flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden flex flex-col justify-between gap-2.5 py-1 ${sidebarCollapsed && !mobileMenuOpen ? 'px-1' : 'px-2'
                }`}
            >
              <div className="flex flex-col gap-3 min-w-0">
                {/* Tài khoản người dùng gọn gàng thay thế khối Logo */}
                {!sidebarCollapsed || mobileMenuOpen ? (
                  <div className="rounded-2xl bg-white/55 dark:bg-white/10 border border-white/70 dark:border-white/15 px-2 py-2 flex flex-wrap items-center justify-between gap-1.5 min-w-0 shadow-[inset_0_1px_1px_rgba(255,255,255,0.65)]">
                    <button
                      type="button"
                      onClick={openProfileModal}
                      title="Tùy chỉnh hồ sơ cá nhân"
                      aria-label="Mở hồ sơ cá nhân"
                      className="group flex items-center gap-2 min-w-0 flex-1 text-left rounded-xl p-0.5 hover:bg-white/50 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      {renderUserAvatar(sessionUser, 'w-8 h-8', 'text-xs')}
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate flex items-center gap-1">
                          <span className="truncate">{sessionUser?.name}</span>
                          <Pencil className="w-2.5 h-2.5 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          {sessionUser?.role || (sessionUser?.remembered ? 'Đã lưu tài khoản' : sessionUser?.email)}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={handleLogout}
                        title="Đăng xuất / Đổi tài khoản"
                        aria-label="Đăng xuất / Đổi tài khoản"
                        className="p-1.5 rounded-xl hover:bg-rose-500/15 text-slate-500 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-400 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (mobileMenuOpen) setMobileMenuOpen(false);
                          else setSidebarCollapsed(true);
                        }}
                        title={mobileMenuOpen ? 'Đóng menu' : 'Thu gọn sidebar'}
                        aria-label={mobileMenuOpen ? 'Đóng menu' : 'Thu gọn sidebar'}
                        className="p-1.5 rounded-xl hover:bg-white/60 dark:hover:bg-white/15 text-slate-500 dark:text-slate-300 transition-colors cursor-pointer"
                      >
                        {mobileMenuOpen ? <X className="w-3.5 h-3.5" /> : <PanelLeftClose className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-1.5">
                    <button
                      type="button"
                      onClick={openProfileModal}
                      title={`${sessionUser?.name} — Tùy chỉnh hồ sơ`}
                      className="cursor-pointer rounded-full apple-press"
                    >
                      {renderUserAvatar(sessionUser, 'w-9 h-9', 'text-xs')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSidebarCollapsed(false)}
                      title="Mở rộng sidebar"
                      aria-label="Mở rộng sidebar"
                      className="p-2 rounded-xl hover:bg-white/60 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                    >
                      <PanelLeftOpen className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      title="Đăng xuất / Đổi tài khoản"
                      aria-label="Đăng xuất / Đổi tài khoản"
                      className="p-2 rounded-xl hover:bg-rose-500/15 text-slate-500 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-400 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                    </button>
                  </div>
                )}

                    {/* Main Menu with Apple Sliding Glass Pill */}
                    <nav className="relative flex flex-col gap-1">
                      {(!sidebarCollapsed || mobileMenuOpen) && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-0 top-0 h-[38px] rounded-xl bg-white/75 dark:bg-white/15 shadow-sm border border-white/85 dark:border-white/25 apple-spring-slide"
                          style={{ transform: `translateY(${activeTabIndex * 42}px)` }}
                        />
                      )}
                      {navItems.map((item) => {
                        const Icon = item.icon;
                        const isActive = activeTab === item.id;
                        return (
                          <button
                            key={item.id}
                            onClick={() => {
                              handleSwitchTab(item.id);
                              setMobileMenuOpen(false);
                            }}
                            title={item.label}
                            className={`relative z-10 h-[38px] flex items-center ${sidebarCollapsed && !mobileMenuOpen ? 'justify-center px-2' : 'px-3'
                              } rounded-xl text-[13px] apple-press cursor-pointer ${isActive
                                ? sidebarCollapsed && !mobileMenuOpen
                                  ? 'bg-white/75 dark:bg-white/15 shadow-sm border border-white/80 dark:border-white/25 text-indigo-700 dark:text-white font-semibold'
                                  : 'text-indigo-700 dark:text-white font-semibold'
                                : 'text-slate-700 dark:text-slate-300 hover:bg-white/35 dark:hover:bg-white/10 font-medium'
                              }`}
                          >
                            <Icon className="w-4 h-4 shrink-0" />
                            {(!sidebarCollapsed || mobileMenuOpen) && (
                              <span className="ml-2.5 truncate">{item.label}</span>
                            )}
                          </button>
                        );
                      })}
                    </nav>

                    {/* Projects List */}
                    <div className="flex flex-col gap-1.5">
                      {!sidebarCollapsed && (
                        <div className="flex items-center justify-between px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          <span>Dự án</span>
                          {selectedProject !== 'all' && (
                            <button
                              onClick={() => setSelectedProject('all')}
                              className="text-[10px] font-semibold normal-case text-indigo-600 dark:text-indigo-300 hover:underline cursor-pointer"
                            >
                              Tất cả
                            </button>
                          )}
                        </div>
                      )}
                      <div className="flex flex-col gap-1">
                        {PROJECTS.map((proj) => {
                          const isSelected = selectedProject === proj.id;
                          return (
                            <button
                              key={proj.id}
                              onClick={() =>
                                setSelectedProject((cur) => (cur === proj.id ? 'all' : proj.id))
                              }
                              title={`Lọc dự án: ${proj.name}`}
                              className={`flex items-center ${sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-3'
                                } py-2 rounded-xl text-[13px] transition-all duration-200 cursor-pointer ${isSelected
                                  ? 'bg-white/70 dark:bg-white/15 border border-white/75 dark:border-white/20 text-slate-900 dark:text-white font-semibold shadow-sm'
                                  : 'text-slate-700 dark:text-slate-300 hover:bg-white/40 dark:hover:bg-white/10 border border-transparent font-medium'
                                }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${proj.dotClass}`} />
                                {!sidebarCollapsed && <span className="truncate">{proj.name}</span>}
                              </div>
                              {!sidebarCollapsed && (
                                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                                  {projectTaskCounts[proj.id]}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

          {/* Pomodoro Focus Timer Capsule Widget */}
                <div className="flex flex-col gap-2.5 min-w-0 shrink-0">
                  {!sidebarCollapsed || mobileMenuOpen ? (
                    <div className="rounded-2xl bg-white/55 dark:bg-white/10 border border-white/70 dark:border-white/20 shadow-[inset_0_1px_1px_rgba(255,255,255,0.75),0_8px_24px_rgba(0,0,0,0.06)] p-3 flex flex-col gap-2 min-w-0 w-full overflow-hidden">
                      <div className="flex items-center justify-between gap-1.5 min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 shadow-[0_0_8px_rgba(244,63,94,0.85)] ${timerRunning ? 'bg-rose-500 animate-pulse' : 'bg-rose-400'
                              }`}
                          />
                          <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate">
                            Pomodoro Focus
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setPomodoroCustomInput(String(pomodoroMinutes));
                              setPomodoroEditOpen((o) => !o);
                            }}
                            title="Đặt thời gian tập trung"
                            className={`px-1.5 py-0.5 rounded-lg text-[10px] font-semibold flex items-center gap-1 border transition-colors cursor-pointer ${pomodoroEditOpen
                              ? 'bg-indigo-600 text-white border-indigo-500'
                              : 'bg-white/60 hover:bg-white/90 dark:bg-white/10 dark:hover:bg-white/20 border-white/65 dark:border-white/15 text-slate-600 dark:text-slate-300'
                              }`}
                          >
                            <Clock className="w-2.5 h-2.5 shrink-0" />
                            <span>Set</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setTimerRunning(false);
                              setSecondsLeft(pomodoroMinutes * 60);
                            }}
                            title={`Đặt lại ${String(pomodoroMinutes).padStart(2, '0')}:00`}
                            className="p-1 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {pomodoroEditOpen ? (
                        <div key="pomo-edit" className="flex flex-col gap-2 min-w-0 w-full animate-apple-sheet">
                          <div className="grid grid-cols-2 gap-1.5 min-w-0">
                            {[15, 25, 45, 60].map((mins) => (
                              <button
                                type="button"
                                key={mins}
                                onClick={() => applyPomodoroDuration(mins)}
                                className={`py-1.5 px-1.5 rounded-xl text-[11px] font-semibold border cursor-pointer transition-all text-center apple-press ${pomodoroMinutes === mins
                                  ? 'bg-indigo-600 text-white border-indigo-500 shadow-xs'
                                  : 'bg-white/60 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border-white/65 dark:border-white/15 text-slate-700 dark:text-slate-200'
                                  }`}
                              >
                                {mins} phút
                              </button>
                            ))}
                          </div>
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              applyPomodoroDuration(pomodoroCustomInput);
                            }}
                            className="flex items-center gap-1.5 min-w-0 w-full"
                          >
                            <input
                              type="number"
                              min={1}
                              max={180}
                              value={pomodoroCustomInput}
                              onChange={(e) => setPomodoroCustomInput(e.target.value)}
                              placeholder="Phút..."
                              aria-label="Số phút Pomodoro"
                              className="w-0 flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-white/80 dark:bg-white/10 border border-white/75 dark:border-white/20 text-xs font-mono-timer text-slate-900 dark:text-white focus:outline-none focus:border-indigo-400 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            />
                            <button
                              type="submit"
                              className="px-3 py-1.5 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[11px] font-semibold cursor-pointer shrink-0 apple-press"
                            >
                              Đặt
                            </button>
                          </form>
                          <button
                            type="button"
                            onClick={() => setPomodoroEditOpen(false)}
                            className="w-full py-1.5 px-3 rounded-full bg-white/60 hover:bg-white/90 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/15 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer apple-press"
                          >
                            Quay lại đồng hồ
                          </button>
                        </div>
                      ) : (
                        <div key="pomo-timer" className="flex flex-col gap-2 min-w-0 w-full animate-apple-tab">
                          <button
                            type="button"
                            onClick={() => {
                              setPomodoroCustomInput(String(pomodoroMinutes));
                              setPomodoroEditOpen(true);
                            }}
                            title="Bấm để chỉnh thời gian"
                            className="text-left font-mono-timer text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors cursor-pointer truncate"
                          >
                            {formattedTime}
                          </button>

                          <div className="h-1 w-full rounded-full bg-white/45 dark:bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-rose-500 transition-all duration-300"
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.max(
                                    0,
                                    ((pomodoroMinutes * 60 - secondsLeft) /
                                      Math.max(1, pomodoroMinutes * 60)) *
                                    100
                                  )
                                )}%`,
                              }}
                            />
                          </div>

                          <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                            {timerRunning
                              ? 'Đang tập trung...'
                              : `Phiên kính lỏng · ${pomodoroMinutes} phút`}
                          </p>

                          <button
                            onClick={() => setTimerRunning((r) => !r)}
                            className={`w-full py-2 px-3 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer apple-press shadow-[inset_0_1px_1px_rgba(255,255,255,0.5),0_4px_14px_rgba(79,70,229,0.28)] ${timerRunning
                              ? 'bg-amber-500/90 hover:bg-amber-500 text-white'
                              : 'bg-indigo-600/90 hover:bg-indigo-600 text-white'
                              }`}
                          >
                            {timerRunning ? (
                              <>
                                <Pause className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">Tạm dừng</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">Bắt đầu</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <button
                      onClick={() => setTimerRunning((r) => !r)}
                      title={`Pomodoro ${formattedTime}`}
                      className="w-full py-2.5 rounded-full bg-indigo-600/90 hover:bg-indigo-600 text-white flex flex-col items-center gap-0.5 text-[10px] font-mono-timer font-bold cursor-pointer shadow-md"
                    >
                      {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{formattedTime.slice(0, 2)}m</span>
                    </button>
                  )}
                </div>
              </div>
          </aside>

          {/* THANH KÉO THẢ ĐỘ RỘNG SIDEBAR ↔ KHU VỰC CHÍNH */}
          {!sidebarCollapsed && (
            <div
              role="separator"
              aria-orientation="vertical"
              title="Kéo thả để chỉnh độ rộng Sidebar (nhấn đúp để đặt lại)"
              onPointerDown={(e) => startResize('sidebar', e)}
              onDoubleClick={() => resetPanelWidth('sidebar')}
              className="hidden lg:flex w-3 shrink-0 items-center justify-center cursor-col-resize group select-none z-20"
            >
              <span
                className={`w-1 rounded-full transition-all duration-200 ${resizingPanel === 'sidebar'
                  ? 'h-20 bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.75)]'
                  : 'h-10 bg-slate-400/35 dark:bg-white/20 group-hover:h-16 group-hover:bg-indigo-500/80'
                  }`}
              />
            </div>
          )}

          {/* CỘT 2: KHU VỰC LÀM VIỆC CHÍNH KÍNH LỎNG */}
          <main
            className={`relative z-10 flex-1 lg:h-full rounded-2xl ${GLASS_PANEL} ${activeTab === 'calendar' ? 'hidden lg:flex' : 'flex'
              } flex-col min-w-0 lg:overflow-hidden`}
          >
            {/* Header */}
            <header className="shrink-0 px-4 sm:px-7 pt-4 sm:pt-5 pb-3.5 sm:pb-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/50 dark:border-white/10">
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white truncate">
                  {activeTab === 'notes'
                    ? 'Ghi chú & Ý tưởng'
                    : activeTab === 'tasks'
                      ? 'Tất cả công việc'
                      : activeTab === 'calendar'
                        ? 'Tổng quan Lịch trình'
                        : greetingText}
                </h1>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1">
                  <span>
                    {activeTab === 'today' && !isSelectedToday
                      ? formatTaskDateMilestone(selectedDate, systemTodayKey).title
                      : currentDateLabel}
                  </span>
                  <span>·</span>
                  <span className="text-indigo-700 dark:text-indigo-300 font-semibold">
                    {remainingTaskCount} việc còn lại
                  </span>
                  {activeTab === 'today' && !isSelectedToday && (
                    <button
                      type="button"
                      onClick={() => setSelectedDate(systemTodayKey)}
                      className="px-2 py-0.5 rounded-full bg-[#0071E3] text-white text-[10px] font-semibold cursor-pointer"
                    >
                      Về hôm nay
                    </button>
                  )}
                  {selectedProject !== 'all' && (
                    <span className="ml-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/60 dark:bg-white/15 border border-white/70 dark:border-white/20 text-slate-800 dark:text-white text-[11px]">
                      Dự án: {projectMap[selectedProject]?.name}
                      <button
                        onClick={() => setSelectedProject('all')}
                        className="hover:text-rose-500 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                </p>
              </div>

              <div className="hidden lg:flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  className="w-44 xl:w-52 shrink-0 h-9 flex items-center justify-between px-3.5 rounded-full backdrop-blur-xl bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/15 border border-white/70 dark:border-white/20 shadow-[inset_0_1px_1px_rgba(255,255,255,0.6)] text-xs text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2 truncate">
                    <Search className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Tìm kiếm nhanh...</span>
                  </span>
                  <kbd className="font-mono-timer text-[10px] px-1.5 py-0.5 rounded-full bg-white/70 dark:bg-white/15 text-slate-700 dark:text-slate-200 border border-white/60 dark:border-white/15 shrink-0">
                    ⌘K
                  </kbd>
                </button>

                <button
                  type="button"
                  onClick={() => setAppearanceOpen((o) => !o)}
                  title="Tùy chỉnh độ trong suốt kính & đổi nền"
                  className={`h-9 flex items-center gap-1.5 px-3.5 rounded-full backdrop-blur-xl border text-xs font-semibold transition-colors cursor-pointer shadow-[inset_0_1px_1px_rgba(255,255,255,0.6)] ${appearanceOpen
                      ? 'bg-indigo-600/90 text-white border-indigo-400/70'
                      : 'bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/15 border-white/70 dark:border-white/20 text-slate-700 dark:text-slate-200'
                    }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Kính & Nền</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDarkMode((d) => !d)}
                  title={darkMode ? 'Chuyển sang Light Mode' : 'Chuyển sang Dark Mode'}
                  aria-label="Đổi Sáng / Tối"
                  className="w-9 h-9 rounded-full backdrop-blur-xl bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/15 border border-white/70 dark:border-white/20 text-slate-700 dark:text-amber-300 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.6)] transition-transform active:scale-95 cursor-pointer"
                >
                  {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>
              </div>
          </header>

          {/* Main Scroll Area */}
          <div
            ref={mainScrollRef}
            className="liquid-scroll flex-1 overflow-y-auto px-4 sm:px-7 py-4 sm:py-5"
          >
            <div
              key={activeTab}
              className={`h-full ${tabTransitionDir > 0
                  ? 'animate-apple-page-next'
                  : tabTransitionDir < 0
                    ? 'animate-apple-page-prev'
                    : 'animate-apple-tab'
                }`}
            >
              {/* TODAY / TASKS VIEW */}
              {(activeTab === 'today' || activeTab === 'tasks') && (
                <div className="flex flex-col gap-5 w-full">
                  {activeTab === 'today' && (
                    <section className="flex flex-col gap-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Target className="w-4 h-4 text-indigo-600 dark:text-indigo-300" />
                          <h2 className="text-[13px] font-bold text-slate-900 dark:text-white">
                            Mục tiêu trọng tâm
                          </h2>
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/65 dark:bg-white/10 border border-white/75 dark:border-white/15 text-[11px] font-mono-timer font-semibold text-slate-700 dark:text-slate-200">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                            <span>{nowTimeFull}</span>
                            <span className="text-slate-400">·</span>
                            <span className="font-sans text-[10px] text-emerald-700 dark:text-emerald-300">
                              {sseConnected ? 'Realtime' : isSelectedToday ? 'Hôm nay' : formatShortDateVi(selectedDate)}
                            </span>
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                            {top3DoneCount} / {currentGoals.length} hoàn thành
                          </span>
                          {currentGoals.length > 0 && (
                            <button
                              type="button"
                              onClick={openNewGoalModal}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 transition-colors apple-press cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              Thêm mục tiêu
                            </button>
                          )}
                        </div>
                      </div>

                      {currentGoals.length > 0 && (
                        <div className="h-1.5 w-full rounded-full bg-white/45 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-500 transition-all duration-500"
                            style={{
                              width: `${Math.round((top3DoneCount / currentGoals.length) * 100)}%`,
                            }}
                          />
                        </div>
                      )}

                      {currentGoals.length === 0 ? (
                        <div
                          className={`rounded-2xl p-5 liquid-card border border-dashed border-white/75 dark:border-white/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3`}
                        >
                          <div>
                            <p className="text-[13px] font-semibold text-slate-900 dark:text-white">
                              Chưa có mục tiêu trọng tâm cho {isSelectedToday ? 'hôm nay' : formatShortDateVi(selectedDate)}
                            </p>
                            <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                              Đặt 1–3 mục tiêu quan trọng nhất để theo dõi tiến độ theo thời gian thực.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={openNewGoalModal}
                            className="px-3.5 py-1.5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold flex items-center gap-1.5 apple-press cursor-pointer shrink-0 shadow-sm"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Tạo mục tiêu
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
                          {currentGoals.map((goal) => {
                            const proj = projectMap[goal.projectId] || PROJECTS[1];
                            return (
                              <div
                                key={goal.id}
                                onClick={() => toggleGoal(goal.id)}
                                className={`group min-w-0 rounded-2xl p-4 liquid-card border transition-all duration-300 hover:-translate-y-0.5 cursor-pointer flex flex-col justify-between gap-3 ${goal.done
                                  ? 'border-white/50 dark:border-white/10 opacity-75 shadow-[inset_0_1px_1px_rgba(255,255,255,0.45)]'
                                  : TOP3_GLOW[goal.priority] || TOP3_GLOW['Trung bình']
                                  }`}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                                  <span
                                    className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full max-w-full break-words [overflow-wrap:anywhere] ${proj.badgeClass}`}
                                  >
                                    {goal.label}
                                  </span>
                                  <div className="flex items-center gap-1 shrink-0 ml-auto">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openEditGoalModal(goal);
                                      }}
                                      title="Chỉnh sửa mục tiêu"
                                      className="opacity-80 sm:opacity-0 sm:group-hover:opacity-100 p-1 rounded-lg hover:bg-white/60 dark:hover:bg-white/15 text-slate-500 hover:text-indigo-600 transition-opacity cursor-pointer"
                                    >
                                      <Pencil className="w-3 h-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleDeleteGoal(goal.id, goal.date || selectedDate);
                                      }}
                                      title="Xóa mục tiêu"
                                      className="opacity-80 sm:opacity-0 sm:group-hover:opacity-100 p-1 rounded-lg hover:bg-rose-500/15 text-slate-500 hover:text-rose-500 transition-opacity cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                    <div
                                      className={`w-5 h-5 rounded-full border flex items-center justify-center transition-all ml-0.5 ${goal.done
                                        ? 'bg-emerald-500 border-emerald-400 text-white shadow-[0_0_10px_rgba(16,185,129,0.5)] animate-apple-pop'
                                        : 'border-white/80 dark:border-white/30 bg-white/40 dark:bg-white/5 group-hover:border-indigo-400'
                                        }`}
                                    >
                                      {goal.done && <Check className="w-3 h-3" />}
                                    </div>
                                  </div>
                                </div>

                                <p
                                  className={`text-[13px] font-semibold leading-snug break-words [overflow-wrap:anywhere] ${goal.done
                                    ? 'line-through text-slate-500 dark:text-slate-400'
                                    : 'text-slate-900 dark:text-white'
                                    }`}
                                >
                                  {goal.title}
                                </p>

                                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 font-medium min-w-0">
                                  <span className={`w-2 h-2 rounded-full shrink-0 ${proj.dotClass}`} />
                                  <span className="shrink-0">{proj.name}</span>
                                  <span>·</span>
                                  <span className="break-words [overflow-wrap:anywhere] min-w-0">
                                    {goal.done ? 'Đã hoàn thành' : goal.timeHint || 'Hôm nay'}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  )}

                  {/* Quick Add Task — Liquid Glass Input Bar */}
                  <form
                    onSubmit={handleAddTask}
                    className="flex flex-wrap sm:flex-nowrap items-center gap-2 p-2.5 pl-3.5 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-slate-900/50 border border-white/70 dark:border-white/20 shadow-[inset_0_1px_1px_rgba(255,255,255,0.7),0_8px_24px_rgba(0,0,0,0.05)] focus-within:bg-white/75 dark:focus-within:bg-slate-900/70 transition-all"
                  >
                    <div className="flex items-center gap-2.5 w-full sm:w-auto sm:flex-1 min-w-0">
                      <PlusCircle className="w-4 h-4 text-indigo-600 dark:text-indigo-300 shrink-0" />
                      <input
                        type="text"
                        value={quickTaskText}
                        onChange={(e) => setQuickTaskText(e.target.value)}
                        placeholder={`Thêm nhanh công việc cho ${formatTaskDateMilestone(selectedDate, systemTodayKey).short}... (Enter để lưu)`}
                        className="flex-1 min-w-0 bg-transparent text-[13px] text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-[1fr_1fr_auto] sm:flex items-center justify-end gap-2 w-full sm:w-auto shrink-0">
                      <select
                        value={quickTaskProject}
                        onChange={(e) => setQuickTaskProject(e.target.value)}
                        className="h-9 sm:h-auto text-[11.5px] sm:text-[11px] font-medium px-2.5 py-1.5 rounded-xl bg-white/60 dark:bg-white/10 border border-white/60 dark:border-white/15 text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer min-w-0"
                      >
                        {PROJECTS.map((p) => (
                          <option key={p.id} value={p.id} className="bg-white dark:bg-slate-900">
                            {p.name}
                          </option>
                        ))}
                      </select>
                      <select
                        value={quickTaskPriority}
                        onChange={(e) => setQuickTaskPriority(e.target.value)}
                        className="h-9 sm:h-auto text-[11.5px] sm:text-[11px] font-medium px-2.5 py-1.5 rounded-xl bg-white/60 dark:bg-white/10 border border-white/60 dark:border-white/15 text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer min-w-0"
                      >
                        <option value="Cao" className="bg-white dark:bg-slate-900">
                          Ưu tiên: Cao
                        </option>
                        <option value="Trung bình" className="bg-white dark:bg-slate-900">
                          Ưu tiên: TB
                        </option>
                        <option value="Thấp" className="bg-white dark:bg-slate-900">
                          Ưu tiên: Thấp
                        </option>
                      </select>
                      <button
                        type="submit"
                        className="h-9 sm:h-auto px-4 py-1.5 rounded-xl bg-indigo-600/90 hover:bg-indigo-600 text-white text-xs font-semibold apple-press cursor-pointer shrink-0 shadow-[inset_0_1px_1px_rgba(255,255,255,0.4)]"
                      >
                        Thêm
                      </button>
                    </div>
                  </form>

                  {/* Task List */}
                  <section className="flex flex-col gap-3">
                    <div className="flex flex-col gap-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <h2 className="text-[13px] font-bold text-slate-900 dark:text-white truncate">
                            Danh sách công việc ({filteredTasks.length})
                          </h2>
                          <button
                            type="button"
                            onClick={openCreateTaskModal}
                            className="h-7 px-2.5 rounded-full bg-white/65 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/15 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 flex items-center gap-1 apple-press cursor-pointer shrink-0"
                          >
                            <Plus className="w-3 h-3" />
                            Chi tiết
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <div className="inline-flex sm:hidden items-center p-0.5 rounded-full bg-white/50 dark:bg-white/10 border border-white/65 dark:border-white/15">
                            <button
                              type="button"
                              onClick={() => setTaskViewMode('list')}
                              title="Hiển thị dạng danh sách"
                              aria-label="Hiển thị dạng danh sách"
                              aria-pressed={taskViewMode !== 'cards'}
                              className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                                taskViewMode !== 'cards'
                                  ? 'bg-white/90 dark:bg-white/20 text-indigo-700 dark:text-white shadow-xs'
                                  : 'text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              <ListChecks className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setTaskViewMode('cards')}
                              title="Hiển thị dạng thẻ"
                              aria-label="Hiển thị dạng thẻ"
                              aria-pressed={taskViewMode === 'cards'}
                              className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                                taskViewMode === 'cards'
                                  ? 'bg-white/90 dark:bg-white/20 text-indigo-700 dark:text-white shadow-xs'
                                  : 'text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              <LayoutGrid className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="hidden sm:inline-flex items-center p-0.5 rounded-full bg-white/50 dark:bg-white/10 border border-white/65 dark:border-white/15">
                            <button
                              type="button"
                              onClick={() => setTaskViewMode('list')}
                              title="Hiển thị dạng danh sách"
                              aria-label="Hiển thị dạng danh sách"
                              aria-pressed={taskViewMode !== 'cards'}
                              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                                taskViewMode !== 'cards'
                                  ? 'bg-white/90 dark:bg-white/20 text-indigo-700 dark:text-white shadow-xs'
                                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                              }`}
                            >
                              <ListChecks className="w-3 h-3" />
                              <span>Danh sách</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setTaskViewMode('cards')}
                              title="Hiển thị dạng thẻ"
                              aria-label="Hiển thị dạng thẻ"
                              aria-pressed={taskViewMode === 'cards'}
                              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                                taskViewMode === 'cards'
                                  ? 'bg-white/90 dark:bg-white/20 text-indigo-700 dark:text-white shadow-xs'
                                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                              }`}
                            >
                              <LayoutGrid className="w-3 h-3" />
                              <span>Dạng thẻ</span>
                            </button>
                          </div>

                          <div className="hidden lg:inline-flex items-center p-0.5 rounded-full bg-white/50 dark:bg-white/10 border border-white/65 dark:border-white/15">
                            <button
                              type="button"
                              onClick={() => setTaskDateScope('selected')}
                              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${taskDateScope === 'selected'
                                  ? 'bg-indigo-600 text-white shadow-xs'
                                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                }`}
                            >
                              {formatTaskDateMilestone(selectedDate, systemTodayKey).short}
                            </button>
                            <button
                              type="button"
                              onClick={() => setTaskDateScope('all')}
                              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${taskDateScope === 'all'
                                  ? 'bg-indigo-600 text-white shadow-xs'
                                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                }`}
                            >
                              Tất cả ngày
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 overflow-x-auto liquid-scroll pb-0.5 sm:pb-0 sm:flex-wrap">
                        <div className="inline-flex lg:hidden items-center p-0.5 rounded-full bg-white/50 dark:bg-white/10 border border-white/65 dark:border-white/15 mr-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setTaskDateScope('selected')}
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${taskDateScope === 'selected'
                                ? 'bg-indigo-600 text-white shadow-xs'
                                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                              }`}
                          >
                            {formatTaskDateMilestone(selectedDate, systemTodayKey).short}
                          </button>
                          <button
                            type="button"
                            onClick={() => setTaskDateScope('all')}
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${taskDateScope === 'all'
                                ? 'bg-indigo-600 text-white shadow-xs'
                                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                              }`}
                          >
                            Tất cả ngày
                          </button>
                        </div>

                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-0.5 shrink-0">
                          <Filter className="w-3.5 h-3.5" />
                          <span className="hidden lg:inline">Ưu tiên:</span>
                        </span>
                        {['Tất cả', 'Cao', 'Trung bình', 'Thấp'].map((prio) => (
                          <button
                            key={prio}
                            onClick={() => setPriorityFilter(prio)}
                            className={`px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${priorityFilter === prio
                                ? 'bg-slate-900/90 text-white border-slate-900 dark:bg-white/90 dark:text-slate-900 dark:border-white shadow-sm'
                                : 'bg-white/50 hover:bg-white/75 text-slate-700 border-white/60 dark:bg-white/10 dark:hover:bg-white/20 dark:text-slate-300 dark:border-white/15'
                              }`}
                          >
                            {prio}
                          </button>
                        ))}
                      </div>
                    </div>

                            {groupedTasksByDate.length === 0 ? (
                              <div className="rounded-2xl border border-dashed border-white/70 dark:border-white/20 bg-white/30 dark:bg-white/5 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                                Không có công việc nào khớp bộ lọc hiện tại.
                              </div>
                            ) : (
                              <div className="flex flex-col gap-4">
                                {groupedTasksByDate.map((group) => {
                                  const isActiveDay = group.dateKey === selectedDate;
                                  const dayBlocks = scheduleByDate[group.dateKey] || [];
                                  const isGroupDropTarget = dropTargetDateKey === group.dateKey;
                                  return (
                                    <div
                                      key={group.dateKey}
                                      ref={registerDateGroupEl(group.dateKey)}
                                      className={`flex flex-col gap-2 rounded-2xl transition-all duration-200 ${isGroupDropTarget
                                          ? 'ring-2 ring-indigo-500/55 bg-indigo-500/[0.06] p-2 -m-2'
                                          : ''
                                        }`}
                                    >
                                      {/* Mốc ngày nhận biết nhanh ngày nào có công việc nào */}
                                      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                                        <button
                                          type="button"
                                          onClick={() => setSelectedDate(group.dateKey)}
                                          title="Chuyển lịch trình sang ngày này"
                                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11.5px] font-bold transition-all cursor-pointer ${isActiveDay
                                            ? 'bg-indigo-600/15 border-indigo-400/50 text-indigo-800 dark:text-indigo-200'
                                            : 'bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/15 border-white/70 dark:border-white/15 text-slate-700 dark:text-slate-200'
                                            }`}
                                        >
                                          <Calendar className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-300 shrink-0" />
                                          <span>{group.meta.title}</span>
                                          {isActiveDay && (
                                            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 ml-0.5" />
                                          )}
                                        </button>
                                        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                          {group.items.filter((i) => !i.done).length}/{group.items.length} việc
                                        </span>
                                      </div>

                                      <div
                                        className={
                                          taskViewMode === 'cards'
                                            ? 'grid grid-cols-1 sm:grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3'
                                            : 'flex flex-col gap-2.5'
                                        }
                                      >
                                        {group.items.map((task) => {
                                          const proj = projectMap[task.projectId] || PROJECTS[1];
                                          const realTaskId = tempToRealTaskIdRef.current[task.id] || task.id;
                                          const linkedBlocks = dayBlocks.filter(
                                            (b) => b.taskId && (b.taskId === task.id || b.taskId === realTaskId)
                                          );
                                          const {
                                            isDragging,
                                            dragClasses,
                                            ...dragHandlers
                                          } = getTaskDragProps(task, taskViewMode === 'cards');

                                          if (taskViewMode === 'cards') {
                                            return (
                                              <div
                                                key={task.id}
                                                {...dragHandlers}
                                                className={`group rounded-2xl p-4 min-w-0 flex flex-col justify-between gap-3 ${isDragging ? 'border-2' : GLASS_CARD
                                                  } ${task.done && !isDragging ? 'opacity-65' : ''} ${dragClasses}`}
                                              >
                                                {isDragging && (
                                                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-2xl z-10">
                                                    <span className="px-2.5 py-1 rounded-full bg-indigo-600/90 text-white text-[10.5px] font-semibold shadow-sm">
                                                      Thả để đặt tại đây
                                                    </span>
                                                  </div>
                                                )}
                                                <div className={`flex items-start justify-between gap-2 min-w-0 ${isDragging ? 'opacity-15 pointer-events-none' : ''}`}>
                                                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                                    <span
                                                      data-task-drag-handle="true"
                                                      title="Kéo thả để đổi thứ tự"
                                                      className="touch-none inline-flex items-center p-1 -ml-1.5 rounded-lg hover:bg-white/60 dark:hover:bg-white/15 text-slate-400 group-hover:text-indigo-600 dark:text-slate-500 dark:group-hover:text-indigo-300 cursor-grab active:cursor-grabbing shrink-0 transition-colors"
                                                    >
                                                      <GripVertical className="w-3.5 h-3.5" />
                                                    </span>
                                                    <span
                                                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${PRIORITY_STYLES[task.priority]}`}
                                                    >
                                                      {task.priority}
                                                    </span>
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-white/60 dark:bg-white/10 border border-white/60 dark:border-white/15 text-slate-700 dark:text-slate-200">
                                                      <span className={`w-1.5 h-1.5 rounded-full ${proj.dotClass}`} />
                                                      {proj.name}
                                                    </span>
                                                  </div>
                                                  <div className="flex items-center gap-1 shrink-0">
                                                    <button
                                                      type="button"
                                                      onClick={() => openEditTaskModal(task)}
                                                      title="Chỉnh sửa công việc"
                                                      className="opacity-85 sm:opacity-0 sm:group-hover:opacity-100 p-1 rounded-lg hover:bg-white/60 dark:hover:bg-white/15 text-slate-500 hover:text-indigo-600 transition-opacity cursor-pointer"
                                                    >
                                                      <Pencil className="w-3 h-3" />
                                                    </button>
                                                    <button
                                                      type="button"
                                                      onClick={() => handleDeleteTask(task.id)}
                                                      title="Xóa công việc"
                                                      className="opacity-85 sm:opacity-0 sm:group-hover:opacity-100 p-1 rounded-lg hover:bg-rose-500/15 text-slate-500 hover:text-rose-500 transition-opacity cursor-pointer"
                                                    >
                                                      <Trash2 className="w-3 h-3" />
                                                    </button>
                                                    <button
                                                      type="button"
                                                      onClick={() => toggleTaskDone(task.id)}
                                                      aria-label={task.done ? 'Đánh dấu chưa xong' : 'Đánh dấu hoàn thành'}
                                                      className={`w-[18px] h-[18px] rounded-md border flex items-center justify-center shrink-0 apple-press cursor-pointer ml-0.5 ${task.done
                                                          ? 'bg-emerald-500 border-emerald-400 text-white shadow-[0_0_8px_rgba(16,185,129,0.5)] animate-apple-pop'
                                                          : 'border-slate-400/60 dark:border-white/30 bg-white/50 dark:bg-white/5 hover:border-indigo-500'
                                                        }`}
                                                    >
                                                      {task.done && <Check className="w-3 h-3" />}
                                                    </button>
                                                  </div>
                                                </div>

                                                <p
                                                  onClick={() => toggleTaskDone(task.id)}
                                                  className={`text-[13.5px] font-semibold leading-snug break-words [overflow-wrap:anywhere] cursor-pointer ${task.done
                                                      ? 'line-through text-slate-500 dark:text-slate-400'
                                                      : 'text-slate-900 dark:text-white'
                                                    } ${isDragging ? 'opacity-15 pointer-events-none' : ''}`}
                                                >
                                                  {task.title}
                                                </p>

                                                <div className={`flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/45 dark:border-white/10 min-w-0 ${isDragging ? 'opacity-15 pointer-events-none' : ''}`}>
                                                  <div className="flex flex-wrap items-center gap-1 min-w-0">
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-white/55 dark:bg-white/10 border border-white/60 dark:border-white/15 text-slate-600 dark:text-slate-300">
                                                      <Calendar className="w-2.5 h-2.5 shrink-0" />
                                                      {group.meta.short}
                                                    </span>
                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-white/45 dark:bg-white/5 text-slate-600 dark:text-slate-300 max-w-full break-words [overflow-wrap:anywhere]">
                                                      #{task.tag}
                                                    </span>
                                                    {linkedBlocks.length > 0 && (
                                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-500/15 text-indigo-700 dark:text-indigo-200 border border-indigo-400/25">
                                                        <Clock className="w-2.5 h-2.5 shrink-0" />
                                                        {linkedBlocks.map((b) => b.hour).join(', ')}
                                                      </span>
                                                    )}
                                                  </div>
                                                  {!task.done && (
                                                    <button
                                                      type="button"
                                                      onClick={() => handleScheduleTask(task)}
                                                      title="Đưa công việc lên lịch"
                                                      className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/65 hover:bg-indigo-500 hover:text-white text-slate-700 dark:bg-white/10 dark:hover:bg-indigo-500 dark:text-slate-200 border border-white/75 dark:border-white/20 text-[10.5px] font-semibold apple-press cursor-pointer shrink-0 shadow-2xs"
                                                    >
                                                      <CalendarPlus className="w-3 h-3" />
                                                      <span>Lên lịch</span>
                                                    </button>
                                                  )}
                                                </div>
                                              </div>
                                            );
                                          }

                                          return (
                                            <div
                                              key={task.id}
                                              {...dragHandlers}
                                              className={`group flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 px-3.5 sm:px-4 py-3 rounded-2xl min-w-0 ${isDragging ? 'border-2' : GLASS_CARD
                                                } ${task.done && !isDragging ? 'opacity-60' : ''} ${dragClasses}`}
                                            >
                                              {isDragging && (
                                                <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-2xl z-10">
                                                  <span className="px-2.5 py-0.5 rounded-full bg-indigo-600/90 text-white text-[10.5px] font-semibold shadow-sm">
                                                    Thả để đặt tại đây
                                                  </span>
                                                </div>
                                              )}
                                              <div className={`flex items-start gap-2 sm:gap-2.5 min-w-0 flex-1 ${isDragging ? 'opacity-15 pointer-events-none' : ''}`}>
                                                <span
                                                  data-task-drag-handle="true"
                                                  title="Kéo thả để đổi thứ tự"
                                                  className="touch-none mt-0.5 inline-flex items-center p-0.5 -ml-1 rounded-lg hover:bg-white/60 dark:hover:bg-white/15 text-slate-400 group-hover:text-indigo-600 dark:text-slate-500 dark:group-hover:text-indigo-300 cursor-grab active:cursor-grabbing shrink-0 transition-colors"
                                                >
                                                  <GripVertical className="w-3.5 h-3.5" />
                                                </span>
                                                <button
                                                  onClick={() => toggleTaskDone(task.id)}
                                                  className={`mt-0.5 w-[18px] h-[18px] rounded-md border flex items-center justify-center shrink-0 apple-press cursor-pointer ${task.done
                                                    ? 'bg-emerald-500 border-emerald-400 text-white shadow-[0_0_8px_rgba(16,185,129,0.5)] animate-apple-pop'
                                                    : 'border-slate-400/60 dark:border-white/30 bg-white/50 dark:bg-white/5 hover:border-indigo-500'
                                                    }`}
                                                >
                                                  {task.done && <Check className="w-3 h-3" />}
                                                </button>

                                                <div className="min-w-0 flex-1">
                                                  <p
                                                    onClick={() => toggleTaskDone(task.id)}
                                                    className={`text-[13px] font-medium leading-snug break-words [overflow-wrap:anywhere] cursor-pointer ${task.done
                                                      ? 'line-through text-slate-500 dark:text-slate-400'
                                                      : 'text-slate-900 dark:text-white'
                                                      }`}
                                                  >
                                                    {task.title}
                                                  </p>
                                                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5 min-w-0">
                                                    <span
                                                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${PRIORITY_STYLES[task.priority]
                                                        }`}
                                                    >
                                                      {task.priority}
                                                    </span>
                                                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium bg-white/60 dark:bg-white/10 border border-white/60 dark:border-white/15 text-slate-700 dark:text-slate-200">
                                                      <span className={`w-1.5 h-1.5 rounded-full ${proj.dotClass}`} />
                                                      {proj.name}
                                                    </span>
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-white/55 dark:bg-white/10 border border-white/60 dark:border-white/15 text-slate-600 dark:text-slate-300">
                                                      <Calendar className="w-2.5 h-2.5 shrink-0" />
                                                      {group.meta.short}
                                                    </span>
                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-white/45 dark:bg-white/5 text-slate-600 dark:text-slate-300 max-w-full break-words [overflow-wrap:anywhere]">
                                                      #{task.tag}
                                                    </span>
                                                    {linkedBlocks.length > 0 && (
                                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-500/15 text-indigo-700 dark:text-indigo-200 border border-indigo-400/25">
                                                        <Clock className="w-2.5 h-2.5 shrink-0" />
                                                        {linkedBlocks.map((b) => b.hour).join(', ')}
                                                      </span>
                                                    )}
                                                  </div>
                                                </div>
                                              </div>

                                              <div className={`flex items-center justify-end sm:justify-start gap-1.5 shrink-0 ${isDragging ? 'opacity-15 pointer-events-none' : ''}`}>
                                                {!task.done && (
                                                  <button
                                                    onClick={() => handleScheduleTask(task)}
                                                    title="Đưa công việc lên lịch"
                                                    className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl backdrop-blur-md bg-white/65 hover:bg-indigo-500 hover:text-white text-slate-700 dark:bg-white/10 dark:hover:bg-indigo-500 dark:text-slate-200 border border-white/75 dark:border-white/20 text-[11px] font-semibold apple-press cursor-pointer shadow-2xs"
                                                  >
                                                    <CalendarPlus className="w-3.5 h-3.5" />
                                                    <span>Đưa lên lịch</span>
                                                  </button>
                                                )}
                                                <button
                                                  onClick={() => openEditTaskModal(task)}
                                                  title="Chỉnh sửa công việc"
                                                  className="p-1.5 rounded-xl bg-white/55 hover:bg-white/90 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/15 text-slate-600 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-white apple-press cursor-pointer"
                                                >
                                                  <Pencil className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                  onClick={() => handleDeleteTask(task.id)}
                                                  title="Xóa công việc"
                                                  className="p-1.5 rounded-xl bg-white/55 hover:bg-rose-500/15 dark:bg-white/10 dark:hover:bg-rose-500/20 border border-white/70 dark:border-white/15 text-slate-500 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-400 apple-press cursor-pointer"
                                                >
                                                  <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </section>
                        </div>
              )}

                        {/* NOTES VIEW — APPLE NOTES LIQUID GLASS MASTER-DETAIL (SYNCED PC & MOBILE) */}
                        {activeTab === 'notes' && (
                          <div className="h-full flex flex-col md:flex-row rounded-2xl overflow-hidden liquid-card border border-white/60 dark:border-white/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.65),0_12px_36px_rgba(15,23,42,0.06)] min-h-[500px]">
                            {/* MASTER PANE: DANH SÁCH GHI CHÚ */}
                            <div
                              style={isTabletMd ? { width: `${notesListWidth}px` } : undefined}
                              className={`${mobileNoteView === 'editor' ? 'hidden md:flex' : 'flex animate-apple-tab'
                                } w-full shrink-0 p-3.5 flex-col gap-3 overflow-y-auto liquid-scroll bg-white/25 dark:bg-white/[0.03]`}
                            >
                              {/* Search + New Note Header */}
                              <div className="flex items-center gap-2">
                                <div className="flex-1 flex items-center gap-2 px-3 py-2 rounded-full bg-white/60 dark:bg-white/10 border border-white/70 dark:border-white/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.6)]">
                                  <Search className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                                  <input
                                    type="text"
                                    value={noteSearchQuery}
                                    onChange={(e) => setNoteSearchQuery(e.target.value)}
                                    placeholder="Tìm ghi chú..."
                                    className="w-full min-w-0 bg-transparent text-xs text-slate-800 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none"
                                  />
                                  {noteSearchQuery && (
                                    <button
                                      onClick={() => setNoteSearchQuery('')}
                                      className="text-slate-400 hover:text-slate-600 cursor-pointer"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                                <button
                                  onClick={handleCreateNote}
                                  title="Tạo ghi chú mới"
                                  className="h-9 px-3.5 rounded-full bg-indigo-600/90 hover:bg-indigo-600 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 apple-press cursor-pointer shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_4px_12px_rgba(79,70,229,0.28)]"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>Mới</span>
                                </button>
                              </div>

                              {/* Notes Count & Hint */}
                              <div className="flex items-center justify-between px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                <span>{filteredNotes.length} ghi chú</span>
                                <span className="md:hidden text-indigo-600 dark:text-indigo-300 normal-case font-medium">
                                  Chạm để mở
                                </span>
                              </div>

                              {/* Notes Cards */}
                              {filteredNotes.length === 0 ? (
                                <div className="rounded-2xl border border-dashed border-white/60 dark:border-white/15 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                                  Không tìm thấy ghi chú phù hợp.
                                </div>
                              ) : (
                                <div className="flex flex-col gap-2">
                                  {filteredNotes.map((note) => {
                                    const isSelected = note.id === activeNote?.id;
                                    const linkedCount = note.linkedTaskIds?.length || 0;
                                    return (
                                      <div
                                        key={note.clientKey || note.id}
                                        onClick={() => {
                                          if (activeNote?.id && activeNote.id !== note.id) {
                                            flushPendingNoteSync(activeNote.id);
                                          }
                                          setActiveNoteId(note.id);
                                          setMobileNoteView('editor');
                                          setLinkPickerOpen(false);
                                        }}
                                        className={`group relative text-left p-3.5 rounded-2xl border min-w-0 w-full apple-press cursor-pointer ${isSelected
                                          ? 'bg-white/80 dark:bg-white/15 border-white/90 dark:border-white/30 shadow-[inset_0_1px_1px_rgba(255,255,255,0.85),0_6px_20px_rgba(79,70,229,0.10)]'
                                          : 'bg-white/40 dark:bg-white/5 border-white/50 dark:border-white/10 hover:bg-white/65 dark:hover:bg-white/10'
                                          }`}
                                      >
                                        <div className="flex items-start justify-between gap-2 min-w-0">
                                          <div className="text-[13px] font-semibold text-slate-900 dark:text-white break-words [overflow-wrap:anywhere] line-clamp-2 flex-1 min-w-0">
                                            {note.title || 'Chưa có tiêu đề'}
                                          </div>
                                          {note.pinned && (
                                            <Pin className="w-3.5 h-3.5 text-amber-500 fill-amber-400/70 shrink-0 mt-0.5" />
                                          )}
                                        </div>

                                        <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 break-words [overflow-wrap:anywhere] mt-1 leading-relaxed">
                                          {note.content}
                                        </p>

                                        <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5 min-w-0">
                                          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                            <span className="px-2 py-0.5 rounded-full bg-indigo-500/12 dark:bg-indigo-400/20 text-indigo-700 dark:text-indigo-300 text-[10px] font-semibold max-w-full break-words [overflow-wrap:anywhere]">
                                              {note.tags[0] || '#ghichu'}
                                            </span>
                                            {linkedCount > 0 && (
                                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-white/70 dark:bg-white/10 text-[10px] font-medium text-slate-600 dark:text-slate-300">
                                                <Link2 className="w-2.5 h-2.5 text-indigo-500" />
                                                {linkedCount}
                                              </span>
                                            )}
                                          </div>
                                          <span className="text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
                                            {note.updatedAt}
                                          </span>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            {/* THANH KÉO THẢ ĐỘ RỘNG DANH SÁCH GHI CHÚ ↔ TRÌNH SOẠN THẢO */}
                            <div
                              role="separator"
                              aria-orientation="vertical"
                              title="Kéo thả để chỉnh độ rộng danh sách ghi chú (nhấn đúp để đặt lại)"
                              onPointerDown={(e) => startResize('notes', e)}
                              onDoubleClick={() => resetPanelWidth('notes')}
                              className="hidden md:flex w-2.5 shrink-0 items-center justify-center cursor-col-resize group select-none border-x border-white/45 dark:border-white/10 bg-white/15 dark:bg-white/[0.02]"
                            >
                              <span
                                className={`w-1 rounded-full transition-all duration-200 ${resizingPanel === 'notes'
                                  ? 'h-16 bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.7)]'
                                  : 'h-8 bg-slate-400/35 dark:bg-white/20 group-hover:h-14 group-hover:bg-indigo-500/80'
                                  }`}
                              />
                            </div>

                            {/* DETAIL PANE: TRÌNH SOẠN THẢO KÍNH LỎNG */}
                            {activeNote ? (
                              <div
                                key={activeNote.clientKey || activeNote.id}
                                className={`${mobileNoteView === 'list' ? 'hidden md:flex' : 'flex animate-apple-tab'
                                  } flex-1 min-w-0 p-4 sm:p-6 flex-col gap-4 overflow-y-auto liquid-scroll`}
                              >
                                {/* Apple Notes Top Action Toolbar */}
                                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/45 dark:border-white/10">
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      onClick={() => setMobileNoteView('list')}
                                      className="md:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/15 text-xs font-semibold text-indigo-600 dark:text-indigo-300 apple-press cursor-pointer"
                                    >
                                      <ChevronLeft className="w-3.5 h-3.5" />
                                      Ghi chú
                                    </button>

                                    <button
                                      onClick={() => togglePinNote(activeNote.id)}
                                      title={activeNote.pinned ? 'Bỏ ghim' : 'Ghim lên đầu'}
                                      className={`p-1.5 sm:px-2.5 sm:py-1.5 rounded-full border text-[11px] font-semibold flex items-center gap-1 apple-press cursor-pointer ${activeNote.pinned
                                        ? 'bg-amber-400/20 border-amber-300/70 text-amber-700 dark:text-amber-300'
                                        : 'bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/15 border-white/65 dark:border-white/15 text-slate-600 dark:text-slate-300'
                                        }`}
                                    >
                                      <Pin className="w-3.5 h-3.5" />
                                      <span className="hidden sm:inline">{activeNote.pinned ? 'Đã ghim' : 'Ghim'}</span>
                                    </button>

                                    <div className="hidden sm:flex items-center gap-1 pl-1">
                                      <button
                                        type="button"
                                        onClick={() => appendNoteSnippet('## Tiêu đề mục\n')}
                                        title="Chèn tiêu đề"
                                        className="px-2 py-1 rounded-full bg-white/45 hover:bg-white/75 dark:bg-white/5 dark:hover:bg-white/15 border border-white/60 dark:border-white/10 text-[11px] font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1 apple-press cursor-pointer"
                                      >
                                        <Heading2 className="w-3 h-3" />
                                        Mục
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => appendNoteSnippet('☐ Việc cần làm mới')}
                                        title="Chèn checklist"
                                        className="px-2 py-1 rounded-full bg-white/45 hover:bg-white/75 dark:bg-white/5 dark:hover:bg-white/15 border border-white/60 dark:border-white/10 text-[11px] font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1 apple-press cursor-pointer"
                                      >
                                        <ListChecks className="w-3 h-3" />
                                        Checklist
                                      </button>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2">
                                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                                      {activeNoteWordCount} từ
                                    </span>
                                    {noteSaveStatus === 'saving' ? (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-300">
                                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                                        Đang lưu...
                                      </span>
                                    ) : noteSaveStatus === 'error' ? (
                                      <button
                                        type="button"
                                        onClick={() => flushPendingNoteSync(activeNote.id)}
                                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                                        title="Bấm để đồng bộ lại"
                                      >
                                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                        Thử lưu lại
                                      </button>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                        Đã lưu
                                      </span>
                                    )}
                                    <button
                                      onClick={() => deleteNote(activeNote.id)}
                                      title="Xóa ghi chú"
                                      className="p-1.5 rounded-full hover:bg-rose-500/15 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 apple-press cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>

                                {/* Title & Tags */}
                                <div className="flex flex-col gap-2.5">
                                  <input
                                    type="text"
                                    value={noteTitleDraft}
                                    onCompositionStart={() => {
                                      noteTitleComposingRef.current = true;
                                    }}
                                    onCompositionEnd={(e) => {
                                      noteTitleComposingRef.current = false;
                                      const nextVal = e.target.value;
                                      setNoteTitleDraft(nextVal);
                                      updateActiveNote({ title: nextVal });
                                    }}
                                    onChange={(e) => {
                                      const nextVal = e.target.value;
                                      setNoteTitleDraft(nextVal);
                                      if (!noteTitleComposingRef.current) {
                                        updateActiveNote({ title: nextVal });
                                      }
                                    }}
                                    onBlur={() => {
                                      if (!noteTitleComposingRef.current && noteTitleDraft !== activeNote.title) {
                                        updateActiveNote({ title: noteTitleDraft });
                                      }
                                      flushPendingNoteSync(activeNote.id);
                                    }}
                                    className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white bg-transparent focus:outline-none"
                                    placeholder="Tiêu đề ghi chú..."
                                  />

                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-1">
                                      {activeNote.updatedAt} ·
                                    </span>
                                    {activeNote.tags.map((tag) => (
                                      <span
                                        key={tag}
                                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-500/15 dark:bg-indigo-400/20 border border-indigo-300/60 dark:border-indigo-400/30 text-indigo-800 dark:text-indigo-200 text-[11px] font-semibold"
                                      >
                                        {tag}
                                        <button
                                          onClick={() =>
                                            updateActiveNote({
                                              tags: activeNote.tags.filter((t) => t !== tag),
                                            })
                                          }
                                          className="hover:text-rose-500 cursor-pointer"
                                        >
                                          <X className="w-2.5 h-2.5" />
                                        </button>
                                      </span>
                                    ))}
                                    <form onSubmit={handleAddNoteTag} className="inline-flex items-center">
                                      <input
                                        type="text"
                                        value={newTagInput}
                                        onChange={(e) => setNewTagInput(e.target.value)}
                                        placeholder="+ tag"
                                        className="w-16 focus:w-24 transition-all text-[11px] px-2.5 py-0.5 rounded-full bg-white/55 dark:bg-white/10 border border-white/60 dark:border-white/15 text-slate-800 dark:text-white placeholder:text-slate-500 focus:outline-none"
                                      />
                                    </form>
                                  </div>
                                </div>

                                {/* Linked Tasks Liquid Glass Bar */}
                                <div className="relative rounded-2xl bg-white/45 dark:bg-white/5 border border-white/60 dark:border-white/15 p-3 flex flex-col gap-2">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                                      <Link2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-300" />
                                      Công việc liên kết ({activeNote.linkedTaskIds.length})
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setLinkPickerOpen((o) => !o)}
                                      className="px-2.5 py-1 rounded-full bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 flex items-center gap-1 apple-press cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3" />
                                      Gắn Task
                                    </button>
                                  </div>

                                  <div
                                    className={`apple-collapse ${linkPickerOpen ? 'mt-0' : '-mt-2'}`}
                                    data-open={linkPickerOpen ? 'true' : 'false'}
                                    aria-hidden={!linkPickerOpen}
                                  >
                                    <div className="apple-collapse-inner">
                                      <div className="rounded-xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border border-white/75 dark:border-white/20 p-2 flex flex-col gap-1 max-h-48 overflow-y-auto liquid-scroll">
                                        {tasks.filter((t) => !activeNote.linkedTaskIds.includes(t.id)).length === 0 ? (
                                          <p className="text-[11px] text-slate-500 px-2 py-1">
                                            Tất cả công việc đã được gắn vào ghi chú này.
                                          </p>
                                        ) : (
                                          tasks
                                            .filter((t) => !activeNote.linkedTaskIds.includes(t.id))
                                            .slice()
                                            .sort((a, b) =>
                                              (a.date || systemTodayKey).localeCompare(b.date || systemTodayKey)
                                            )
                                            .map((t) => {
                                              const taskDateKey = t.date || systemTodayKey;
                                              const milestone = formatTaskDateMilestone(
                                                taskDateKey,
                                                systemTodayKey
                                              );
                                              const isTodayTask = taskDateKey === systemTodayKey;
                                              return (
                                                <button
                                                  key={t.id}
                                                  type="button"
                                                  onClick={() => {
                                                    toggleNoteLinkedTask(t.id);
                                                    setLinkPickerOpen(false);
                                                  }}
                                                  className="text-left px-2.5 py-1.5 rounded-lg hover:bg-indigo-500/15 text-[11px] font-medium flex items-center justify-between gap-2 cursor-pointer"
                                                >
                                                  <span
                                                    className={`truncate min-w-0 flex-1 ${t.done ? 'line-through text-slate-400' : ''
                                                      }`}
                                                  >
                                                    {t.title}
                                                  </span>
                                                  <span className="flex items-center gap-1.5 shrink-0">
                                                    <span
                                                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold ${isTodayTask
                                                          ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-200'
                                                          : 'bg-slate-900/[0.06] dark:bg-white/10 text-slate-600 dark:text-slate-300'
                                                        }`}
                                                    >
                                                      <Calendar className="w-2.5 h-2.5" />
                                                      {milestone.short}
                                                      {t.scheduledHour ? ` · ${t.scheduledHour}` : ''}
                                                    </span>
                                                    <span className="text-[10px] text-slate-400">
                                                      {projectMap[t.projectId]?.name}
                                                    </span>
                                                  </span>
                                                </button>
                                              );
                                            })
                                        )}
                                      </div>
                                    </div>
                                  </div>

                                  {activeNote.linkedTaskIds.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5">
                                      {activeNote.linkedTaskIds.map((tid) => {
                                        const t = tasks.find((item) => item.id === tid);
                                        if (!t) return null;
                                        const taskDateKey = t.date || systemTodayKey;
                                        const milestone = formatTaskDateMilestone(
                                          taskDateKey,
                                          systemTodayKey
                                        );
                                        return (
                                          <div
                                            key={tid}
                                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/70 dark:bg-white/10 border border-white/75 dark:border-white/20 text-[11px] font-medium shadow-2xs max-w-full"
                                          >
                                            <button
                                              type="button"
                                              onClick={() => toggleTaskDone(t.id)}
                                              className="cursor-pointer apple-press shrink-0"
                                            >
                                              <CheckCircle2
                                                className={`w-3.5 h-3.5 ${t.done
                                                    ? 'text-emerald-500 animate-apple-pop'
                                                    : 'text-indigo-500 dark:text-indigo-300'
                                                  }`}
                                              />
                                            </button>
                                            <span
                                              className={`truncate ${t.done ? 'line-through text-slate-400' : ''
                                                }`}
                                            >
                                              {t.title}
                                            </span>
                                            <span className="px-1.5 py-0.5 rounded-full bg-indigo-500/10 dark:bg-white/10 text-[9.5px] font-semibold text-indigo-700 dark:text-indigo-200 shrink-0">
                                              {milestone.short}
                                              {t.scheduledHour ? ` · ${t.scheduledHour}` : ''}
                                            </span>
                                            <button
                                              type="button"
                                              onClick={() => toggleNoteLinkedTask(tid)}
                                              className="text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                                            >
                                              <X className="w-3 h-3" />
                                            </button>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>

                                {/* Spacious Writing Canvas */}
                                <textarea
                                  ref={noteTextareaRef}
                                  value={noteContentDraft}
                                  onCompositionStart={() => {
                                    noteContentComposingRef.current = true;
                                  }}
                                  onCompositionEnd={(e) => {
                                    noteContentComposingRef.current = false;
                                    const nextVal = e.target.value;
                                    setNoteContentDraft(nextVal);
                                    updateActiveNote({ content: nextVal });
                                  }}
                                  onChange={(e) => {
                                    const nextVal = e.target.value;
                                    setNoteContentDraft(nextVal);
                                    if (!noteContentComposingRef.current) {
                                      updateActiveNote({ content: nextVal });
                                    }
                                  }}
                                  onBlur={() => {
                                    if (!noteContentComposingRef.current && noteContentDraft !== activeNote.content) {
                                      updateActiveNote({ content: noteContentDraft });
                                    }
                                    flushPendingNoteSync(activeNote.id);
                                  }}
                                  className="flex-1 min-h-[260px] w-full resize-none bg-transparent text-[13.5px] leading-relaxed text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none"
                                  placeholder="Viết ý tưởng, nhật ký hoặc ghi chú cuộc họp tại đây..."
                                />
                              </div>
                            ) : (
                              <div
                                className={`${mobileNoteView === 'list' ? 'hidden md:flex' : 'flex'
                                  } flex-1 min-w-0 p-6 flex-col items-center justify-center text-center gap-3 text-slate-500 dark:text-slate-400`}
                              >
                                <FileText className="w-8 h-8 opacity-60" />
                                <p className="text-xs font-medium">Chưa có ghi chú nào trong tài khoản này.</p>
                                <button
                                  type="button"
                                  onClick={handleCreateNote}
                                  className="px-4 py-2 rounded-full bg-[#0071E3] text-white text-xs font-semibold cursor-pointer apple-press"
                                >
                                  + Tạo ghi chú đầu tiên
                                </button>
                              </div>
                            )}
                          </div>
                        )}

                        {/* CALENDAR OVERVIEW — DẠNG LỊCH THÁNG TRỰC QUAN */}
                        {activeTab === 'calendar' && (
                          <div className="flex flex-col gap-4 w-full">
                            <div className={`rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 ${GLASS_CARD}`}>
                              <div className="flex flex-wrap items-center gap-2.5">
                                <div className="flex items-center gap-1 rounded-full bg-white/60 dark:bg-white/10 border border-white/75 dark:border-white/15 p-1">
                                  <button
                                    type="button"
                                    onClick={() => setCalendarMonth((m) => shiftMonthKey(m, -1))}
                                    title="Tháng trước"
                                    className="w-7 h-7 rounded-full hover:bg-white dark:hover:bg-white/20 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
                                  >
                                    <ChevronLeft className="w-4 h-4" />
                                  </button>
                                  <span className="px-2.5 text-xs sm:text-sm font-bold text-slate-900 dark:text-white min-w-[116px] text-center">
                                    {formatMonthTitleVi(calendarMonth)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setCalendarMonth((m) => shiftMonthKey(m, 1))}
                                    title="Tháng sau"
                                    className="w-7 h-7 rounded-full hover:bg-white dark:hover:bg-white/20 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
                                  >
                                    <ChevronRight className="w-4 h-4" />
                                  </button>
                                </div>
                                {(selectedDate !== systemTodayKey || calendarMonth !== systemTodayKey.slice(0, 7)) && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedDate(systemTodayKey);
                                      setCalendarMonth(systemTodayKey.slice(0, 7));
                                    }}
                                    className="px-3 py-1.5 rounded-full bg-white/65 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 cursor-pointer"
                                  >
                                    Hôm nay
                                  </button>
                                )}
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openNewScheduleModal()}
                                  className="px-4 py-2 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 shadow-sm apple-press"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  Thêm khung giờ
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSwitchTab('today')}
                                  className="px-4 py-2 rounded-full bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                                >
                                  Tổng quan
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {/* Lưới lịch 7 cột (Thứ 2 - Chủ Nhật) */}
                            <div className={`rounded-2xl p-3 sm:p-4 overflow-x-auto liquid-scroll ${GLASS_CARD}`}>
                              <div className="min-w-[600px]">
                                <div className="grid grid-cols-7 gap-1.5 mb-2">
                                  {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((dow) => (
                                    <div
                                      key={dow}
                                      className="text-center text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 py-1"
                                    >
                                      {dow}
                                    </div>
                                  ))}
                                </div>
                                <div className="grid grid-cols-7 gap-1.5">
                                  {monthGridCells.map((cell) => {
                                    const dayBlocks = [...(scheduleByDate[cell.dateKey] || [])].sort((a, b) =>
                                      String(a.hour || '').localeCompare(String(b.hour || ''))
                                    );
                                    const dayTasksCount = (tasksByDateMap[cell.dateKey] || []).length;
                                    const isTodayCell = cell.dateKey === systemTodayKey;
                                    const isSelectedCell = cell.dateKey === selectedDate;
                                    return (
                                      <div
                                        key={cell.dateKey}
                                        onClick={() => setSelectedDate(cell.dateKey)}
                                        className={`min-h-[96px] rounded-xl p-1.5 border flex flex-col gap-1 cursor-pointer transition-all ${isSelectedCell
                                          ? 'bg-indigo-500/15 dark:bg-indigo-500/20 border-indigo-400 shadow-xs'
                                          : isTodayCell
                                            ? 'bg-white/75 dark:bg-white/15 border-emerald-400/70'
                                            : cell.inCurrentMonth
                                              ? 'bg-white/45 hover:bg-white/75 dark:bg-white/[0.04] dark:hover:bg-white/10 border-white/60 dark:border-white/10'
                                              : 'bg-white/20 dark:bg-white/[0.01] border-white/30 dark:border-white/5 opacity-50'
                                          }`}
                                      >
                                        <div className="flex items-center justify-between gap-1">
                                          <span
                                            className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center ${isTodayCell
                                              ? 'bg-[#0071E3] text-white'
                                              : isSelectedCell
                                                ? 'text-indigo-700 dark:text-indigo-200'
                                                : 'text-slate-700 dark:text-slate-200'
                                              }`}
                                          >
                                            {cell.dayNumber}
                                          </span>
                                          {dayTasksCount > 0 && (
                                            <span className="px-1.5 py-0.5 rounded-full bg-white/70 dark:bg-white/15 text-[9.5px] font-semibold text-slate-600 dark:text-slate-300">
                                              {dayTasksCount}v
                                            </span>
                                          )}
                                        </div>

                                        <div className="flex flex-col gap-1 min-w-0">
                                          {dayBlocks.slice(0, 3).map((b) => {
                                            const proj = projectMap[b.projectId] || PROJECTS[1];
                                            const linkedTask = findLinkedTaskForBlock(b);
                                            const isBlockDone = Boolean(linkedTask?.done);
                                            return (
                                              <button
                                                type="button"
                                                key={b.id}
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  setSelectedDate(cell.dateKey);
                                                  openEditScheduleModal(b);
                                                }}
                                                className={`w-full text-left px-1.5 py-0.5 rounded-md text-[10px] font-semibold truncate cursor-pointer transition-colors ${isBlockDone
                                                    ? 'bg-emerald-500/15 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-400/40 line-through opacity-75'
                                                    : proj.badgeClass
                                                  }`}
                                                title={`${b.hour} · ${b.title}${isBlockDone ? ' (Đã xong)' : ''}`}
                                              >
                                                {b.hour} {b.title}
                                              </button>
                                            );
                                          })}
                                          {dayBlocks.length > 3 && (
                                            <span className="text-[9.5px] font-semibold text-indigo-700 dark:text-indigo-300 px-1">
                                              +{dayBlocks.length - 3} lịch khác
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
                              {PROJECTS.map((p) => {
                                const count = currentScheduleBlocks.filter(
                                  (b) => b.projectId === p.id
                                ).length;
                                return (
                                  <div key={p.id} className={`rounded-2xl p-4 min-w-0 ${GLASS_CARD}`}>
                                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                                      <span className={`w-2.5 h-2.5 rounded-full ${p.dotClass}`} />
                                      {p.name}
                                    </div>
                                    <div className="text-2xl font-bold mt-2">{count} khối giờ</div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </main>

                  {/* THANH KÉO THẢ ĐỘ RỘNG KHU VỰC CHÍNH ↔ LỊCH TRÌNH */}
                  <div
                    role="separator"
                    aria-orientation="vertical"
                    title="Kéo thả để chỉnh độ rộng Lịch trình (nhấn đúp để đặt lại)"
                    onPointerDown={(e) => startResize('schedule', e)}
                    onDoubleClick={() => resetPanelWidth('schedule')}
                    className="hidden lg:flex w-3 shrink-0 items-center justify-center cursor-col-resize group select-none z-20"
                  >
                    <span
                      className={`w-1 rounded-full transition-all duration-200 ${resizingPanel === 'schedule'
                        ? 'h-20 bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.75)]'
                        : 'h-10 bg-slate-400/35 dark:bg-white/20 group-hover:h-16 group-hover:bg-indigo-500/80'
                        }`}
                    />
                  </div>

                  {/* CỘT 3: LỊCH TRÌNH (THU GỌN ĐƯỢC) & TIỆN ÍCH (WIDGETS) */}
                  <aside
                    key={isDesktopLg ? 'sched-desktop' : `sched-${activeTab === 'calendar' ? 'cal' : 'day'}`}
                    style={isDesktopLg ? { width: `${scheduleWidth}px` } : undefined}
                    className={`relative z-10 w-full min-w-0 shrink-0 lg:h-full rounded-2xl ${GLASS_PANEL} p-4 ${activeTab === 'today' || activeTab === 'calendar' ? 'flex' : 'hidden lg:flex'
                      } flex-col gap-3 lg:overflow-hidden ${!isDesktopLg && activeTab === 'calendar'
                        ? tabTransitionDir < 0
                          ? 'animate-apple-page-prev'
                          : 'animate-apple-page-next'
                        : ''
                      }`}
                  >
                    <div className="liquid-scroll flex-1 min-h-0 overflow-y-auto px-0.5 pr-1 flex flex-col gap-4">
                      {/* KHỐI LỊCH TRÌNH & TIME-BLOCK (CÓ THỂ THU GỌN) */}
                      <section className="flex flex-col min-w-0">
                        <div className="flex items-center justify-between gap-2 shrink-0">
                          <div className="min-w-0">
                            <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                              Lịch trình & Time-block
                            </h2>
                            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                              {scheduledHoursCount} khung giờ ·{' '}
                              {isSelectedToday ? `Hôm nay (${nowTimeHHMM})` : formatShortDateVi(selectedDate)}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => openNewScheduleModal()}
                              title="Thêm khung giờ bất kỳ"
                              className="px-2.5 py-1.5 rounded-xl bg-white/65 hover:bg-white/90 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 flex items-center gap-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 transition-all cursor-pointer apple-press"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Thêm giờ</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setScheduleOpen((o) => !o)}
                              title={scheduleOpen ? 'Thu gọn Lịch trình' : 'Mở rộng Lịch trình'}
                              aria-label={scheduleOpen ? 'Thu gọn Lịch trình' : 'Mở rộng Lịch trình'}
                              aria-expanded={scheduleOpen}
                              className="p-1.5 rounded-full bg-white/65 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 text-slate-600 dark:text-slate-200 cursor-pointer apple-press"
                            >
                              <ChevronDown
                                className={`w-3.5 h-3.5 apple-chevron ${scheduleOpen ? 'rotate-180' : ''}`}
                              />
                            </button>
                          </div>
                        </div>

                        <div
                          className="apple-collapse"
                          data-open={scheduleOpen ? 'true' : 'false'}
                          aria-hidden={!scheduleOpen}
                        >
                          <div className="apple-collapse-inner">
                            <div className="flex flex-col gap-2.5 pt-2.5">
                              {/* Bộ chuyển đổi chế độ xem: Danh sách (Time-block) | Dạng Lịch */}
                              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-white/45 dark:bg-white/[0.06] border border-white/65 dark:border-white/15 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setScheduleViewMode('list')}
                                  className={`py-1 px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${scheduleViewMode === 'list'
                                    ? 'bg-white/90 dark:bg-white/20 text-indigo-700 dark:text-white shadow-xs'
                                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                >
                                  <ListChecks className="w-3.5 h-3.5" />
                                  <span>Danh sách</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setScheduleViewMode('calendar')}
                                  className={`py-1 px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${scheduleViewMode === 'calendar'
                                    ? 'bg-white/90 dark:bg-white/20 text-indigo-700 dark:text-white shadow-xs'
                                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                >
                                  <Calendar className="w-3.5 h-3.5" />
                                  <span>Dạng lịch</span>
                                </button>
                              </div>

                              {/* Bộ chọn ngày (khi ở chế độ Danh sách) hoặc Điều hướng Tháng (khi ở Dạng lịch) */}
                              {scheduleViewMode === 'list' ? (
                                <div className="flex items-center gap-1.5 p-1 rounded-xl bg-white/45 dark:bg-white/[0.06] border border-white/65 dark:border-white/15 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedDate((d) => shiftDateKey(d, -1))}
                                    title="Ngày trước"
                                    className="w-7 h-7 rounded-lg hover:bg-white/75 dark:hover:bg-white/15 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
                                  >
                                    <ChevronLeft className="w-4 h-4" />
                                  </button>

                                  <input
                                    type="date"
                                    value={selectedDate}
                                    onChange={(e) => {
                                      if (e.target.value) setSelectedDate(e.target.value);
                                    }}
                                    aria-label="Chọn ngày xem lịch trình"
                                    className="flex-1 min-w-0 bg-transparent text-center text-[11.5px] font-semibold text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer"
                                  />

                                  <button
                                    type="button"
                                    onClick={() => setSelectedDate((d) => shiftDateKey(d, 1))}
                                    title="Ngày sau"
                                    className="w-7 h-7 rounded-lg hover:bg-white/75 dark:hover:bg-white/15 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
                                  >
                                    <ChevronRight className="w-4 h-4" />
                                  </button>

                                  {!isSelectedToday && (
                                    <button
                                      type="button"
                                      onClick={() => setSelectedDate(systemTodayKey)}
                                      className="px-2 py-1 rounded-lg bg-[#0071E3] text-white text-[10px] font-semibold cursor-pointer shrink-0"
                                    >
                                      Hôm nay
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <div className="flex items-center justify-between gap-1.5 p-1 rounded-xl bg-white/45 dark:bg-white/[0.06] border border-white/65 dark:border-white/15 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => setCalendarMonth((m) => shiftMonthKey(m, -1))}
                                    title="Tháng trước"
                                    className="w-7 h-7 rounded-lg hover:bg-white/75 dark:hover:bg-white/15 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
                                  >
                                    <ChevronLeft className="w-4 h-4" />
                                  </button>

                                  <span className="text-[12px] font-bold text-slate-800 dark:text-slate-100 truncate">
                                    {formatMonthTitleVi(calendarMonth)}
                                  </span>

                                  <div className="flex items-center gap-1 shrink-0">
                                    {!isSelectedToday && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSelectedDate(systemTodayKey);
                                          setCalendarMonth(systemTodayKey.slice(0, 7));
                                        }}
                                        className="px-2 py-1 rounded-lg bg-[#0071E3] text-white text-[10px] font-semibold cursor-pointer"
                                      >
                                        Hôm nay
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => setCalendarMonth((m) => shiftMonthKey(m, 1))}
                                      title="Tháng sau"
                                      className="w-7 h-7 rounded-lg hover:bg-white/75 dark:hover:bg-white/15 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
                                    >
                                      <ChevronRight className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>
                              )}

                              <div className="flex flex-col gap-2 min-w-0">
                                {scheduleViewMode === 'calendar' && (
                                  <div className="rounded-2xl bg-white/45 dark:bg-white/[0.05] border border-white/65 dark:border-white/15 p-2.5 flex flex-col gap-1.5 shrink-0 animate-apple-tab">
                                    <div className="grid grid-cols-7 gap-1">
                                      {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((dow) => (
                                        <div
                                          key={dow}
                                          className="text-center text-[10px] font-bold text-slate-500 dark:text-slate-400 py-0.5"
                                        >
                                          {dow}
                                        </div>
                                      ))}
                                    </div>
                                    <div className="grid grid-cols-7 gap-1">
                                      {monthGridCells.map((cell) => {
                                        const dayBlocks = scheduleByDate[cell.dateKey] || [];
                                        const dayTaskCount = (tasksByDateMap[cell.dateKey] || []).length;
                                        const isTodayCell = cell.dateKey === systemTodayKey;
                                        const isSelectedCell = cell.dateKey === selectedDate;
                                        return (
                                          <button
                                            type="button"
                                            key={cell.dateKey}
                                            onClick={() => setSelectedDate(cell.dateKey)}
                                            title={`${cell.dateKey}${dayBlocks.length ? ` · ${dayBlocks.length} lịch` : ''}${dayTaskCount ? ` · ${dayTaskCount} việc` : ''}`}
                                            className={`h-9 rounded-lg flex flex-col items-center justify-center gap-0.5 border text-[11px] font-semibold transition-all cursor-pointer ${isSelectedCell
                                              ? 'bg-[#0071E3] text-white border-[#0071E3] shadow-xs'
                                              : isTodayCell
                                                ? 'bg-indigo-500/15 dark:bg-indigo-400/20 text-indigo-700 dark:text-indigo-200 border-indigo-400/60'
                                                : cell.inCurrentMonth
                                                  ? 'bg-white/45 hover:bg-white/80 dark:bg-white/[0.04] dark:hover:bg-white/15 text-slate-800 dark:text-slate-100 border-white/55 dark:border-white/10'
                                                  : 'bg-transparent text-slate-400 dark:text-slate-500 border-transparent opacity-45'
                                              }`}
                                          >
                                            <span className="leading-none">{cell.dayNumber}</span>
                                            {(dayBlocks.length > 0 || dayTaskCount > 0) && (
                                              <span className="flex items-center gap-0.5">
                                                {dayBlocks.slice(0, 3).map((b, idx) => {
                                                  const isBlockDone = Boolean(findLinkedTaskForBlock(b)?.done);
                                                  return (
                                                    <span
                                                      key={b.id || idx}
                                                      className={`w-1 h-1 rounded-full ${isSelectedCell
                                                          ? isBlockDone
                                                            ? 'bg-emerald-200'
                                                            : 'bg-white'
                                                          : isBlockDone
                                                            ? 'bg-emerald-500'
                                                            : (projectMap[b.projectId] || PROJECTS[1]).dotClass.split(' ')[0]
                                                        }`}
                                                    />
                                                  );
                                                })}
                                                {dayBlocks.length === 0 && dayTaskCount > 0 && (
                                                  <span
                                                    className={`w-1 h-1 rounded-full ${isSelectedCell ? 'bg-white/80' : 'bg-slate-400'
                                                      }`}
                                                  />
                                                )}
                                              </span>
                                            )}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}

                                {scheduleViewMode === 'calendar' && (
                                  <div className="flex items-center justify-between gap-2 px-1 pt-1 shrink-0">
                                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 truncate">
                                      {formatTaskDateMilestone(selectedDate, systemTodayKey).title}
                                    </span>
                                    <span className="text-[10.5px] font-semibold text-indigo-700 dark:text-indigo-300 shrink-0">
                                      {scheduledHoursCount} khung giờ
                                    </span>
                                  </div>
                                )}
                                {currentScheduleBlocks.length === 0 ? (
                                  <div className="min-h-[140px] rounded-2xl border border-dashed border-white/75 dark:border-white/20 bg-white/25 dark:bg-white/[0.03] p-4 flex flex-col items-center justify-center text-center gap-2.5">
                                    <div className="w-10 h-10 rounded-2xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 flex items-center justify-center">
                                      <Clock className="w-5 h-5" />
                                    </div>
                                    <div>
                                      <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                                        Chưa có lịch trình cho ngày này
                                      </p>
                                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                                        Khung giờ hoàn toàn tự do — bạn có thể thêm bất kỳ giờ nào (ví dụ 06:15, 13:40, 21:30).
                                      </p>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => openNewScheduleModal()}
                                      className="px-3.5 py-2 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold flex items-center gap-1.5 apple-press cursor-pointer shadow-sm"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                      Thêm khung giờ đầu tiên
                                    </button>
                                  </div>
                                ) : (
                                  (() => {
                                    let nowInserted = false;
                                    const items = [];
                                    currentScheduleBlocks.forEach((block) => {
                                      const blockMins = timeToMinutes(block.hour);
                                      if (isSelectedToday && !nowInserted && blockMins > nowMinutes) {
                                        nowInserted = true;
                                        items.push(
                                          <div key="now-marker" className="flex items-center gap-2 py-0.5">
                                            <span className="font-mono-timer text-[10px] font-bold text-rose-500 w-11 shrink-0">
                                              {nowTimeHHMM}
                                            </span>
                                            <div className="flex-1 h-[1.5px] bg-gradient-to-r from-rose-500 to-transparent relative">
                                              <span className="absolute -left-1 -top-[3px] w-2 h-2 rounded-full bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.8)]" />
                                            </div>
                                            <span className="text-[10px] font-semibold text-rose-500 shrink-0">
                                              Bây giờ
                                            </span>
                                          </div>
                                        );
                                      }
                                      const proj = projectMap[block.projectId] || PROJECTS[1];
                                      const linkedTask = findLinkedTaskForBlock(block);
                                      const isBlockDone = Boolean(linkedTask?.done);
                                      items.push(
                                        <div key={block.id} className="flex items-start gap-2.5 min-w-0">
                                          <span
                                            className={`font-mono-timer text-[11px] font-semibold w-11 pt-2.5 shrink-0 transition-colors ${isBlockDone
                                                ? 'text-emerald-600/80 dark:text-emerald-400/80 line-through opacity-75'
                                                : 'text-slate-600 dark:text-slate-300'
                                              }`}
                                          >
                                            {block.hour}
                                          </span>

                                          <div
                                            onClick={() => openEditScheduleModal(block)}
                                            className={`group flex-1 min-w-0 rounded-xl backdrop-blur-xl px-3 py-2 flex items-start justify-between gap-2 transition-all duration-300 hover:-translate-y-0.5 cursor-pointer ${isBlockDone
                                                ? 'bg-emerald-500/12 dark:bg-emerald-500/15 border border-emerald-400/45 dark:border-emerald-400/30 text-slate-600 dark:text-slate-300 opacity-80'
                                                : proj.blockClass
                                              }`}
                                          >
                                            <div className="flex items-start gap-2 min-w-0 flex-1">
                                              {linkedTask && (
                                                <button
                                                  type="button"
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    toggleTaskDone(linkedTask.id);
                                                  }}
                                                  aria-label={isBlockDone ? 'Đánh dấu chưa xong' : 'Đánh dấu hoàn thành'}
                                                  title={isBlockDone ? 'Đánh dấu chưa xong' : 'Đánh dấu hoàn thành'}
                                                  className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-all cursor-pointer apple-press ${isBlockDone
                                                      ? 'bg-emerald-500 border-emerald-400 text-white shadow-[0_0_8px_rgba(16,185,129,0.45)] animate-apple-pop'
                                                      : 'border-current/35 bg-white/45 dark:bg-white/10 hover:border-emerald-500'
                                                    }`}
                                                >
                                                  {isBlockDone && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
                                                </button>
                                              )}
                                              <div className="min-w-0 flex-1">
                                                <p
                                                  className={`text-xs font-semibold leading-snug break-words whitespace-normal [overflow-wrap:anywhere] transition-colors ${isBlockDone ? 'line-through text-slate-500 dark:text-slate-400' : ''
                                                    }`}
                                                >
                                                  {block.title}
                                                </p>
                                                <p
                                                  className={`text-[10px] font-medium mt-0.5 break-words ${isBlockDone
                                                      ? 'text-emerald-700/85 dark:text-emerald-300/85'
                                                      : proj.metaClass
                                                    }`}
                                                >
                                                  {block.hour} · {proj.name}
                                                  {isBlockDone ? ' · Đã xong' : ''}
                                                </p>
                                              </div>
                                            </div>
                                            <div className="flex items-center gap-0.5 shrink-0">
                                              <button
                                                type="button"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  openEditScheduleModal(block);
                                                }}
                                                title="Sửa khung giờ"
                                                className="opacity-80 sm:opacity-0 sm:group-hover:opacity-100 p-1 rounded-lg hover:bg-white/40 dark:hover:bg-white/15 transition-opacity cursor-pointer"
                                              >
                                                <Pencil className="w-3 h-3" />
                                              </button>
                                              <button
                                                type="button"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  handleRemoveScheduleBlock(block.id, block.date || selectedDate);
                                                }}
                                                title="Xóa khỏi lịch"
                                                className="opacity-80 sm:opacity-0 sm:group-hover:opacity-100 p-1 rounded-lg hover:bg-rose-500/20 text-rose-600 dark:text-rose-300 transition-opacity cursor-pointer"
                                              >
                                                <Trash2 className="w-3 h-3" />
                                              </button>
                                            </div>
                                          </div>
                                        </div>
                                      );
                                    });
                                    if (isSelectedToday && !nowInserted) {
                                      items.push(
                                        <div key="now-marker-end" className="flex items-center gap-2 py-0.5">
                                          <span className="font-mono-timer text-[10px] font-bold text-rose-500 w-11 shrink-0">
                                            {nowTimeHHMM}
                                          </span>
                                          <div className="flex-1 h-[1.5px] bg-gradient-to-r from-rose-500 to-transparent relative">
                                            <span className="absolute -left-1 -top-[3px] w-2 h-2 rounded-full bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.8)]" />
                                          </div>
                                          <span className="text-[10px] font-semibold text-rose-500 shrink-0">
                                            Bây giờ
                                          </span>
                                        </div>
                                      );
                                    }
                                    return items;
                                  })()
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      </section>

                      {/* KHỐI TIỆN ÍCH (WIDGETS) Ở CỘT PHẢI */}
                      <section className="flex flex-col min-w-0 border-t border-white/50 dark:border-white/10 pt-3.5">
                        <div className="flex items-center justify-between gap-2 shrink-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <LayoutGrid className="w-4 h-4 text-indigo-600 dark:text-indigo-300 shrink-0" />
                            <h2 className="text-[13px] font-bold text-slate-900 dark:text-white truncate">
                              Tiện ích
                            </h2>
                            <span className="px-2 py-0.5 rounded-full bg-white/60 dark:bg-white/10 border border-white/70 dark:border-white/15 text-[10px] font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                              {enabledWidgets.length}/5
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => setWidgetPickerOpen((o) => !o)}
                              aria-expanded={widgetPickerOpen}
                              className={`px-2.5 py-1 rounded-full border text-[11px] font-semibold flex items-center gap-1 transition-all cursor-pointer apple-press ${widgetPickerOpen
                                ? 'bg-indigo-600 text-white border-indigo-500'
                                : 'bg-white/65 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border-white/75 dark:border-white/20 text-slate-700 dark:text-slate-200'
                                }`}
                            >
                              <SlidersHorizontal className="w-3 h-3" />
                              <span>Tùy chỉnh</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setWidgetsOpen((o) => !o)}
                              title={widgetsOpen ? 'Thu gọn Tiện ích' : 'Mở rộng Tiện ích'}
                              aria-label={widgetsOpen ? 'Thu gọn Tiện ích' : 'Mở rộng Tiện ích'}
                              aria-expanded={widgetsOpen}
                              className="p-1.5 rounded-full bg-white/65 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 text-slate-600 dark:text-slate-200 cursor-pointer apple-press"
                            >
                              <ChevronDown
                                className={`w-3.5 h-3.5 apple-chevron ${widgetsOpen ? 'rotate-180' : ''}`}
                              />
                            </button>
                          </div>
                        </div>

                        <div
                          className="apple-collapse"
                          data-open={widgetPickerOpen ? 'true' : 'false'}
                          aria-hidden={!widgetPickerOpen}
                        >
                          <div className="apple-collapse-inner">
                            <div className="pt-2.5">
                              <div className="flex flex-wrap items-center gap-1.5 p-2.5 rounded-2xl bg-white/55 dark:bg-white/[0.06] border border-white/70 dark:border-white/15">
                                {[
                                  { id: 'media', label: 'Media thiết bị' },
                                  { id: 'stats', label: 'Thống kê' },
                                  { id: 'hydration', label: 'Uống nước' },
                                  { id: 'scratch', label: 'Nháp nhanh' },
                                  { id: 'links', label: 'Truy cập web' },
                                ].map((w) => {
                                  const active = enabledWidgets.includes(w.id);
                                  return (
                                    <button
                                      type="button"
                                      key={w.id}
                                      onClick={() => toggleWidget(w.id)}
                                      className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold border transition-all cursor-pointer flex items-center gap-1 apple-press ${active
                                        ? 'bg-indigo-600 text-white border-indigo-500 shadow-2xs'
                                        : 'bg-white/60 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border-white/65 dark:border-white/15 text-slate-600 dark:text-slate-300'
                                        }`}
                                    >
                                      {active && <Check className="w-3 h-3" />}
                                      <span>{w.label}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div
                          className="apple-collapse"
                          data-open={widgetsOpen && enabledWidgets.length > 0 ? 'true' : 'false'}
                          aria-hidden={!(widgetsOpen && enabledWidgets.length > 0)}
                        >
                          <div className="apple-collapse-inner">
                            {enabledWidgets.length > 0 && (
                              <div className="grid grid-cols-1 gap-3 min-w-0 pt-2.5 pb-1 px-0.5 -mx-0.5">
                                {/* WIDGET 1: REALTIME DEVICE MEDIA (HIỆN ĐẠI KIỂU APPLE MUSIC / SPOTIFY) */}
                                {enabledWidgets.includes('media') && (
                                  <div
                                    className={`relative overflow-hidden rounded-3xl p-3.5 min-w-0 flex flex-col gap-3 ${GLASS_CARD}`}
                                  >
                                    {/* Phông nền mờ động lấy màu theo ảnh bìa bài hát */}
                                    {deviceMedia.active && deviceMedia.artworkDataUrl && (
                                      <div
                                        aria-hidden="true"
                                        className="pointer-events-none absolute -inset-4 bg-cover bg-center opacity-25 dark:opacity-30 blur-2xl scale-125 transition-all duration-700"
                                        style={{ backgroundImage: `url("${deviceMedia.artworkDataUrl}")` }}
                                      />
                                    )}

                                    <div className="relative z-10 flex items-center justify-between gap-2 min-w-0">
                                      <div className="flex items-center gap-1.5 min-w-0">
                                        <span
                                          className={`w-2 h-2 rounded-full shrink-0 ${deviceMedia.active && deviceMedia.status === 'Playing'
                                            ? 'bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.85)]'
                                            : 'bg-slate-400'
                                            }`}
                                        />
                                        <span className="text-[11px] font-bold tracking-tight text-slate-800 dark:text-slate-100 truncate">
                                          Media thiết bị
                                        </span>
                                        {deviceMedia.active && deviceMedia.app && (
                                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-700 dark:text-emerald-300 text-[9.5px] font-bold truncate max-w-[90px]">
                                            {deviceMedia.app}
                                          </span>
                                        )}
                                        {isUsingRemoteApi() && mediaBridgeUrl && (
                                          <span
                                            title={`Đang kết nối Local Media Bridge: ${mediaBridgeUrl}`}
                                            className="px-1.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/30 text-sky-700 dark:text-sky-300 text-[9px] font-bold shrink-0"
                                          >
                                            Bridge
                                          </span>
                                        )}
                                      </div>

                                      <div className="flex items-center gap-1 shrink-0">
                                        {deviceMedia.active && (
                                          <button
                                            type="button"
                                            onClick={() => setLyricsOpen((o) => !o)}
                                            title="Hiển thị lời bài hát"
                                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold flex items-center gap-1 border cursor-pointer transition-all ${lyricsOpen
                                              ? 'bg-[#0071E3] text-white border-[#0071E3] shadow-2xs'
                                              : 'bg-white/65 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border-white/70 dark:border-white/15 text-slate-700 dark:text-slate-200'
                                              }`}
                                          >
                                            <AlignLeft className="w-2.5 h-2.5" />
                                            <span>Lời</span>
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => setMediaFullscreen(true)}
                                          title="Mở Media toàn màn hình"
                                          aria-label="Mở Media toàn màn hình"
                                          className="p-1.5 rounded-full bg-white/65 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/15 text-slate-700 dark:text-slate-200 cursor-pointer transition-all apple-press"
                                        >
                                          <Maximize2 className="w-3 h-3" />
                                        </button>
                                      </div>
                                    </div>

                                    {deviceMedia.active ? (
                                      <div className="relative z-10 flex flex-col gap-2.5 min-w-0">
                                        {/* Cover Art + Title + Artist */}
                                        <div className="flex items-center gap-3 min-w-0">
                                          <div className="relative shrink-0">
                                            {deviceMedia.artworkDataUrl ? (
                                              <img
                                                src={deviceMedia.artworkDataUrl}
                                                alt={deviceMedia.title || 'Album art'}
                                                className="w-14 h-14 rounded-2xl object-cover shadow-[0_8px_20px_rgba(15,23,42,0.2)] border border-white/65 dark:border-white/20"
                                              />
                                            ) : (
                                              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 via-teal-500 to-indigo-600 text-white flex items-center justify-center shadow-[0_8px_20px_rgba(16,185,129,0.28)] border border-white/40">
                                                <Music className="w-6 h-6" />
                                              </div>
                                            )}
                                            {deviceMedia.status === 'Playing' && (
                                              <span
                                                aria-hidden="true"
                                                className="absolute -bottom-1 -right-1 px-1.5 py-0.5 rounded-full bg-emerald-500 text-white text-[8px] font-bold tracking-wider shadow-sm flex items-end gap-0.5 h-4"
                                              >
                                                <span className="w-0.5 h-2 bg-white rounded-full animate-pulse" />
                                                <span className="w-0.5 h-3 bg-white rounded-full animate-pulse" />
                                                <span className="w-0.5 h-1.5 bg-white rounded-full animate-pulse" />
                                              </span>
                                            )}
                                          </div>

                                          <div className="min-w-0 flex-1">
                                            <p className="text-[12.5px] font-bold leading-snug text-slate-900 dark:text-white break-words [overflow-wrap:anywhere] line-clamp-2">
                                              {deviceMedia.title || 'Đang phát trên thiết bị'}
                                            </p>
                                            <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate mt-0.5">
                                              {deviceMedia.artist || deviceMedia.album || 'Thiết bị hệ thống'}
                                            </p>
                                          </div>
                                        </div>

                                        {/* Thanh timeline bài hát tối giản, kéo thả tua đến mốc bất kỳ */}
                                        {mediaDisplayEndSec > 0 ? (
                                          <div className="flex flex-col gap-1">
                                            <div className="relative h-4 flex items-center group/seek">
                                              <div className="w-full h-1.5 rounded-full bg-slate-900/12 dark:bg-white/15 overflow-hidden">
                                                <div
                                                  className="h-full rounded-full bg-slate-800 dark:bg-white/90 transition-[width] duration-150"
                                                  style={{ width: `${mediaDisplayPercent.toFixed(1)}%` }}
                                                />
                                              </div>
                                              <div
                                                aria-hidden="true"
                                                className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-slate-900 dark:bg-white shadow-sm opacity-0 group-hover/seek:opacity-100 transition-opacity"
                                                style={{ left: `${mediaDisplayPercent.toFixed(1)}%` }}
                                              />
                                              <input
                                                type="range"
                                                min={0}
                                                max={mediaDisplayEndSec}
                                                step={1}
                                                value={mediaDisplayPosSec}
                                                aria-label="Tua thời gian bài hát"
                                                onPointerDown={() => {
                                                  mediaSeekingRef.current = true;
                                                }}
                                                onChange={(e) => {
                                                  const nextSec = Number(e.target.value);
                                                  if (mediaSeekingRef.current) {
                                                    setMediaSeekPos(nextSec);
                                                  } else {
                                                    handleMediaSeekCommit(nextSec);
                                                  }
                                                }}
                                                onPointerUp={(e) => handleMediaSeekCommit(e.currentTarget.value)}
                                                onTouchEnd={(e) => handleMediaSeekCommit(e.currentTarget.value)}
                                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                              />
                                            </div>
                                            <div className="flex items-center justify-between text-[10px] font-mono-timer font-semibold text-slate-500 dark:text-slate-400">
                                              <span>{formatDurationMMSS(mediaDisplayPosSec)}</span>
                                              <span>{formatDurationMMSS(mediaDisplayEndSec)}</span>
                                            </div>
                                          </div>
                                        ) : (
                                          <div className="text-[10px] font-mono-timer font-semibold text-slate-500 dark:text-slate-400">
                                            {formatDurationMMSS(mediaDisplayPosSec)}
                                          </div>
                                        )}

                                        {/* Điều khiển phát nhạc + Thanh chỉnh âm lượng + Lời bài hát */}
                                        <div className="flex flex-col">
                                          <div className="flex items-center justify-between gap-2 pt-0.5">
                                            <div className="flex items-center gap-1.5">
                                              <button
                                                type="button"
                                                disabled={mediaControlBusy}
                                                onClick={() => handleDeviceMediaControl('prev')}
                                                title="Bài trước"
                                                className="w-7 h-7 rounded-full bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/15 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer apple-press"
                                              >
                                                <SkipBack className="w-3.5 h-3.5" />
                                              </button>
                                              <button
                                                type="button"
                                                disabled={mediaControlBusy}
                                                onClick={() => handleDeviceMediaControl('toggle')}
                                                title={deviceMedia.status === 'Playing' ? 'Tạm dừng' : 'Phát'}
                                                className="w-8 h-8 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white flex items-center justify-center shadow-[0_4px_14px_rgba(0,113,227,0.35)] cursor-pointer apple-press"
                                              >
                                                {deviceMedia.status === 'Playing' ? (
                                                  <Pause className="w-3.5 h-3.5" />
                                                ) : (
                                                  <Play className="w-3.5 h-3.5" />
                                                )}
                                              </button>
                                              <button
                                                type="button"
                                                disabled={mediaControlBusy}
                                                onClick={() => handleDeviceMediaControl('next')}
                                                title="Bài tiếp theo"
                                                className="w-7 h-7 rounded-full bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/15 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer apple-press"
                                              >
                                                <SkipForward className="w-3.5 h-3.5" />
                                              </button>
                                            </div>

                                            {/* Thanh chỉnh âm lượng hệ thống */}
                                            <div className="flex items-center gap-1.5 flex-1 min-w-0 max-w-[148px] px-2 py-1 rounded-full bg-white/60 dark:bg-white/10 border border-white/70 dark:border-white/15">
                                              <button
                                                type="button"
                                                onClick={handleToggleMute}
                                                title={deviceMedia.muted ? 'Bật âm thanh' : 'Tắt tiếng'}
                                                className="text-slate-600 dark:text-slate-300 hover:text-indigo-600 cursor-pointer shrink-0"
                                              >
                                                {deviceMedia.muted || (deviceMedia.volume ?? 50) === 0 ? (
                                                  <VolumeX className="w-3.5 h-3.5 text-rose-500" />
                                                ) : (
                                                  <Volume2 className="w-3.5 h-3.5" />
                                                )}
                                              </button>
                                              <input
                                                type="range"
                                                min={0}
                                                max={100}
                                                value={deviceMedia.muted ? 0 : deviceMedia.volume ?? 50}
                                                onPointerDown={() => {
                                                  mediaVolumeDraggingRef.current = true;
                                                }}
                                                onChange={(e) => handleVolumeChange(e.target.value)}
                                                aria-label="Âm lượng thiết bị"
                                                className="w-0 flex-1 min-w-0 accent-[#0071E3] h-1 cursor-pointer"
                                              />
                                              <span className="text-[9.5px] font-mono-timer font-bold text-slate-600 dark:text-slate-300 w-6 text-right shrink-0">
                                                {deviceMedia.muted ? 0 : deviceMedia.volume ?? 50}%
                                              </span>
                                            </div>
                                          </div>

                                          {/* Khung hiển thị Lời bài hát (Lyrics) */}
                                          <div
                                            className="apple-collapse"
                                            data-open={lyricsOpen ? 'true' : 'false'}
                                            aria-hidden={!lyricsOpen}
                                          >
                                            <div className="apple-collapse-inner">
                                              <div className="pt-2.5">
                                                <div className="rounded-2xl bg-white/65 dark:bg-slate-900/65 backdrop-blur-xl border border-white/75 dark:border-white/15 p-2.5 flex flex-col gap-1.5">
                                                  <div className="flex items-center justify-between gap-2 pb-1 border-b border-white/50 dark:border-white/10">
                                                    <span className="text-[10.5px] font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1 min-w-0 truncate">
                                                      <AlignLeft className="w-3 h-3 shrink-0" />
                                                      <span className="truncate">
                                                        Lời bài hát {lyricsState.source ? `· ${lyricsState.source}` : ''}
                                                      </span>
                                                    </span>
                                                    <div className="flex items-center gap-1.5 shrink-0">
                                                      {lyricsAutoFocusPaused &&
                                                        lyricsState.syncedLines.length > 0 &&
                                                        activeLyricIdx >= 0 && (
                                                          <button
                                                            type="button"
                                                            onClick={resumeLyricsAutoFocus}
                                                            className="px-2 py-0.5 rounded-full bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-200 text-[9.5px] font-semibold cursor-pointer apple-press"
                                                          >
                                                            Focus
                                                          </button>
                                                        )}
                                                      <button
                                                        type="button"
                                                        onClick={() => setLyricsOpen(false)}
                                                        className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer apple-press"
                                                      >
                                                        <X className="w-3 h-3" />
                                                      </button>
                                                    </div>
                                                  </div>

                                                  {renderLyricsStage({
                                                    compact: true,
                                                    containerRef: compactLyricsContainerRef,
                                                    activeLineRef: compactActiveLyricRef,
                                                  })}
                                                </div>
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                    ) : deviceMedia.supported === false ? (
                                      <div className="relative z-10">{renderMediaBridgeBox({ compact: true })}</div>
                                    ) : (
                                      <div className="relative z-10 flex flex-col gap-2.5">
                                        <div className="flex items-center gap-2.5 py-0.5 min-w-0">
                                          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500/20 to-sky-500/20 border border-white/70 dark:border-white/15 flex items-center justify-center text-indigo-600 dark:text-indigo-300 shrink-0">
                                            <Music className="w-5 h-5" />
                                          </div>
                                          <div className="min-w-0 flex-1">
                                            <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                                              Chưa phát media trên thiết bị
                                            </p>
                                            <p className="text-[10.5px] text-slate-500 dark:text-slate-400 break-words mt-0.5">
                                              Mở Spotify / YouTube để xem ảnh bìa, lời bài hát và đồng bộ realtime.
                                            </p>
                                          </div>
                                        </div>
                                        {/* Thanh âm lượng hệ thống ngay cả khi idle */}
                                        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-full bg-white/55 dark:bg-white/10 border border-white/70 dark:border-white/15">
                                          <button
                                            type="button"
                                            onClick={handleToggleMute}
                                            title={deviceMedia.muted ? 'Bật âm thanh' : 'Tắt tiếng'}
                                            className="text-slate-600 dark:text-slate-300 hover:text-indigo-600 cursor-pointer shrink-0"
                                          >
                                            {deviceMedia.muted || (deviceMedia.volume ?? 50) === 0 ? (
                                              <VolumeX className="w-3.5 h-3.5 text-rose-500" />
                                            ) : (
                                              <Volume2 className="w-3.5 h-3.5" />
                                            )}
                                          </button>
                                          <input
                                            type="range"
                                            min={0}
                                            max={100}
                                            value={deviceMedia.muted ? 0 : deviceMedia.volume ?? 50}
                                            onPointerDown={() => {
                                              mediaVolumeDraggingRef.current = true;
                                            }}
                                            onChange={(e) => handleVolumeChange(e.target.value)}
                                            aria-label="Âm lượng thiết bị"
                                            className="w-0 flex-1 min-w-0 accent-[#0071E3] h-1 cursor-pointer"
                                          />
                                          <span className="text-[10px] font-mono-timer font-bold text-slate-600 dark:text-slate-300 w-7 text-right shrink-0">
                                            {deviceMedia.muted ? 0 : deviceMedia.volume ?? 50}%
                                          </span>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                )}

                                {/* WIDGET 2: THỐNG KÊ NĂNG SUẤT HIỆN ĐẠI (VÒNG TIẾN ĐỘ + BENTO TILES) */}
                                {enabledWidgets.includes('stats') && (() => {
                                  const dayTasks = tasksByDateMap[selectedDate] || [];
                                  const doneCount = dayTasks.filter((t) => t.done).length;
                                  const pct = dayTasks.length > 0 ? Math.round((doneCount / dayTasks.length) * 100) : 0;
                                  const r = 15;
                                  const circ = 2 * Math.PI * r;
                                  const offset = circ - (pct / 100) * circ;
                                  return (
                                    <div className={`rounded-3xl p-3.5 min-w-0 flex flex-col gap-3 ${GLASS_CARD}`}>
                                      <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2 min-w-0">
                                          <div className="w-7 h-7 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
                                            <BarChart3 className="w-3.5 h-3.5" />
                                          </div>
                                          <div className="min-w-0">
                                            <div className="text-[11.5px] font-bold text-slate-800 dark:text-slate-100 truncate">
                                              Hiệu suất {formatTaskDateMilestone(selectedDate, systemTodayKey).short}
                                            </div>
                                            <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                              {dayTasks.length > 0 ? `${doneCount}/${dayTasks.length} công việc xong` : 'Sẵn sàng bứt tốc'}
                                            </div>
                                          </div>
                                        </div>

                                        <div className="relative w-10 h-10 shrink-0 flex items-center justify-center">
                                          <svg className="w-10 h-10 -rotate-90" viewBox="0 0 38 38">
                                            <circle
                                              cx="19"
                                              cy="19"
                                              r={r}
                                              fill="none"
                                              stroke="currentColor"
                                              strokeWidth="3.5"
                                              className="text-slate-900/10 dark:text-white/15"
                                            />
                                            <circle
                                              cx="19"
                                              cy="19"
                                              r={r}
                                              fill="none"
                                              stroke="currentColor"
                                              strokeWidth="3.5"
                                              strokeLinecap="round"
                                              strokeDasharray={circ}
                                              strokeDashoffset={offset}
                                              className="text-indigo-500 transition-all duration-500"
                                            />
                                          </svg>
                                          <span className="absolute text-[9.5px] font-bold text-slate-800 dark:text-white">
                                            {pct}%
                                          </span>
                                        </div>
                                      </div>

                                      <div className="grid grid-cols-3 gap-2">
                                        <div className="rounded-2xl bg-gradient-to-b from-white/70 to-white/40 dark:from-white/10 dark:to-white/[0.04] border border-white/70 dark:border-white/10 p-2 text-center">
                                          <div className="text-sm font-bold text-indigo-700 dark:text-indigo-300">
                                            {doneCount}/{dayTasks.length}
                                          </div>
                                          <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                                            Công việc
                                          </div>
                                        </div>
                                        <div className="rounded-2xl bg-gradient-to-b from-white/70 to-white/40 dark:from-white/10 dark:to-white/[0.04] border border-white/70 dark:border-white/10 p-2 text-center">
                                          <div className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
                                            {scheduledHoursCount}
                                          </div>
                                          <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                                            Khung giờ
                                          </div>
                                        </div>
                                        <div className="rounded-2xl bg-gradient-to-b from-white/70 to-white/40 dark:from-white/10 dark:to-white/[0.04] border border-white/70 dark:border-white/10 p-2 text-center">
                                          <div className="text-sm font-bold text-rose-600 dark:text-rose-300">
                                            {pomodoroSessionsByDate[systemTodayKey] || 0}
                                          </div>
                                          <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                                            Pomodoro
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })()}

                                {/* WIDGET 3: UỐNG NƯỚC HIỆN ĐẠI (THANH MỰC NƯỚC + CAPSULES) */}
                                {enabledWidgets.includes('hydration') && (() => {
                                  const cups = waterByDate[systemTodayKey] || 0;
                                  const ml = cups * 250;
                                  const waterPct = Math.min(100, Math.round((cups / 8) * 100));
                                  return (
                                    <div className={`rounded-3xl p-3.5 min-w-0 flex flex-col gap-2.5 ${GLASS_CARD}`}>
                                      <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2 min-w-0">
                                          <div className="w-7 h-7 rounded-xl bg-sky-500/15 text-sky-500 flex items-center justify-center shrink-0">
                                            <Droplets className="w-3.5 h-3.5" />
                                          </div>
                                          <div className="min-w-0">
                                            <div className="text-[11.5px] font-bold text-slate-800 dark:text-slate-100 truncate">
                                              Uống nước hôm nay
                                            </div>
                                            <div className="text-[10px] font-semibold text-sky-600 dark:text-sky-300">
                                              {ml} / 2000 ml ({waterPct}%)
                                            </div>
                                          </div>
                                        </div>

                                        <div className="flex items-center gap-1 shrink-0">
                                          <button
                                            type="button"
                                            onClick={() => updateWaterCount(-1)}
                                            title="Giảm 1 ly"
                                            className="w-7 h-7 rounded-full bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/15 flex items-center justify-center cursor-pointer apple-press"
                                          >
                                            <Minus className="w-3 h-3" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => updateWaterCount(1)}
                                            title="Thêm 1 ly (+250ml)"
                                            className="w-7 h-7 rounded-full bg-gradient-to-b from-sky-400 to-sky-600 hover:from-sky-500 hover:to-sky-700 text-white flex items-center justify-center shadow-sm cursor-pointer apple-press"
                                          >
                                            <Plus className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      </div>

                                      <div className="h-2 w-full rounded-full bg-sky-500/10 dark:bg-white/10 overflow-hidden">
                                        <div
                                          className="h-full rounded-full bg-gradient-to-r from-sky-400 via-cyan-400 to-blue-500 transition-all duration-300"
                                          style={{ width: `${waterPct}%` }}
                                        />
                                      </div>

                                      <div className="grid grid-cols-8 gap-1">
                                        {Array.from({ length: 8 }, (_, idx) => {
                                          const filled = idx < cups;
                                          return (
                                            <button
                                              type="button"
                                              key={idx}
                                              onClick={() =>
                                                setWaterByDate((prev) => ({
                                                  ...prev,
                                                  [systemTodayKey]: idx + 1,
                                                }))
                                              }
                                              className={`h-5 rounded-lg border transition-all cursor-pointer ${filled
                                                ? 'bg-gradient-to-b from-sky-400 to-sky-500 border-sky-300 shadow-[0_2px_8px_rgba(14,165,233,0.4)]'
                                                : 'bg-white/45 dark:bg-white/5 border-white/65 dark:border-white/15 hover:bg-sky-500/20'
                                                }`}
                                              title={`${(idx + 1) * 250}ml`}
                                            />
                                          );
                                        })}
                                      </div>
                                    </div>
                                  );
                                })()}

                                {/* WIDGET 4: NHÁP NHANH HIỆN ĐẠI */}
                                {enabledWidgets.includes('scratch') && (
                                  <div className={`rounded-3xl p-3.5 min-w-0 flex flex-col gap-2.5 ${GLASS_CARD}`}>
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-2 min-w-0">
                                        <div className="w-7 h-7 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
                                          <FileText className="w-3.5 h-3.5" />
                                        </div>
                                        <span className="text-[11.5px] font-bold text-slate-800 dark:text-slate-100 truncate">
                                          Nháp nhanh
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-1 shrink-0">
                                        <button
                                          type="button"
                                          disabled={!quickScratch.trim()}
                                          onClick={handleScratchToTask}
                                          className="px-2.5 py-1 rounded-full bg-white/70 hover:bg-white disabled:opacity-40 dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/15 text-[10px] font-semibold text-indigo-700 dark:text-indigo-300 cursor-pointer apple-press"
                                        >
                                          + Việc
                                        </button>
                                        <button
                                          type="button"
                                          disabled={!quickScratch.trim()}
                                          onClick={handleScratchToNote}
                                          className="px-2.5 py-1 rounded-full bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-40 text-white text-[10px] font-semibold cursor-pointer shadow-2xs apple-press"
                                        >
                                          Lưu Ghi chú
                                        </button>
                                      </div>
                                    </div>

                                    <textarea
                                      rows={2}
                                      value={quickScratch}
                                      onChange={(e) => setQuickScratch(e.target.value)}
                                      placeholder="Ghi vội ý tưởng hoặc đầu việc rồi lưu nhanh..."
                                      className="w-full resize-none rounded-2xl bg-white/55 dark:bg-white/[0.06] border border-white/70 dark:border-white/15 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-indigo-400"
                                    />
                                  </div>
                                )}

                                {/* WIDGET 5: TRUY CẬP NHANH TRANG WEB LƯU SẴN */}
                                {enabledWidgets.includes('links') && (
                                  <div className={`rounded-3xl p-3.5 min-w-0 flex flex-col gap-2.5 ${GLASS_CARD}`}>
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-2 min-w-0">
                                        <div className="w-7 h-7 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                                          <Globe className="w-3.5 h-3.5" />
                                        </div>
                                        <div className="min-w-0">
                                          <span className="text-[11.5px] font-bold text-slate-800 dark:text-slate-100 truncate block">
                                            Truy cập web nhanh
                                          </span>
                                        </div>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => setQuickLinkAddOpen((o) => !o)}
                                        aria-expanded={quickLinkAddOpen}
                                        className={`px-2.5 py-1 rounded-full border text-[10px] font-semibold flex items-center gap-1 transition-all cursor-pointer apple-press shrink-0 ${quickLinkAddOpen
                                            ? 'bg-indigo-600 text-white border-indigo-500'
                                            : 'bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border-white/75 dark:border-white/15 text-indigo-700 dark:text-indigo-300'
                                          }`}
                                      >
                                        <Plus
                                          className={`w-3 h-3 apple-chevron ${quickLinkAddOpen ? 'rotate-45' : ''}`}
                                        />
                                        <span>{quickLinkAddOpen ? 'Đóng' : 'Thêm web'}</span>
                                      </button>
                                    </div>

                                    <div
                                      className={`apple-collapse ${quickLinkAddOpen ? 'mt-0' : '-mt-2.5'}`}
                                      data-open={quickLinkAddOpen ? 'true' : 'false'}
                                      aria-hidden={!quickLinkAddOpen}
                                    >
                                      <div className="apple-collapse-inner">
                                        <form
                                          onSubmit={handleAddQuickLink}
                                          className="rounded-2xl bg-white/55 dark:bg-white/[0.06] border border-white/70 dark:border-white/15 p-2.5 flex flex-col gap-2"
                                        >
                                          <input
                                            type="text"
                                            value={quickLinkTitleInput}
                                            onChange={(e) => setQuickLinkTitleInput(e.target.value)}
                                            placeholder="Tên trang web (vd: Notion)..."
                                            aria-label="Tên trang web"
                                            className="w-full px-2.5 py-1.5 rounded-xl bg-white/75 dark:bg-white/10 border border-white/75 dark:border-white/15 text-[11px] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-indigo-400"
                                          />
                                          <div className="flex items-center gap-1.5 min-w-0">
                                            <input
                                              type="text"
                                              value={quickLinkUrlInput}
                                              onChange={(e) => setQuickLinkUrlInput(e.target.value)}
                                              placeholder="https://notion.so..."
                                              aria-label="URL trang web"
                                              className="w-0 flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-white/75 dark:bg-white/10 border border-white/75 dark:border-white/15 text-[11px] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-indigo-400"
                                            />
                                            <button
                                              type="submit"
                                              className="px-3 py-1.5 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[10.5px] font-semibold cursor-pointer shrink-0 apple-press"
                                            >
                                              Lưu
                                            </button>
                                          </div>
                                        </form>
                                      </div>
                                    </div>

                                    {quickLinks.length === 0 ? (
                                      <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center py-2">
                                        Chưa có trang web nào. Bấm "+ Thêm web" để lưu lối tắt.
                                      </p>
                                    ) : (
                                      <div className="grid grid-cols-2 gap-2 min-w-0">
                                        {quickLinks.map((item) => {
                                          const host = getQuickLinkHostname(item.url);
                                          return (
                                            <a
                                              key={item.id}
                                              href={item.url}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              title={`${item.title} (${host})`}
                                              className="group relative flex items-center gap-2 p-2 rounded-2xl bg-white/55 hover:bg-white/85 dark:bg-white/[0.06] dark:hover:bg-white/15 border border-white/70 dark:border-white/15 min-w-0 transition-all duration-200 apple-press"
                                            >
                                              <div className="w-7 h-7 rounded-xl bg-white/85 dark:bg-white/10 border border-white/80 dark:border-white/15 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs">
                                                <img
                                                  src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`}
                                                  alt=""
                                                  className="w-4 h-4 rounded-xs object-contain"
                                                  onError={(e) => {
                                                    e.currentTarget.style.display = 'none';
                                                  }}
                                                />
                                              </div>
                                              <div className="min-w-0 flex-1 pr-3">
                                                <div className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate leading-tight">
                                                  {item.title}
                                                </div>
                                                <div className="text-[9.5px] text-slate-500 dark:text-slate-400 truncate mt-0.5 flex items-center gap-0.5">
                                                  <span className="truncate">{host}</span>
                                                  <ExternalLink className="w-2.5 h-2.5 opacity-0 group-hover:opacity-75 transition-opacity shrink-0" />
                                                </div>
                                              </div>
                                              <button
                                                type="button"
                                                onClick={(e) => {
                                                  e.preventDefault();
                                                  e.stopPropagation();
                                                  handleRemoveQuickLink(item.id);
                                                }}
                                                aria-label={`Xóa ${item.title}`}
                                                title="Xóa khỏi truy cập nhanh"
                                                className="absolute top-1.5 right-1.5 opacity-0 group-hover:opacity-100 p-0.5 rounded-full hover:bg-rose-500/15 text-slate-400 hover:text-rose-500 transition-opacity cursor-pointer"
                                              >
                                                <X className="w-3 h-3" />
                                              </button>
                                            </a>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </section>
                    </div>
                  </aside>

                  {/* MODAL: TẠO / CHỈNH SỬA CÔNG VIỆC */}
                  {editingTask && (
                    <div
                      onClick={() => setEditingTask(null)}
                      className="fixed inset-0 z-50 bg-slate-950/35 backdrop-blur-md flex items-center justify-center p-4 animate-apple-backdrop"
                    >
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className={`w-full max-w-md rounded-3xl ${GLASS_PANEL} p-5 flex flex-col gap-4 animate-apple-sheet`}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <h3 className="text-sm font-bold">
                              {editingTask.isNew ? 'Tạo công việc mới' : 'Chỉnh sửa công việc'}
                            </h3>
                            <p className="text-xs text-slate-600 dark:text-slate-300">
                              Cập nhật nội dung, dự án, ưu tiên và thẻ
                            </p>
                          </div>
                          <button
                            onClick={() => setEditingTask(null)}
                            className="p-1.5 rounded-xl hover:bg-white/60 dark:hover:bg-white/10 text-slate-500 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <form onSubmit={handleSaveTaskModal} className="flex flex-col gap-3.5">
                          <div className="flex flex-col gap-1.5">
                            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              Tên công việc
                            </label>
                            <input
                              type="text"
                              autoFocus
                              value={editingTask.title}
                              onChange={(e) =>
                                setEditingTask((prev) => ({ ...prev, title: e.target.value }))
                              }
                              placeholder="Nhập tên công việc..."
                              className="w-full px-3.5 py-2.5 rounded-2xl bg-white/65 dark:bg-white/10 border border-white/75 dark:border-white/20 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-400"
                            />
                          </div>

                          <div className="flex flex-col gap-1.5">
                            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              Dự án
                            </label>
                            <div className="grid grid-cols-3 gap-2">
                              {PROJECTS.map((p) => (
                                <button
                                  type="button"
                                  key={p.id}
                                  onClick={() =>
                                    setEditingTask((prev) => ({ ...prev, projectId: p.id }))
                                  }
                                  className={`py-2 px-2.5 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1.5 border apple-press cursor-pointer ${editingTask.projectId === p.id
                                    ? 'border-indigo-400 bg-white/85 dark:bg-white/20 text-indigo-700 dark:text-white shadow-xs'
                                    : 'border-white/60 dark:border-white/15 bg-white/35 dark:bg-white/5 text-slate-600 dark:text-slate-300'
                                    }`}
                                >
                                  <span className={`w-2 h-2 rounded-full ${p.dotClass}`} />
                                  {p.name}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="flex flex-col gap-1.5">
                            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              Mức độ ưu tiên
                            </label>
                            <div className="grid grid-cols-3 gap-2">
                              {['Cao', 'Trung bình', 'Thấp'].map((prio) => (
                                <button
                                  type="button"
                                  key={prio}
                                  onClick={() =>
                                    setEditingTask((prev) => ({ ...prev, priority: prio }))
                                  }
                                  className={`py-1.5 px-2.5 rounded-xl text-[11px] font-semibold border apple-press cursor-pointer ${editingTask.priority === prio
                                    ? 'border-indigo-400 bg-indigo-600/90 text-white shadow-xs'
                                    : 'border-white/60 dark:border-white/15 bg-white/40 dark:bg-white/5 text-slate-600 dark:text-slate-300'
                                    }`}
                                >
                                  {prio}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div className="flex flex-col gap-1.5">
                              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                Ngày thực hiện
                              </label>
                              <input
                                type="date"
                                value={editingTask.date || selectedDate}
                                onChange={(e) =>
                                  setEditingTask((prev) => ({
                                    ...prev,
                                    date: e.target.value || selectedDate,
                                  }))
                                }
                                className="w-full px-3 py-2 rounded-xl bg-white/65 dark:bg-white/10 border border-white/75 dark:border-white/20 text-xs focus:outline-none focus:border-indigo-400"
                              />
                            </div>
                            <div className="flex flex-col gap-1.5">
                              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                Thẻ (#tag)
                              </label>
                              <input
                                type="text"
                                value={editingTask.tag}
                                onChange={(e) =>
                                  setEditingTask((prev) => ({ ...prev, tag: e.target.value }))
                                }
                                placeholder="Frontend, UI/UX..."
                                className="w-full px-3 py-2 rounded-xl bg-white/65 dark:bg-white/10 border border-white/75 dark:border-white/20 text-xs focus:outline-none focus:border-indigo-400"
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/45 dark:border-white/10">
                            {!editingTask.isNew ? (
                              <button
                                type="button"
                                onClick={() => handleDeleteTask(editingTask.id)}
                                className="px-3.5 py-2 rounded-full bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-1.5 apple-press cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Xóa
                              </button>
                            ) : (
                              <span />
                            )}
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingTask(null)}
                                className="px-4 py-2 rounded-full bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 text-xs font-semibold apple-press cursor-pointer"
                              >
                                Hủy
                              </button>
                              <button
                                type="submit"
                                className="px-5 py-2 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold apple-press cursor-pointer shadow-sm"
                              >
                                {editingTask.isNew ? 'Tạo công việc' : 'Lưu thay đổi'}
                              </button>
                            </div>
                          </div>
                        </form>
                      </div>
                    </div>
                  )}

                  {/* MODAL: THÊM / SỬA LỊCH TRÌNH THEO NGÀY & GIỜ BẤT KỲ */}
                  {scheduleModal && (
                    <div
                      onClick={() => setScheduleModal(null)}
                      className="fixed inset-0 z-50 bg-slate-950/35 backdrop-blur-md flex items-center justify-center p-4 animate-apple-backdrop"
                    >
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className={`w-full max-w-md rounded-3xl ${GLASS_PANEL} p-5 flex flex-col gap-4 animate-apple-sheet`}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <h3 className="text-sm font-bold">
                              {scheduleModal.isNew ? 'Thêm khung giờ mới' : 'Chỉnh sửa khung giờ'}
                            </h3>
                            <p className="text-xs text-slate-600 dark:text-slate-300">
                              Chọn ngày và bất kỳ giờ nào bạn muốn sắp xếp
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setScheduleModal(null)}
                            className="p-1.5 rounded-xl hover:bg-white/60 dark:hover:bg-white/10 text-slate-500 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <form onSubmit={handleSaveScheduleBlock} className="flex flex-col gap-3">
                          <div className="grid grid-cols-2 gap-2.5">
                            <div className="flex flex-col gap-1">
                              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                Ngày
                              </label>
                              <input
                                type="date"
                                value={scheduleModal.date}
                                onChange={(e) =>
                                  setScheduleModal((prev) => ({
                                    ...prev,
                                    date: e.target.value || selectedDate,
                                  }))
                                }
                                className="w-full px-3 py-2 rounded-xl bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/20 text-xs font-medium focus:outline-none focus:border-indigo-400"
                              />
                            </div>
                            <div className="flex flex-col gap-1">
                              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                Giờ bắt đầu
                              </label>
                              <input
                                type="time"
                                required
                                value={scheduleModal.hour}
                                onChange={(e) =>
                                  setScheduleModal((prev) => ({ ...prev, hour: e.target.value }))
                                }
                                className="w-full px-3 py-2 rounded-xl bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/20 text-xs font-mono-timer font-semibold focus:outline-none focus:border-indigo-400"
                              />
                            </div>
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              Nội dung lịch trình
                            </label>
                            <input
                              type="text"
                              autoFocus
                              value={scheduleModal.title}
                              onChange={(e) =>
                                setScheduleModal((prev) => ({ ...prev, title: e.target.value }))
                              }
                              placeholder="Ví dụ: Deep Work, Họp team, Chạy bộ..."
                              className="w-full px-3.5 py-2.5 rounded-xl bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/20 text-xs focus:outline-none focus:border-indigo-400"
                            />
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <div className="flex items-center gap-1.5">
                              {PROJECTS.map((p) => (
                                <button
                                  type="button"
                                  key={p.id}
                                  onClick={() =>
                                    setScheduleModal((prev) => ({ ...prev, projectId: p.id }))
                                  }
                                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium flex items-center gap-1.5 border cursor-pointer transition-all ${scheduleModal.projectId === p.id
                                    ? 'border-indigo-400 bg-white/80 dark:bg-white/20 text-indigo-700 dark:text-white'
                                    : 'border-white/60 dark:border-white/15 bg-white/35 dark:bg-white/5 text-slate-600 dark:text-slate-300'
                                    }`}
                                >
                                  <span className={`w-2 h-2 rounded-full ${p.dotClass}`} />
                                  {p.name}
                                </button>
                              ))}
                            </div>

                            <div className="flex items-center gap-2 ml-auto">
                              {!scheduleModal.isNew && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleRemoveScheduleBlock(scheduleModal.id, scheduleModal.date)
                                  }
                                  className="px-3 py-1.5 rounded-full bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-300 text-xs font-semibold cursor-pointer"
                                >
                                  Xóa
                                </button>
                              )}
                              <button
                                type="submit"
                                className="px-4 py-1.5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold cursor-pointer shadow-sm apple-press"
                              >
                                {scheduleModal.isNew ? 'Lưu lịch' : 'Cập nhật'}
                              </button>
                            </div>
                          </div>
                        </form>

                        {scheduleModal.isNew && (
                          <div className="border-t border-white/50 dark:border-white/10 pt-3 flex flex-col gap-2">
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                              Hoặc gán nhanh Task chưa xong vào {scheduleModal.hour || 'giờ đã chọn'}
                            </span>
                            <div className="max-h-36 overflow-y-auto liquid-scroll flex flex-col gap-1.5">
                              {tasks
                                .filter((t) => !t.done)
                                .map((t) => (
                                  <button
                                    type="button"
                                    key={t.id}
                                    onClick={() =>
                                      createOrUpdateScheduleBlock({
                                        isNew: true,
                                        date: scheduleModal.date,
                                        hour: scheduleModal.hour,
                                        title: t.title,
                                        projectId: t.projectId,
                                        duration: scheduleModal.duration || t.duration || '45p',
                                        taskId: t.id,
                                      })
                                    }
                                    className="text-left px-3 py-2 rounded-xl bg-white/50 hover:bg-white/80 dark:bg-white/5 dark:hover:bg-white/15 border border-white/60 dark:border-white/15 text-xs flex items-center justify-between gap-2 transition-all cursor-pointer"
                                  >
                                    <span className="break-words [overflow-wrap:anywhere] line-clamp-2 font-medium flex-1 min-w-0">{t.title}</span>
                                    <span className="text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
                                      {projectMap[t.projectId]?.name}
                                    </span>
                                  </button>
                                ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* MODAL: TẠO / CHỈNH SỬA MỤC TIÊU TRỌNG TÂM */}
                  {editingGoal && (
                    <div
                      onClick={() => setEditingGoal(null)}
                      className="fixed inset-0 z-50 bg-slate-950/35 backdrop-blur-md flex items-center justify-center p-4 animate-apple-backdrop"
                    >
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className={`w-full max-w-md rounded-3xl ${GLASS_PANEL} p-5 flex flex-col gap-4 animate-apple-sheet`}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <h3 className="text-sm font-bold">
                              {editingGoal.isNew ? 'Thêm mục tiêu trọng tâm' : 'Chỉnh sửa mục tiêu'}
                            </h3>
                            <p className="text-xs text-slate-600 dark:text-slate-300">
                              Đồng bộ realtime cho ngày {editingGoal.date}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setEditingGoal(null)}
                            className="p-1.5 rounded-xl hover:bg-white/60 dark:hover:bg-white/10 text-slate-500 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <form onSubmit={handleSaveGoal} className="flex flex-col gap-3">
                          <div className="grid grid-cols-2 gap-2.5">
                            <div className="flex flex-col gap-1">
                              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                Nhãn mục tiêu
                              </label>
                              <input
                                type="text"
                                value={editingGoal.label}
                                onChange={(e) =>
                                  setEditingGoal((prev) => ({ ...prev, label: e.target.value }))
                                }
                                placeholder="Mục tiêu #1"
                                className="w-full px-3 py-2 rounded-xl bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/20 text-xs focus:outline-none focus:border-indigo-400"
                              />
                            </div>
                            <div className="flex flex-col gap-1">
                              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                Ngày áp dụng
                              </label>
                              <input
                                type="date"
                                value={editingGoal.date}
                                onChange={(e) =>
                                  setEditingGoal((prev) => ({
                                    ...prev,
                                    date: e.target.value || selectedDate,
                                  }))
                                }
                                className="w-full px-3 py-2 rounded-xl bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/20 text-xs focus:outline-none focus:border-indigo-400"
                              />
                            </div>
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              Nội dung mục tiêu
                            </label>
                            <input
                              type="text"
                              autoFocus
                              required
                              value={editingGoal.title}
                              onChange={(e) =>
                                setEditingGoal((prev) => ({ ...prev, title: e.target.value }))
                              }
                              placeholder="Nhập mục tiêu quan trọng nhất..."
                              className="w-full px-3.5 py-2.5 rounded-xl bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/20 text-xs focus:outline-none focus:border-indigo-400"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2.5">
                            <div className="flex flex-col gap-1">
                              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                Mức độ ưu tiên
                              </label>
                              <select
                                value={editingGoal.priority}
                                onChange={(e) =>
                                  setEditingGoal((prev) => ({ ...prev, priority: e.target.value }))
                                }
                                className="w-full px-3 py-2 rounded-xl bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/20 text-xs focus:outline-none cursor-pointer"
                              >
                                <option value="Cao" className="bg-white dark:bg-slate-900">Cao</option>
                                <option value="Trung bình" className="bg-white dark:bg-slate-900">Trung bình</option>
                                <option value="Thấp" className="bg-white dark:bg-slate-900">Thấp</option>
                              </select>
                            </div>
                            <div className="flex flex-col gap-1">
                              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                Ghi chú thời gian
                              </label>
                              <input
                                type="text"
                                value={editingGoal.timeHint}
                                onChange={(e) =>
                                  setEditingGoal((prev) => ({ ...prev, timeHint: e.target.value }))
                                }
                                placeholder="Ví dụ: 09:00 – 11:00"
                                className="w-full px-3 py-2 rounded-xl bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/20 text-xs focus:outline-none focus:border-indigo-400"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <div className="flex items-center gap-1.5">
                              {PROJECTS.map((p) => (
                                <button
                                  type="button"
                                  key={p.id}
                                  onClick={() =>
                                    setEditingGoal((prev) => ({ ...prev, projectId: p.id }))
                                  }
                                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium flex items-center gap-1.5 border cursor-pointer transition-all ${editingGoal.projectId === p.id
                                    ? 'border-indigo-400 bg-white/80 dark:bg-white/20 text-indigo-700 dark:text-white'
                                    : 'border-white/60 dark:border-white/15 bg-white/35 dark:bg-white/5 text-slate-600 dark:text-slate-300'
                                    }`}
                                >
                                  <span className={`w-2 h-2 rounded-full ${p.dotClass}`} />
                                  {p.name}
                                </button>
                              ))}
                            </div>

                            <div className="flex items-center gap-2 ml-auto">
                              {!editingGoal.isNew && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteGoal(editingGoal.id, editingGoal.date)}
                                  className="px-3 py-1.5 rounded-full bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-300 text-xs font-semibold cursor-pointer"
                                >
                                  Xóa
                                </button>
                              )}
                              <button
                                type="submit"
                                className="px-4 py-1.5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold cursor-pointer shadow-sm apple-press"
                              >
                                {editingGoal.isNew ? 'Tạo mục tiêu' : 'Lưu thay đổi'}
                              </button>
                            </div>
                          </div>
                        </form>
                      </div>
                    </div>
                  )}

                  {/* MODAL: TÌM KIẾM NHANH CMD + K */}
                  {searchOpen && (
                    <div
                      onClick={() => setSearchOpen(false)}
                      className="fixed inset-0 z-50 bg-slate-950/35 backdrop-blur-md flex items-start justify-center pt-20 p-4 animate-apple-backdrop"
                    >
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className={`w-full max-w-lg rounded-2xl ${GLASS_PANEL} overflow-hidden animate-apple-sheet`}
                      >
                        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-white/50 dark:border-white/10">
                          <Search className="w-4 h-4 text-slate-500 dark:text-slate-300" />
                          <input
                            type="text"
                            autoFocus
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Tìm kiếm công việc, ghi chú hoặc #tag..."
                            className="flex-1 bg-transparent text-sm focus:outline-none"
                          />
                          <kbd className="text-[10px] px-2 py-0.5 rounded-full bg-white/60 dark:bg-white/15 text-slate-600 dark:text-slate-300">
                            ESC
                          </kbd>
                        </div>

                        <div className="max-h-80 overflow-y-auto liquid-scroll p-3 flex flex-col gap-3">
                          <div>
                            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-2 mb-1">
                              Công việc
                            </div>
                            {searchResults.tasks.length === 0 ? (
                              <p className="text-xs text-slate-500 px-2 py-1">Không tìm thấy task</p>
                            ) : (
                              searchResults.tasks.map((t) => (
                                <button
                                  key={t.id}
                                  onClick={() => {
                                    setActiveTab('today');
                                    setSearchOpen(false);
                                  }}
                                  className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/60 dark:hover:bg-white/10 flex items-center justify-between text-xs cursor-pointer transition-colors"
                                >
                                  <span className={t.done ? 'line-through text-slate-400' : 'font-medium'}>
                                    {t.title}
                                  </span>
                                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                                    {projectMap[t.projectId]?.name}
                                  </span>
                                </button>
                              ))
                            )}
                          </div>

                          <div>
                            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-2 mb-1">
                              Ghi chú
                            </div>
                            {searchResults.notes.length === 0 ? (
                              <p className="text-xs text-slate-500 px-2 py-1">Không tìm thấy ghi chú</p>
                            ) : (
                              searchResults.notes.map((n) => (
                                <button
                                  key={n.id}
                                  onClick={() => {
                                    setActiveNoteId(n.id);
                                    setActiveTab('notes');
                                    setMobileNoteView('editor');
                                    setSearchOpen(false);
                                  }}
                                  className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/60 dark:hover:bg-white/10 flex items-center justify-between text-xs cursor-pointer transition-colors"
                                >
                                  <span className="font-medium">{n.title}</span>
                                  <span className="text-[10px] text-indigo-600 dark:text-indigo-300">
                                    {n.tags[0]}
                                  </span>
                                </button>
                              ))
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                </>
              )}

              {/* POPOVER: TÙY CHỈNH KÍNH LỎNG & NỀN */}
              {appearanceOpen && (
                <div
                  className={`fixed top-[68px] lg:top-[76px] left-3 right-3 sm:left-auto sm:right-6 ${sessionUser ? 'lg:right-[360px]' : 'lg:right-4'
                    } z-40 sm:w-[356px] max-h-[calc(100vh-96px)] overflow-y-auto liquid-scroll rounded-2xl ${GLASS_PANEL} p-4 flex flex-col gap-4 animate-apple-sheet`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <SlidersHorizontal className="w-4 h-4 text-indigo-600 dark:text-indigo-300" />
                      <h3 className="text-xs font-bold tracking-tight">Tùy chỉnh Kính Lỏng & Nền</h3>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          setGlassOpacity(45);
                          setGlassBlur(32);
                          setBgPresetId('aqua-lavender');
                          setCustomBgUrl('');
                          setCustomUrlInput('');
                          commitPreferencesToServer({
                            glassOpacity: 45,
                            glassBlur: 32,
                            bgPresetId: 'aqua-lavender',
                            customBgUrl: '',
                          });
                          showToast('Đã khôi phục mặc định');
                        }}
                        title="Khôi phục mặc định"
                        className="text-[11px] font-medium px-2 py-1 rounded-lg hover:bg-white/50 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        Mặc định
                      </button>
                      <button
                        onClick={() => setAppearanceOpen(false)}
                        className="p-1 rounded-lg hover:bg-white/50 dark:hover:bg-white/10 text-slate-500 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Độ trong suốt kính */}
                  <div className="flex flex-col gap-2 rounded-xl bg-white/40 dark:bg-white/5 border border-white/55 dark:border-white/10 p-3">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        Độ trong suốt hiệu ứng
                      </span>
                      <span className="font-mono-timer font-semibold text-indigo-700 dark:text-indigo-300">
                        {Math.max(10, Math.min(85, 100 - glassOpacity))}% trong suốt
                      </span>
                    </div>
                    <div className="relative h-6 flex items-center touch-none select-none">
                      <div className="w-full h-1.5 rounded-full bg-slate-900/12 dark:bg-white/15 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-indigo-600 dark:bg-indigo-400"
                          style={{
                            width: `${Math.max(0, Math.min(100, ((100 - glassOpacity - 10) / 75) * 100))}%`,
                          }}
                        />
                      </div>
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white border-2 border-indigo-600 dark:border-indigo-400 shadow-md"
                        style={{
                          left: `${Math.max(0, Math.min(100, ((100 - glassOpacity - 10) / 75) * 100))}%`,
                        }}
                      />
                      <input
                        type="range"
                        min={10}
                        max={85}
                        step={1}
                        value={Math.max(10, Math.min(85, 100 - glassOpacity))}
                        aria-label="Độ trong suốt hiệu ứng"
                        onPointerDown={beginPrefDrag}
                        onTouchStart={beginPrefDrag}
                        onChange={(e) => {
                          prefDirtyAtRef.current = Date.now();
                          setGlassOpacity(100 - Number(e.target.value));
                        }}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer touch-none"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-1.5 pt-0.5">
                      {[
                        { label: 'Mờ đục', opacity: 72 },
                        { label: 'Chuẩn', opacity: 45 },
                        { label: 'Trong veo', opacity: 20 },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          onClick={() => {
                            prefDirtyAtRef.current = Date.now();
                            setGlassOpacity(preset.opacity);
                          }}
                          className={`flex-1 py-1 rounded-lg text-[10px] font-semibold border transition-all cursor-pointer ${Math.abs(glassOpacity - preset.opacity) <= 3
                            ? 'bg-indigo-600/90 text-white border-indigo-400'
                            : 'bg-white/50 hover:bg-white/75 dark:bg-white/10 dark:hover:bg-white/20 border-white/60 dark:border-white/15 text-slate-700 dark:text-slate-200'
                            }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Độ nhòe kính (Backdrop Blur) */}
                  <div className="flex flex-col gap-1.5 rounded-xl bg-white/40 dark:bg-white/5 border border-white/55 dark:border-white/10 p-3">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        Độ nhòe kính (Blur)
                      </span>
                      <span className="font-mono-timer font-semibold text-indigo-700 dark:text-indigo-300">
                        {glassBlur}px
                      </span>
                    </div>
                    <div className="relative h-6 flex items-center touch-none select-none">
                      <div className="w-full h-1.5 rounded-full bg-slate-900/12 dark:bg-white/15 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-indigo-600 dark:bg-indigo-400"
                          style={{
                            width: `${Math.max(0, Math.min(100, (glassBlur / 48) * 100))}%`,
                          }}
                        />
                      </div>
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white border-2 border-indigo-600 dark:border-indigo-400 shadow-md"
                        style={{
                          left: `${Math.max(0, Math.min(100, (glassBlur / 48) * 100))}%`,
                        }}
                      />
                      <input
                        type="range"
                        min={0}
                        max={48}
                        step={1}
                        value={Math.max(0, Math.min(48, glassBlur))}
                        aria-label="Độ nhòe kính"
                        onPointerDown={beginPrefDrag}
                        onTouchStart={beginPrefDrag}
                        onChange={(e) => {
                          prefDirtyAtRef.current = Date.now();
                          setGlassBlur(Number(e.target.value));
                        }}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer touch-none"
                      />
                    </div>
                  </div>

                  {/* Thay đổi nền */}
                  <div className="flex flex-col gap-2">
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                      Chọn nền không gian
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {BG_PRESETS.map((p) => {
                        const selected = bgPresetId === p.id;
                        return (
                          <button
                            key={p.id}
                            onClick={() => {
                              setBgPresetId(p.id);
                              commitPreferencesToServer({ bgPresetId: p.id });
                            }}
                            className={`group flex flex-col gap-1 p-1.5 rounded-xl border text-left transition-all cursor-pointer ${selected
                              ? 'border-indigo-500 bg-white/75 dark:bg-white/20 shadow-sm'
                              : 'border-white/60 dark:border-white/15 bg-white/35 hover:bg-white/60 dark:bg-white/5 dark:hover:bg-white/10'
                              }`}
                          >
                            <div
                              className="w-full h-8 rounded-lg border border-white/50 shadow-inner"
                              style={{ background: p.swatch }}
                            />
                            <span className="text-[10px] font-medium truncate w-full text-slate-800 dark:text-slate-200">
                              {p.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Ảnh nền tùy chỉnh (URL hoặc Upload) */}
                  <div className="flex flex-col gap-2 border-t border-white/45 dark:border-white/10 pt-3">
                    <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                      <ImageIcon className="w-3.5 h-3.5 text-indigo-500" />
                      Ảnh nền tùy chỉnh
                    </span>
                    <form onSubmit={handleApplyCustomUrl} className="flex items-center gap-1.5">
                      <input
                        type="url"
                        value={customUrlInput}
                        onChange={(e) => setCustomUrlInput(e.target.value)}
                        placeholder="Dán link ảnh (https://...)"
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-white/55 dark:bg-white/10 border border-white/65 dark:border-white/15 text-[11px] placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-indigo-400"
                      />
                      <button
                        type="submit"
                        className="px-2.5 py-1.5 rounded-xl bg-indigo-600/90 hover:bg-indigo-600 text-white text-[11px] font-semibold cursor-pointer shrink-0"
                      >
                        Áp dụng
                      </button>
                    </form>
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/65 dark:border-white/15 text-[11px] font-semibold cursor-pointer transition-all">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Tải ảnh từ máy</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleUploadBg}
                          className="hidden"
                        />
                      </label>
                      {bgPresetId === 'custom' && customBgUrl && (
                        <button
                          onClick={() => {
                            setCustomBgUrl('');
                            setBgPresetId('aqua-lavender');
                            commitPreferencesToServer({
                              customBgUrl: '',
                              bgPresetId: 'aqua-lavender',
                            });
                          }}
                          className="py-1.5 px-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 text-[11px] font-semibold cursor-pointer"
                        >
                          Xóa ảnh
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* MODAL: TÙY CHỈNH PROFILE CÁ NHÂN */}
              {profileOpen && sessionUser && (
                <div
                  onClick={() => setProfileOpen(false)}
                  className="fixed inset-0 z-50 bg-slate-950/35 backdrop-blur-md flex items-center justify-center p-4 animate-apple-backdrop"
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className={`w-full max-w-md max-h-[calc(100vh-32px)] overflow-y-auto liquid-scroll rounded-3xl ${GLASS_PANEL} p-5 flex flex-col gap-4 animate-apple-sheet`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          Tùy chỉnh hồ sơ cá nhân
                        </h3>
                        <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                          Cập nhật ảnh đại diện, tên hiển thị, vai trò và bảo mật
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setProfileOpen(false)}
                        aria-label="Đóng hồ sơ cá nhân"
                        className="p-1.5 rounded-xl hover:bg-white/60 dark:hover:bg-white/10 text-slate-500 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <form onSubmit={handleSaveProfile} className="flex flex-col gap-3.5">
                      {/* Avatar Preview + Actions */}
                      <div className="rounded-2xl bg-white/45 dark:bg-white/[0.06] border border-white/65 dark:border-white/15 p-3.5 flex items-center gap-3.5">
                        {renderUserAvatar(
                          {
                            name: profileDraft.name || sessionUser.name,
                            email: sessionUser.email,
                            avatarBg: profileDraft.avatarBg,
                            avatarUrl: profileDraft.avatarUrl,
                          },
                          'w-16 h-16 ring-2 ring-white/80 dark:ring-white/20',
                          'text-xl'
                        )}
                        <div className="min-w-0 flex-1 flex flex-col gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {profileDraft.name || sessionUser.name}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate flex items-center gap-1.5">
                              <span className="truncate">{sessionUser.email}</span>
                              {sessionUser.authProvider === 'google' && (
                                <span className="px-1.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-200 text-[9.5px] font-bold shrink-0">
                                  Google
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <label className="px-2.5 py-1 rounded-full bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/15 text-[10.5px] font-semibold text-indigo-700 dark:text-indigo-200 inline-flex items-center gap-1 cursor-pointer apple-press">
                              <Camera className="w-3 h-3" />
                              <span>Tải ảnh</span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={handleAvatarFileUpload}
                                className="hidden"
                              />
                            </label>
                            {profileDraft.avatarUrl && (
                              <button
                                type="button"
                                onClick={() => setProfileDraft((prev) => ({ ...prev, avatarUrl: '' }))}
                                className="px-2.5 py-1 rounded-full bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 text-[10.5px] font-semibold cursor-pointer apple-press"
                              >
                                Xóa ảnh
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Avatar Gradient Swatches */}
                      <div className="flex flex-col gap-1.5">
                        <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                          Màu nền Avatar mặc định
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          {AVATAR_BG_PRESETS.map((g) => {
                            const selected = profileDraft.avatarBg === g.cls;
                            return (
                              <button
                                type="button"
                                key={g.id}
                                title={g.label}
                                onClick={() =>
                                  setProfileDraft((prev) => ({ ...prev, avatarBg: g.cls }))
                                }
                                className={`w-7 h-7 rounded-full bg-gradient-to-br ${g.cls} flex items-center justify-center cursor-pointer transition-transform apple-press ${selected
                                    ? 'ring-2 ring-offset-2 ring-[#0071E3] scale-110'
                                    : 'opacity-80 hover:opacity-100'
                                  }`}
                              >
                                {selected && <Check className="w-3.5 h-3.5 text-white" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Avatar Image Link */}
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                          Link ảnh đại diện (tùy chọn)
                        </label>
                        <input
                          type="text"
                          value={profileDraft.avatarUrl}
                          onChange={(e) =>
                            setProfileDraft((prev) => ({ ...prev, avatarUrl: e.target.value }))
                          }
                          placeholder="https://... hoặc tải ảnh từ máy ở trên"
                          className="w-full px-3 py-2 rounded-2xl bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/15 text-xs focus:outline-none focus:border-indigo-400"
                        />
                      </div>

                      {/* Name + Role */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                            Tên hiển thị
                          </label>
                          <input
                            type="text"
                            required
                            value={profileDraft.name}
                            onChange={(e) =>
                              setProfileDraft((prev) => ({ ...prev, name: e.target.value }))
                            }
                            placeholder="Tên của bạn..."
                            aria-label="Tên hiển thị"
                            className="w-full px-3 py-2 rounded-2xl bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/15 text-xs focus:outline-none focus:border-indigo-400"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                            Vai trò / Chức danh
                          </label>
                          <input
                            type="text"
                            value={profileDraft.role}
                            onChange={(e) =>
                              setProfileDraft((prev) => ({ ...prev, role: e.target.value }))
                            }
                            placeholder="Vd: Designer, Sinh viên..."
                            aria-label="Vai trò"
                            className="w-full px-3 py-2 rounded-2xl bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/15 text-xs focus:outline-none focus:border-indigo-400"
                          />
                        </div>
                      </div>

                      {/* Bio */}
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                          Giới thiệu ngắn / Châm ngôn
                        </label>
                        <textarea
                          rows={2}
                          maxLength={220}
                          value={profileDraft.bio}
                          onChange={(e) =>
                            setProfileDraft((prev) => ({ ...prev, bio: e.target.value }))
                          }
                          placeholder="Mục tiêu hoặc câu nhắc tạo cảm hứng mỗi ngày..."
                          aria-label="Giới thiệu ngắn"
                          className="w-full resize-none px-3 py-2 rounded-2xl bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/15 text-xs focus:outline-none focus:border-indigo-400"
                        />
                      </div>

                      {/* Change / Set Password (Remote Synced Users) */}
                      {isRemoteSyncReady && (
                        <div className="flex flex-col">
                          <button
                            type="button"
                            onClick={() => setProfilePasswordOpen((o) => !o)}
                            className="self-start text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            <span>
                              {sessionUser.hasPassword === false
                                ? '+ Đặt mật khẩu đăng nhập bằng email'
                                : 'Đổi mật khẩu tài khoản'}
                            </span>
                          </button>
                          <div
                            className="apple-collapse"
                            data-open={profilePasswordOpen ? 'true' : 'false'}
                            aria-hidden={!profilePasswordOpen}
                          >
                            <div className="apple-collapse-inner">
                              <div className="pt-2 grid grid-cols-1 gap-2">
                                {sessionUser.hasPassword !== false && (
                                  <input
                                    type="password"
                                    value={profileDraft.currentPassword}
                                    onChange={(e) =>
                                      setProfileDraft((prev) => ({
                                        ...prev,
                                        currentPassword: e.target.value,
                                      }))
                                    }
                                    placeholder="Mật khẩu hiện tại..."
                                    className="w-full px-3 py-2 rounded-2xl bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/15 text-xs focus:outline-none focus:border-indigo-400"
                                  />
                                )}
                                <input
                                  type="password"
                                  value={profileDraft.newPassword}
                                  onChange={(e) =>
                                    setProfileDraft((prev) => ({
                                      ...prev,
                                      newPassword: e.target.value,
                                    }))
                                  }
                                  placeholder="Mật khẩu mới (tối thiểu 4 ký tự)..."
                                  className="w-full px-3 py-2 rounded-2xl bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/15 text-xs focus:outline-none focus:border-indigo-400"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {profileError && (
                        <p className="text-[11.5px] font-medium text-rose-600 dark:text-rose-400">
                          {profileError}
                        </p>
                      )}

                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setProfileOpen(false)}
                          className="px-4 py-2 rounded-full bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/15 border border-white/70 dark:border-white/15 text-xs font-semibold cursor-pointer"
                        >
                          Hủy
                        </button>
                        <button
                          type="submit"
                          disabled={profileSaving}
                          className="px-5 py-2 rounded-full bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer shadow-md apple-press"
                        >
                          {profileSaving ? 'Đang lưu...' : 'Lưu hồ sơ'}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              {/* APPLE iOS 26 LIQUID GLASS FLOATING TAB BAR (< lg) */}
              {sessionUser && (
                <div className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] inset-x-3 z-30 lg:hidden flex items-center justify-center max-w-[396px] mx-auto pointer-events-none">
                  <nav
                    ref={mobileNavRef}
                    role="tablist"
                    aria-label="Điều hướng chính"
                    onPointerDown={startMobileNavScrub}
                    className="pointer-events-auto touch-none select-none relative w-full rounded-full liquid-panel border border-white/80 dark:border-white/25 shadow-[inset_0_1.5px_2px_rgba(255,255,255,0.9),0_14px_38px_rgba(15,23,42,0.16)] dark:shadow-[inset_0_1px_1.5px_rgba(255,255,255,0.24),0_16px_42px_rgba(0,0,0,0.6)] p-1.5 grid grid-cols-4"
                  >
                    {/* Sliding iPhone Liquid Glass Lens Pill (pure GPU translate3d track + jelly droplet) */}
                    <div
                      ref={mobileNavPillTrackRef}
                      aria-hidden="true"
                      data-scrubbing={isNavScrubbing ? 'true' : 'false'}
                      className="pointer-events-none absolute top-1.5 bottom-1.5 left-1.5 w-[calc((100%-12px)/4)] ios-liquid-pill-track"
                      style={{
                        transform: `translate3d(${activeTabIndex * 100}%, 0, 0)`,
                      }}
                    >
                      <div
                        key={navMorphTick}
                        ref={mobileNavPillInnerRef}
                        className={`ios-liquid-pill ${!isNavScrubbing && navMorphTick > 0 ? 'animate-ios-pill-jelly' : ''}`}
                      />
                    </div>
                    {navItems.map((item, idx) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          onClick={() => {
                            if (didMobileNavScrubRef.current) return;
                            handleSwitchTab(item.id);
                          }}
                          className={`relative z-10 flex flex-col items-center justify-center gap-0.5 py-2 px-1 rounded-full cursor-pointer transition-colors duration-150 active:scale-[0.94] ${isActive
                            ? 'text-[#0071E3] dark:text-white'
                            : 'text-slate-700/80 dark:text-slate-300/85 hover:text-slate-900 dark:hover:text-white'
                            }`}
                        >
                          <span
                            ref={(el) => {
                              mobileNavIconRefs.current[idx] = el;
                            }}
                            className="inline-flex items-center justify-center will-change-transform transition-transform duration-300 ease-[cubic-bezier(0.34,1.32,0.64,1)]"
                            style={{
                              transform: isActive ? 'scale(1.08)' : 'scale(1)',
                            }}
                          >
                            <Icon className="w-[18px] h-[18px]" strokeWidth={isActive ? 2.25 : 1.75} />
                          </span>
                          <span
                            className={`text-[10.5px] tracking-tight leading-none ${isActive ? 'font-semibold' : 'font-medium'
                              }`}
                          >
                            {item.label}
                          </span>
                        </button>
                      );
                    })}
                  </nav>
                </div>
              )}

              {/* FULL-SCREEN MEDIA PLAYER OVERLAY (KIỂU APPLE MUSIC / SPOTIFY) */}
              {mediaFullscreen && (
                <div
                  onClick={() => setMediaFullscreen(false)}
                  className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-2xl flex items-center justify-center p-4 sm:p-8 overflow-y-auto animate-apple-backdrop"
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className={`relative w-full max-w-4xl rounded-[32px] ${GLASS_PANEL} overflow-hidden p-5 sm:p-8 flex flex-col gap-6 animate-apple-fullscreen`}
                  >
                    {deviceMedia.active && deviceMedia.artworkDataUrl && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -inset-10 bg-cover bg-center opacity-30 dark:opacity-35 blur-3xl scale-125"
                        style={{ backgroundImage: `url("${deviceMedia.artworkDataUrl}")` }}
                      />
                    )}

                    {/* Top Bar */}
                    <div className="relative z-10 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${deviceMedia.active && deviceMedia.status === 'Playing'
                            ? 'bg-emerald-500 animate-pulse shadow-[0_0_10px_rgba(16,185,129,0.85)]'
                            : 'bg-slate-400'
                            }`}
                        />
                        <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-white truncate">
                          Đang phát trên thiết bị
                        </span>
                        {deviceMedia.active && deviceMedia.app && (
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                            {deviceMedia.app}
                          </span>
                        )}
                        {isUsingRemoteApi() && mediaBridgeUrl && (
                          <span
                            title={`Đang kết nối Local Media Bridge: ${mediaBridgeUrl}`}
                            className="px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/30 text-sky-700 dark:text-sky-300 text-[10.5px] font-bold"
                          >
                            Local Bridge
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setMediaFullscreen(false)}
                        title="Thu nhỏ toàn màn hình (Esc)"
                        aria-label="Thoát toàn màn hình"
                        className="px-3 py-1.5 rounded-full bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 text-xs font-semibold text-slate-700 dark:text-slate-100 flex items-center gap-1.5 cursor-pointer apple-press"
                      >
                        <Minimize2 className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Thu gọn</span>
                      </button>
                    </div>

                    {deviceMedia.active ? (
                      <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 items-center">
                        {/* Cột trái: Ảnh bìa lớn + Điều khiển + Timeline + Âm lượng */}
                        <div className="flex flex-col items-center md:items-start gap-4 min-w-0">
                          <div className="w-48 h-48 sm:w-64 sm:h-64 rounded-3xl overflow-hidden shadow-[0_20px_50px_rgba(15,23,42,0.3)] border border-white/60 dark:border-white/20 shrink-0">
                            {deviceMedia.artworkDataUrl ? (
                              <img
                                src={deviceMedia.artworkDataUrl}
                                alt={deviceMedia.title || 'Album art'}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full bg-gradient-to-br from-emerald-500 via-teal-500 to-indigo-600 text-white flex items-center justify-center">
                                <Music className="w-16 h-16" />
                              </div>
                            )}
                          </div>

                          <div className="w-full text-center md:text-left min-w-0">
                            <h3 className="text-lg sm:text-2xl font-bold text-slate-900 dark:text-white break-words [overflow-wrap:anywhere] leading-snug">
                              {deviceMedia.title || 'Đang phát trên thiết bị'}
                            </h3>
                            <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 mt-1 truncate">
                              {deviceMedia.artist || deviceMedia.album || 'Thiết bị hệ thống'}
                            </p>
                          </div>

                          {mediaDisplayEndSec > 0 && (
                            <div className="w-full flex flex-col gap-1">
                              <div className="relative h-5 flex items-center group/seekfs">
                                <div className="w-full h-1.5 rounded-full bg-slate-900/15 dark:bg-white/20 overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-slate-800 dark:bg-white transition-[width] duration-150"
                                    style={{ width: `${mediaDisplayPercent.toFixed(1)}%` }}
                                  />
                                </div>
                                <div
                                  aria-hidden="true"
                                  className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-slate-900 dark:bg-white shadow-md"
                                  style={{ left: `${mediaDisplayPercent.toFixed(1)}%` }}
                                />
                                <input
                                  type="range"
                                  min={0}
                                  max={mediaDisplayEndSec}
                                  step={1}
                                  value={mediaDisplayPosSec}
                                  aria-label="Tua thời gian bài hát toàn màn hình"
                                  onPointerDown={() => {
                                    mediaSeekingRef.current = true;
                                  }}
                                  onChange={(e) => {
                                    const nextSec = Number(e.target.value);
                                    if (mediaSeekingRef.current) {
                                      setMediaSeekPos(nextSec);
                                    } else {
                                      handleMediaSeekCommit(nextSec);
                                    }
                                  }}
                                  onPointerUp={(e) => handleMediaSeekCommit(e.currentTarget.value)}
                                  onTouchEnd={(e) => handleMediaSeekCommit(e.currentTarget.value)}
                                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                />
                              </div>
                              <div className="flex items-center justify-between text-[11px] font-mono-timer font-semibold text-slate-600 dark:text-slate-300">
                                <span>{formatDurationMMSS(mediaDisplayPosSec)}</span>
                                <span>{formatDurationMMSS(mediaDisplayEndSec)}</span>
                              </div>
                            </div>
                          )}

                          <div className="w-full flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={mediaControlBusy}
                                onClick={() => handleDeviceMediaControl('prev')}
                                title="Bài trước"
                                className="w-10 h-10 rounded-full bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 text-slate-800 dark:text-white flex items-center justify-center cursor-pointer apple-press"
                              >
                                <SkipBack className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                disabled={mediaControlBusy}
                                onClick={() => handleDeviceMediaControl('toggle')}
                                title={deviceMedia.status === 'Playing' ? 'Tạm dừng' : 'Phát'}
                                className="w-12 h-12 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white flex items-center justify-center shadow-lg cursor-pointer apple-press"
                              >
                                {deviceMedia.status === 'Playing' ? (
                                  <Pause className="w-5 h-5" />
                                ) : (
                                  <Play className="w-5 h-5" />
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={mediaControlBusy}
                                onClick={() => handleDeviceMediaControl('next')}
                                title="Bài tiếp theo"
                                className="w-10 h-10 rounded-full bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 text-slate-800 dark:text-white flex items-center justify-center cursor-pointer apple-press"
                              >
                                <SkipForward className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="flex items-center gap-2 flex-1 min-w-[140px] max-w-[200px] px-3 py-1.5 rounded-full bg-white/60 dark:bg-white/10 border border-white/70 dark:border-white/15">
                              <button
                                type="button"
                                onClick={handleToggleMute}
                                title={deviceMedia.muted ? 'Bật âm thanh' : 'Tắt tiếng'}
                                className="text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                              >
                                {deviceMedia.muted || (deviceMedia.volume ?? 50) === 0 ? (
                                  <VolumeX className="w-4 h-4 text-rose-500" />
                                ) : (
                                  <Volume2 className="w-4 h-4" />
                                )}
                              </button>
                              <input
                                type="range"
                                min={0}
                                max={100}
                                value={deviceMedia.muted ? 0 : deviceMedia.volume ?? 50}
                                onPointerDown={() => {
                                  mediaVolumeDraggingRef.current = true;
                                }}
                                onChange={(e) => handleVolumeChange(e.target.value)}
                                aria-label="Âm lượng toàn màn hình"
                                className="w-0 flex-1 min-w-0 accent-slate-800 dark:accent-white h-1 cursor-pointer"
                              />
                              <span className="text-[11px] font-mono-timer font-bold text-slate-700 dark:text-slate-200 w-7 text-right shrink-0">
                                {deviceMedia.muted ? 0 : deviceMedia.volume ?? 50}%
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Cột phải: Lời bài hát đồng bộ cỡ lớn */}
                        <div className="rounded-3xl bg-white/55 dark:bg-slate-900/55 border border-white/70 dark:border-white/15 p-4 sm:p-5 h-[280px] sm:h-[360px] flex flex-col gap-3 min-w-0">
                          <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/50 dark:border-white/10 shrink-0">
                            <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5 min-w-0 truncate">
                              <AlignLeft className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">
                                Lời bài hát {lyricsState.source ? `· ${lyricsState.source}` : ''}
                              </span>
                            </span>
                            {lyricsAutoFocusPaused &&
                              lyricsState.syncedLines.length > 0 &&
                              activeLyricIdx >= 0 && (
                                <button
                                  type="button"
                                  onClick={resumeLyricsAutoFocus}
                                  className="px-2.5 py-1 rounded-full bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/30 text-indigo-700 dark:text-indigo-200 text-[10.5px] font-semibold cursor-pointer apple-press shrink-0"
                                >
                                  Focus dòng hát
                                </button>
                              )}
                          </div>
                          {renderLyricsStage({
                            compact: false,
                            containerRef: fullLyricsContainerRef,
                            activeLineRef: fullActiveLyricRef,
                          })}
                        </div>
                      </div>
                    ) : deviceMedia.supported === false ? (
                      <div className="relative z-10 py-10 flex flex-col items-center justify-center text-center gap-4">
                        <div className="w-16 h-16 rounded-3xl bg-white/60 dark:bg-white/10 border border-white/70 dark:border-white/15 flex items-center justify-center text-indigo-600 dark:text-indigo-300">
                          <Music className="w-8 h-8" />
                        </div>
                        {renderMediaBridgeBox({ compact: false })}
                      </div>
                    ) : (
                      <div className="relative z-10 py-12 flex flex-col items-center justify-center text-center gap-3">
                        <div className="w-16 h-16 rounded-3xl bg-white/60 dark:bg-white/10 border border-white/70 dark:border-white/15 flex items-center justify-center text-indigo-600 dark:text-indigo-300">
                          <Music className="w-8 h-8" />
                        </div>
                        <p className="text-base font-bold text-slate-900 dark:text-white">
                          Chưa có media nào đang phát trên thiết bị
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 max-w-sm">
                          Hãy mở Spotify hoặc trình duyệt phát nhạc trên máy tính để điều khiển và xem lời bài hát toàn màn hình.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* FLOATING TASK DRAG OVERLAY */}
              {dragTaskState && (() => {
                const draggedTask = tasks.find((t) => t.id === dragTaskState.taskId);
                if (!draggedTask) return null;
                const proj = projectMap[draggedTask.projectId] || PROJECTS[1];
                const milestone = formatTaskDateMilestone(draggedTask.date || systemTodayKey, systemTodayKey);
                return (
                  <div
                    ref={dragOverlayRef}
                    style={{
                      left: '0px',
                      top: '0px',
                      width: `${dragTaskState.width}px`,
                      transform: `translate3d(${dragOverlayPosRef.current.x.toFixed(1)}px, ${dragOverlayPosRef.current.y.toFixed(1)}px, 0) ${dragTaskState.isCards ? 'scale(1.03) rotate(0.8deg)' : 'scale(1.015)'
                        }`,
                    }}
                    className={`fixed z-50 pointer-events-none will-change-transform rounded-2xl p-3.5 sm:p-4 backdrop-blur-xl bg-white/92 dark:bg-slate-900/92 border border-indigo-400/75 dark:border-indigo-400/60 ring-2 ring-indigo-500/35 shadow-[0_24px_48px_rgba(79,70,229,0.28)] ${dragTaskState.isCards
                        ? 'flex flex-col gap-2.5'
                        : 'flex items-center justify-between gap-3'
                      }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <GripVertical className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-slate-900 dark:text-white truncate">
                          {draggedTask.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${PRIORITY_STYLES[draggedTask.priority]}`}>
                            {draggedTask.priority}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100/80 dark:bg-white/10 text-slate-700 dark:text-slate-200">
                            <span className={`w-1.5 h-1.5 rounded-full ${proj.dotClass}`} />
                            {proj.name}
                          </span>
                          <span className="text-[10px] font-medium text-indigo-600 dark:text-indigo-300">
                            {milestone.short}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* TOAST */}
              {toastMessage && (
                <div className="fixed bottom-24 lg:bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full backdrop-blur-2xl bg-slate-900/80 dark:bg-white/85 text-white dark:text-slate-900 border border-white/25 text-xs font-semibold shadow-xl flex items-center gap-2 whitespace-nowrap animate-apple-toast">
                  <Sparkles className="w-3.5 h-3.5 text-teal-300 dark:text-indigo-600" />
                  {toastMessage}
                </div>
              )}
            </div>
            );
          }