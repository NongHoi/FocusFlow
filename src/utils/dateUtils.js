import { getTodayKey } from '../api.js';
import { formatDateDDMMYYYY } from '../components/DateInput.jsx';

export const VI_WEEKDAYS_SHORT = ['CN', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
export const VI_WEEKDAYS_LONG = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
];

export function shiftDateKey(dateKey, deltaDays) {
  const [y, m, d] = String(dateKey || getTodayKey())
    .split('-')
    .map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  return getTodayKey(dt);
}

export function formatShortDateVi(dateKey) {
  const cleanKey = String(dateKey || getTodayKey());
  const [y, m, d] = cleanKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return `${VI_WEEKDAYS_SHORT[dt.getDay()]}, ${formatDateDDMMYYYY(cleanKey)}`;
}

export function formatTaskDateMilestone(dateKey, todayKey = getTodayKey()) {
  const cleanKey = dateKey || todayKey;
  const formatted = formatShortDateVi(cleanKey);
  const ddmmyyyy = formatDateDDMMYYYY(cleanKey);
  if (cleanKey === todayKey) {
    return { title: `Hôm nay · ${formatted}`, short: 'Hôm nay' };
  }
  if (cleanKey === shiftDateKey(todayKey, 1)) {
    return { title: `Ngày mai · ${formatted}`, short: `Ngày mai (${ddmmyyyy})` };
  }
  if (cleanKey === shiftDateKey(todayKey, -1)) {
    return { title: `Hôm qua · ${formatted}`, short: `Hôm qua (${ddmmyyyy})` };
  }
  return { title: formatted, short: ddmmyyyy };
}

export function getSuggestedNowHHMM(nowDate = new Date()) {
  const totalMins = nowDate.getHours() * 60 + nowDate.getMinutes();
  const rounded = Math.ceil((totalMins + 1) / 15) * 15;
  const clamped = Math.min(23 * 60 + 45, rounded);
  const hh = String(Math.floor(clamped / 60)).padStart(2, '0');
  const mm = String(clamped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function timeToMinutes(hhmm) {
  const [h, m] = String(hhmm || '00:00')
    .split(':')
    .map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function shiftMonthKey(monthKey, deltaMonths) {
  const [y, m] = String(monthKey || getTodayKey().slice(0, 7))
    .split('-')
    .map(Number);
  const dt = new Date(y, (m || 1) - 1 + deltaMonths, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthTitleVi(monthKey) {
  const [y, m] = String(monthKey || getTodayKey().slice(0, 7))
    .split('-')
    .map(Number);
  return `Tháng ${String(m || 1).padStart(2, '0')}/${y || new Date().getFullYear()}`;
}

export function getMonthGridCells(monthKey) {
  const [y, m] = String(monthKey || getTodayKey().slice(0, 7))
    .split('-')
    .map(Number);
  const firstDay = new Date(y, (m || 1) - 1, 1);
  const lastDay = new Date(y, m || 1, 0);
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

