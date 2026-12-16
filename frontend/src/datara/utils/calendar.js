import { TIMEZONE } from '../config';
import { getEventWindow } from './eventStatus';
import { toISTStamp } from './datetime';

function present(value) {
  return value !== null && value !== undefined && String(value).trim() !== '';
}

/**
 * The confirmed time window for "Add to calendar", or null.
 * A calendar entry needs a confirmed date AND a confirmed start and end time.
 * Date-only, open-ended, or malformed events return null: no link is better
 * than a link with a guessed time.
 */
export function getCalendarWindow(event) {
  if (!event || !present(event.start_date) || !present(event.start_time) || !present(event.end_time)) {
    return null;
  }
  const window = getEventWindow(event);
  if (!window || window.end === null) return null;
  return window;
}

function textOrEmpty(value) {
  return present(value) ? String(value).trim() : '';
}

/**
 * Google Calendar "create event" link, or null when time is not confirmed.
 * Times are sent as IST wall-clock with ctz=Asia/Kolkata.
 */
export function buildGoogleCalendarUrl(event) {
  const window = getCalendarWindow(event);
  if (!window) return null;

  const params = new URLSearchParams();
  params.set('action', 'TEMPLATE');
  params.set('text', textOrEmpty(event.title) || 'DATARA \u201927');
  params.set('dates', `${toISTStamp(window.start)}/${toISTStamp(window.end)}`);
  params.set('ctz', TIMEZONE);
  const details = textOrEmpty(event.description);
  if (details) params.set('details', details);
  const venue = textOrEmpty(event.venue);
  if (venue) params.set('location', venue);

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

// ---- iCalendar (.ics) -------------------------------------------------------

function toUtcStamp(date) {
  const iso = date.toISOString(); // 2027-01-16T04:30:00.000Z
  return `${iso.slice(0, 4)}${iso.slice(5, 7)}${iso.slice(8, 10)}T${iso.slice(11, 13)}${iso.slice(14, 16)}${iso.slice(17, 19)}Z`;
}

// RFC 5545 section 3.3.11 TEXT escaping. Also drops other control characters
// so user content cannot inject extra iCalendar properties.
function escapeIcsText(value) {
  return String(value)
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
}

function utf8Length(char) {
  const code = char.codePointAt(0);
  if (code < 0x80) return 1;
  if (code < 0x800) return 2;
  if (code < 0x10000) return 3;
  return 4;
}

// RFC 5545 section 3.1: lines are at most 75 octets; continuation lines start
// with one space (which counts toward the 75).
function foldLine(line) {
  const out = [];
  let current = '';
  let bytes = 0;
  Array.from(line).forEach((char) => {
    const size = utf8Length(char);
    if (bytes + size > 75) {
      out.push(current);
      current = ' ';
      bytes = 1;
    }
    current += char;
    bytes += size;
  });
  out.push(current);
  return out.join('\r\n');
}

/**
 * iCalendar file content for one event, or null when time is not confirmed.
 * `now` only feeds DTSTAMP (inject it in tests).
 */
export function buildIcs(event, now = new Date()) {
  const window = getCalendarWindow(event);
  if (!window) return null;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//DELTA CCE//DATARA 27//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${String(event.id || event.slug || 'event').replace(/[^A-Za-z0-9_.-]/g, '')}@datara27`,
    `DTSTAMP:${toUtcStamp(now instanceof Date ? now : new Date(now))}`,
    `DTSTART:${toUtcStamp(window.start)}`,
    `DTEND:${toUtcStamp(window.end)}`,
    `SUMMARY:${escapeIcsText(textOrEmpty(event.title) || 'DATARA \u201927')}`,
  ];
  const details = textOrEmpty(event.description);
  if (details) lines.push(`DESCRIPTION:${escapeIcsText(details)}`);
  const venue = textOrEmpty(event.venue);
  if (venue) lines.push(`LOCATION:${escapeIcsText(venue)}`);
  lines.push('END:VEVENT', 'END:VCALENDAR');

  return `${lines.map(foldLine).join('\r\n')}\r\n`;
}

/** `data:` URL for an <a download="..."> link. Null when time is not confirmed. */
export function buildIcsDataUrl(event, now = new Date()) {
  const ics = buildIcs(event, now);
  return ics ? `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}` : null;
}

/** Safe file name for the .ics download. */
export function icsFileName(event) {
  const base = String((event && (event.slug || event.title)) || 'datara-27')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${base || 'datara-27'}.ics`;
}
