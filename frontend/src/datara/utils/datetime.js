import { TIMEZONE, IST_OFFSET } from '../config';

const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;
const HAS_OFFSET_RE = /(Z|[+-]\d{2}:?\d{2})$/i;
const DAY_MS = 24 * 60 * 60 * 1000;

function isRealCalendarDate(year, month, day) {
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

/**
 * Build a Date from an IST calendar date ("YYYY-MM-DD") and an IST wall-clock
 * time ("HH:mm" or "HH:mm:ss"). Returns null for anything invalid, including
 * dates that do not exist such as 2027-02-30.
 */
export function parseISTDateTime(dateStr, timeStr = '00:00') {
  if (typeof dateStr !== 'string' || typeof timeStr !== 'string') return null;
  const d = DATE_ONLY_RE.exec(dateStr.trim());
  const t = TIME_RE.exec(timeStr.trim());
  if (!d || !t) return null;
  if (!isRealCalendarDate(Number(d[1]), Number(d[2]), Number(d[3]))) return null;

  const seconds = t[3] || '00';
  const date = new Date(`${d[1]}-${d[2]}-${d[3]}T${t[1]}:${t[2]}:${seconds}${IST_OFFSET}`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Normalise a Date or string to a Date, or null when invalid.
 * - Strings with an explicit offset or "Z" are respected.
 * - Strings with no offset are read as IST.
 * - Date-only strings mean midnight IST (not midnight UTC).
 */
export function toDate(value) {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : new Date(value.getTime());
  }
  if (typeof value === 'number') {
    const fromNumber = new Date(value);
    return Number.isNaN(fromNumber.getTime()) ? null : fromNumber;
  }
  if (typeof value !== 'string') return null;

  const trimmed = value.trim();
  if (!trimmed) return null;
  if (DATE_ONLY_RE.test(trimmed)) return parseISTDateTime(trimmed);

  const normalised = trimmed.replace(' ', 'T');
  const withZone = HAS_OFFSET_RE.test(normalised) ? normalised : `${normalised}${IST_OFFSET}`;
  const parsed = new Date(withZone);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

const partsFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

function getISTParts(date) {
  const out = {};
  partsFormatter.formatToParts(date).forEach((part) => {
    if (part.type !== 'literal') out[part.type] = part.value;
  });
  return out;
}

/** "YYYY-MM-DD" for the IST calendar day containing the instant. */
export function getISTDateKey(value) {
  const date = toDate(value);
  if (!date) return null;
  const p = getISTParts(date);
  return `${p.year}-${p.month}-${p.day}`;
}

/** "YYYYMMDDTHHmmss" wall-clock stamp in IST (no zone suffix). */
export function toISTStamp(value) {
  const date = toDate(value);
  if (!date) return null;
  const p = getISTParts(date);
  return `${p.year}${p.month}${p.day}T${p.hour}${p.minute}${p.second}`;
}

/** First instant of the IST day containing `value`. */
export function startOfISTDay(value) {
  const key = getISTDateKey(value);
  return key ? parseISTDateTime(key) : null;
}

/**
 * First instant of the NEXT IST day. Used as an exclusive end bound, so a
 * date-only event "ends" when the following day begins.
 */
export function startOfNextISTDay(value) {
  const start = startOfISTDay(value);
  return start ? new Date(start.getTime() + DAY_MS) : null;
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "Saturday, 16 January 2027". Built by hand so ICU versions cannot change it. */
export function formatISTDate(value) {
  const key = getISTDateKey(value);
  if (!key) return '';
  const [y, m, d] = key.split('-').map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${weekday}, ${d} ${MONTHS[m - 1]} ${y}`;
}

/** "10:00 AM" in IST. */
export function formatISTTime(value) {
  const date = toDate(value);
  if (!date) return '';
  const p = getISTParts(date);
  const hour24 = Number(p.hour);
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${p.minute} ${suffix}`;
}
