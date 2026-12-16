import { MOCK_ANNOUNCEMENTS, MOCK_EVENTS, MOCK_GALLERY, MOCK_PARTNERS, MOCK_SCHEDULES } from '../services/mock/mockData';
import { getAnnouncements, getEvents, getPartners, getSchedules } from '../services';
import { selectAnnouncements } from '../selectors/announcements';
import { selectEvents } from '../selectors/events';
import { selectSchedule } from '../selectors/schedule';
import { safeExternalUrl } from '../utils/url';

const EVENT_KEYS = [
  'id', 'title', 'slug', 'description', 'category', 'poster_url', 'start_date', 'end_date',
  'start_time', 'end_time', 'venue', 'registration_url', 'status', 'featured', 'show_in_roadmap',
];
const SCHEDULE_KEYS = [
  'id', 'event_id', 'title', 'description', 'start_datetime', 'end_datetime', 'venue', 'status', 'display_order',
];

const bySlug = (slug) => MOCK_EVENTS.find((e) => e.slug === slug);

describe('mock data matches the agreed shapes', () => {
  test('events have exactly the agreed fields', () => {
    MOCK_EVENTS.forEach((e) => expect(Object.keys(e).sort()).toEqual([...EVENT_KEYS].sort()));
  });

  test('schedules have exactly the agreed fields', () => {
    MOCK_SCHEDULES.forEach((s) => expect(Object.keys(s).sort()).toEqual([...SCHEDULE_KEYS].sort()));
  });

  test('ids and slugs are unique, and every schedule points at a real event', () => {
    const ids = MOCK_EVENTS.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(MOCK_EVENTS.map((e) => e.slug)).size).toBe(MOCK_EVENTS.length);
    // A schedule item may stand alone (event_id null), but if it points at an event, that event must exist.
    MOCK_SCHEDULES.filter((s) => s.event_id !== null).forEach((s) => expect(ids).toContain(s.event_id));
    const scheduleIds = MOCK_SCHEDULES.map((s) => s.id);
    expect(new Set(scheduleIds).size).toBe(scheduleIds.length);
  });
});

describe('mock data content', () => {
  test('Department Day: 16 Jan 2027, 10:00 to 13:00', () => {
    expect(bySlug('department-day')).toMatchObject({
      start_date: '2027-01-16', end_date: '2027-01-16', start_time: '10:00', end_time: '13:00',
    });
  });

  test('Pro Show: 16 Jan 2027, 14:00 to 15:30 (as in Person 1 schedule), artist not named', () => {
    const e = bySlug('proshow');
    expect(e).toMatchObject({ start_date: '2027-01-16', start_time: '14:00', end_time: '15:30' });
    expect(e.description).toBe('Artist to be announced.');
  });

  test('Technical Pre-events start 15 Dec 2026 and have no end', () => {
    expect(bySlug('pre-events')).toMatchObject({ start_date: '2026-12-15', end_date: null });
  });

  test('HACKnSKY: 22 to 23 Jan 2027 with no registration link on DATARA', () => {
    expect(bySlug('hacknsky')).toMatchObject({
      start_date: '2027-01-22', end_date: '2027-01-23', registration_url: null,
    });
  });

  test('no sponsors, photographs, registration links or posters are invented', () => {
    MOCK_EVENTS.forEach((e) => {
      expect(e.registration_url).toBeNull();
      expect(e.poster_url).toBeNull();
    });
    expect(MOCK_PARTNERS).toEqual([]);
    expect(MOCK_GALLERY).toEqual([]);
  });

  test('every mock row is published and every announcement is dated', () => {
    [...MOCK_EVENTS, ...MOCK_SCHEDULES, ...MOCK_ANNOUNCEMENTS].forEach((row) => expect(row.status).toBe('published'));
    MOCK_ANNOUNCEMENTS.forEach((a) => expect(Number.isNaN(new Date(a.published_at).getTime())).toBe(false));
  });

  test('every link in the mock data is a safe http(s) URL or null', () => {
    const links = MOCK_ANNOUNCEMENTS.map((a) => a.link_url).filter((url) => url !== null);
    links.forEach((url) => expect(safeExternalUrl(url)).not.toBeNull());
  });

  test('date-only schedule rows have no end, so they never claim a made-up time', () => {
    MOCK_SCHEDULES.filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s.start_datetime)).forEach((s) => {
      expect(s.end_datetime).toBeNull();
    });
  });
});

describe('mock service', () => {
  test('returns promises of copies, so callers cannot change shared data', async () => {
    const first = await getEvents();
    first[0].title = 'CHANGED';
    first.pop();
    const second = await getEvents();
    expect(second[0].title).not.toBe('CHANGED');
    expect(second).toHaveLength(MOCK_EVENTS.length);
  });

  test('every function resolves to an array', async () => {
    for (const fn of [getEvents, getSchedules, getAnnouncements, getPartners]) {
      expect(Array.isArray(await fn())).toBe(true);
    }
  });
});

describe('mock data through the selectors (as the site will use it)', () => {
  test('before Main Day: calendar links only for events with confirmed times', async () => {
    const events = selectEvents(await getEvents(), { now: new Date('2027-01-01T00:00:00Z') });
    const withCal = events.filter((e) => e.calendarUrl).map((e) => e.slug).sort();
    expect(withCal).toEqual(['department-day', 'proshow']);
  });

  test('before Main Day, in start order', async () => {
    const events = selectEvents(await getEvents(), { now: new Date('2027-01-01T00:00:00Z') });
    // Women in Excellence has a date but no confirmed time, so on 16 Jan it
    // is listed after the events that have confirmed times.
    expect(events.map((e) => e.slug)).toEqual([
      'pre-events', 'department-day', 'proshow', 'women-in-excellence', 'hacknsky',
    ]);
    // Technical Pre-events have started but have no confirmed end, so their
    // status cannot be known and is shown as TBD (never guessed).
    expect(events.map((e) => e.timingLabel)).toEqual(['TBD', 'Upcoming', 'Upcoming', 'Upcoming', 'Upcoming']);
  });

  test('at 11:00 IST on Main Day, Department Day is live and the Pro Show is not', async () => {
    const events = selectEvents(await getEvents(), { now: new Date('2027-01-16T05:30:00Z') });
    const label = Object.fromEntries(events.map((e) => [e.slug, e.timingLabel]));
    expect(label['department-day']).toBe('Live');
    expect(label['proshow']).toBe('Upcoming');
  });

  test('schedule is chronological and grouped by IST date', async () => {
    const r = selectSchedule(await getSchedules(), { now: new Date('2026-12-01T00:00:00Z') });
    expect(r.groups.map((g) => g.dateKey)).toEqual([
      '2026-12-14', '2026-12-15', '2027-01-09', '2027-01-14', '2027-01-16', '2027-01-22',
    ]);
    const mainDay = r.groups.find((g) => g.dateKey === '2027-01-16');
    expect(mainDay.items.map((i) => i.timeLabel)).toEqual(['10:00 AM \u2013 1:00 PM', '2:00 PM \u2013 3:30 PM']);
  });

  test('date-only schedule rows show an unknown time, not 12:00 AM', async () => {
    const r = selectSchedule(await getSchedules(), { now: new Date('2026-12-01T00:00:00Z') });
    const launch = r.groups[0].items[0];
    expect(launch.timeUnknown).toBe(true);
    expect(launch.timeLabel).toBe('Time to be announced');
  });

  test('announcements: pinned first, both visible', async () => {
    const a = selectAnnouncements(await getAnnouncements(), { now: new Date('2026-12-11T00:00:00Z') });
    expect(a.map((x) => x.id)).toEqual(['mock-announcement-dates', 'mock-announcement-pre-events']);
    expect(a[0].pinned).toBe(true);
  });
});
