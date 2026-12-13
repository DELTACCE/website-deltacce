/* eslint-disable no-script-url -- these tests feed javascript: URLs on purpose to prove they are rejected */
import { buildGoogleCalendarUrl, buildIcs, buildIcsDataUrl, getCalendarWindow, icsFileName } from '../utils/calendar';
import { safeExternalUrl } from '../utils/url';

const confirmed = {
  id: 'evt-1',
  slug: 'department-day',
  title: 'Test Event, with; punctuation',
  description: 'Line one\nLine two',
  venue: 'Test Hall',
  start_date: '2027-01-16',
  start_time: '10:00',
  end_date: '2027-01-16',
  end_time: '13:00',
};

describe('getCalendarWindow', () => {
  test('returns a window only for fully confirmed date and times', () => {
    expect(getCalendarWindow(confirmed).start.toISOString()).toBe('2027-01-16T04:30:00.000Z');
    expect(getCalendarWindow({ ...confirmed, start_time: null })).toBeNull();
    expect(getCalendarWindow({ ...confirmed, end_time: '' })).toBeNull();
    expect(getCalendarWindow({ ...confirmed, start_date: null })).toBeNull();
    expect(getCalendarWindow({ start_date: '2026-12-15' })).toBeNull(); // open-ended
    expect(getCalendarWindow({ ...confirmed, end_time: '09:00' })).toBeNull(); // ends before start
    expect(getCalendarWindow(null)).toBeNull();
  });

  test('end_date may be omitted when times are confirmed', () => {
    expect(getCalendarWindow({ ...confirmed, end_date: null })).not.toBeNull();
  });
});

describe('buildGoogleCalendarUrl', () => {
  test('uses IST wall-clock dates and the Asia/Kolkata zone', () => {
    const url = new URL(buildGoogleCalendarUrl(confirmed));
    expect(url.origin + url.pathname).toBe('https://calendar.google.com/calendar/render');
    expect(url.searchParams.get('action')).toBe('TEMPLATE');
    expect(url.searchParams.get('dates')).toBe('20270116T100000/20270116T130000');
    expect(url.searchParams.get('ctz')).toBe('Asia/Kolkata');
    expect(url.searchParams.get('text')).toBe('Test Event, with; punctuation');
    expect(url.searchParams.get('location')).toBe('Test Hall');
  });

  test('omits location when venue is not confirmed and never invents one', () => {
    const url = new URL(buildGoogleCalendarUrl({ ...confirmed, venue: null }));
    expect(url.searchParams.has('location')).toBe(false);
  });

  test('returns null when time is not confirmed', () => {
    expect(buildGoogleCalendarUrl({ ...confirmed, start_time: null })).toBeNull();
    expect(buildGoogleCalendarUrl({ start_date: '2027-01-22', end_date: '2027-01-23' })).toBeNull();
  });
});

describe('buildIcs', () => {
  const stamp = new Date('2027-01-01T00:00:00Z');
  const lines = (s) => s.split('\r\n');

  test('produces a valid-looking VEVENT in UTC with CRLF endings', () => {
    const ics = buildIcs(confirmed, stamp);
    expect(ics.endsWith('\r\n')).toBe(true);
    expect(ics).not.toMatch(/[^\r]\n/);
    const l = lines(ics);
    expect(l[0]).toBe('BEGIN:VCALENDAR');
    expect(l).toContain('DTSTART:20270116T043000Z');
    expect(l).toContain('DTEND:20270116T073000Z');
    expect(l).toContain('DTSTAMP:20270101T000000Z');
    expect(l).toContain('UID:evt-1@datara27');
    expect(l).toContain('LOCATION:Test Hall');
    expect(l).toContain('END:VCALENDAR');
  });

  test('escapes commas, semicolons and newlines', () => {
    const ics = buildIcs(confirmed, stamp);
    expect(ics).toContain('SUMMARY:Test Event\\, with\\; punctuation');
    expect(ics).toContain('DESCRIPTION:Line one\\nLine two');
  });

  test('user text cannot inject extra properties', () => {
    const ics = buildIcs({ ...confirmed, title: 'Hi\r\nATTENDEE:mailto:x@example.com' }, stamp);
    expect(lines(ics).some((line) => line.startsWith('ATTENDEE'))).toBe(false);
  });

  test('folds lines longer than 75 octets', () => {
    const ics = buildIcs({ ...confirmed, description: 'x'.repeat(200) }, stamp);
    lines(ics).forEach((line) => expect(Buffer.byteLength(line, 'utf8')).toBeLessThanOrEqual(75));
    // Unfolding restores the original text.
    expect(ics.replace(/\r\n /g, '')).toContain(`DESCRIPTION:${'x'.repeat(200)}`);
  });

  test('folds multi-byte text without exceeding 75 octets', () => {
    const ics = buildIcs({ ...confirmed, description: '\u201927 '.repeat(60) }, stamp);
    lines(ics).forEach((line) => expect(Buffer.byteLength(line, 'utf8')).toBeLessThanOrEqual(75));
  });

  test('null when time is not confirmed', () => {
    expect(buildIcs({ ...confirmed, start_time: null }, stamp)).toBeNull();
    expect(buildIcsDataUrl({ ...confirmed, start_time: null }, stamp)).toBeNull();
  });

  test('data URL decodes back to the same file', () => {
    const url = buildIcsDataUrl(confirmed, stamp);
    expect(url.startsWith('data:text/calendar;charset=utf-8,')).toBe(true);
    expect(decodeURIComponent(url.split(',').slice(1).join(','))).toBe(buildIcs(confirmed, stamp));
  });

  test('sanitises the UID', () => {
    expect(lines(buildIcs({ ...confirmed, id: 'a b\r\nc' }, stamp))).toContain('UID:abc@datara27');
  });
});

describe('icsFileName', () => {
  test('is filesystem safe', () => {
    expect(icsFileName({ slug: 'department-day' })).toBe('department-day.ics');
    expect(icsFileName({ title: '../../Evil Name!!' })).toBe('evil-name.ics');
    expect(icsFileName({})).toBe('datara-27.ics');
    expect(icsFileName(null)).toBe('datara-27.ics');
  });
});

describe('safeExternalUrl', () => {
  test('allows only http and https', () => {
    expect(safeExternalUrl('https://example.com/a?b=1')).toBe('https://example.com/a?b=1');
    expect(safeExternalUrl(' http://example.com ')).toBe('http://example.com/');
    ['javascript:alert(1)', 'data:text/html,x', 'ftp://example.com', 'mailto:a@b.co', '//example.com', 'example.com', '', '   ', null, undefined, 5].forEach(
      (value) => expect(safeExternalUrl(value)).toBeNull()
    );
  });
});
