/* eslint-disable no-script-url -- these tests feed javascript: URLs on purpose to prove they are rejected */
import { selectSchedule } from '../selectors/schedule';
import { selectAnnouncements } from '../selectors/announcements';
import { selectPartners } from '../selectors/partners';
import { selectEvents } from '../selectors/events';
import { isPublished, onlyPublished, compareNullsLast } from '../selectors/visibility';

// All names below are obvious test fixtures, not real DATARA content.
const NOW = new Date('2027-01-10T00:00:00Z');

describe('visibility', () => {
  test('only "published" is visible', () => {
    expect(isPublished({ status: 'published' })).toBe(true);
    expect(isPublished({ status: ' Published ' })).toBe(true);
    ['draft', 'scheduled', 'archived', 'active', '', 'unpublished', null, undefined, 1].forEach((status) => {
      expect(isPublished({ status })).toBe(false);
    });
    expect(isPublished(null)).toBe(false);
    expect(isPublished({})).toBe(false);
  });

  test('onlyPublished tolerates non-arrays', () => {
    expect(onlyPublished(null)).toEqual([]);
    expect(onlyPublished(undefined)).toEqual([]);
    expect(onlyPublished('x')).toEqual([]);
  });

  test('compareNullsLast', () => {
    expect(compareNullsLast(1, 2)).toBeLessThan(0);
    expect(compareNullsLast(null, 2)).toBeGreaterThan(0);
    expect(compareNullsLast(2, undefined)).toBeLessThan(0);
    expect(compareNullsLast(null, undefined)).toBe(0);
    expect(compareNullsLast(0, 5)).toBeLessThan(0);
    expect(compareNullsLast('', 5)).toBeGreaterThan(0);
  });
});

describe('selectSchedule', () => {
  const row = (over) => ({
    id: 's', event_id: 'e1', title: 'T', status: 'published', display_order: null,
    start_datetime: '2027-01-16T10:00:00+05:30', end_datetime: '2027-01-16T13:00:00+05:30', ...over,
  });

  test('empty input gives the empty state message', () => {
    const r = selectSchedule([], { now: NOW });
    expect(r.isEmpty).toBe(true);
    expect(r.groups).toEqual([]);
    expect(r.emptyMessage).toBe('Schedule will be announced soon');
    expect(selectSchedule(null).isEmpty).toBe(true);
  });

  test('hides everything that is not published, so a draft-only list is empty', () => {
    const r = selectSchedule([row({ id: 'a', status: 'draft' }), row({ id: 'b', status: 'archived' })]);
    expect(r.isEmpty).toBe(true);
  });

  test('sorts chronologically and groups by IST date', () => {
    const r = selectSchedule(
      [
        row({ id: 'late', title: 'Later', start_datetime: '2027-01-16T14:00:00+05:30', end_datetime: '2027-01-16T15:00:00+05:30' }),
        row({ id: 'next-day', title: 'Next day', start_datetime: '2027-01-17T09:00:00+05:30', end_datetime: null }),
        row({ id: 'early', title: 'Early' }),
      ],
      { now: NOW }
    );
    expect(r.groups.map((g) => g.dateKey)).toEqual(['2027-01-16', '2027-01-17']);
    expect(r.groups[0].dateLabel).toBe('Saturday, 16 January 2027');
    expect(r.groups[0].items.map((i) => i.id)).toEqual(['early', 'late']);
    expect(r.groups[0].items[0].timeLabel).toBe('10:00 AM \u2013 1:00 PM');
    expect(r.groups[1].items[0].timeLabel).toBe('9:00 AM');
  });

  test('an IST early-morning item stays on its IST day even though it is the previous UTC day', () => {
    const r = selectSchedule([row({ id: 'x', start_datetime: '2027-01-15T20:00:00Z', end_datetime: null })]);
    expect(r.groups[0].dateKey).toBe('2027-01-16');
  });

  test('ties break by display_order (nulls last) then title', () => {
    const r = selectSchedule([
      row({ id: 'c', title: 'C', display_order: null }),
      row({ id: 'b', title: 'B', display_order: 2 }),
      row({ id: 'a', title: 'A', display_order: 1 }),
      row({ id: 'd', title: 'A2', display_order: null }),
    ]);
    expect(r.groups[0].items.map((i) => i.id)).toEqual(['a', 'b', 'd', 'c']);
  });

  test('filters by event id', () => {
    const r = selectSchedule([row({ id: 'a', event_id: 'e1' }), row({ id: 'b', event_id: 'e2' })], { eventId: 'e2' });
    expect(r.groups[0].items.map((i) => i.id)).toEqual(['b']);
  });

  test('rows without a valid start go last in a "to be announced" group, not dropped', () => {
    const r = selectSchedule([row({ id: 'u', start_datetime: null, end_datetime: null }), row({ id: 'ok' })]);
    expect(r.groups.map((g) => g.dateKey)).toEqual(['2027-01-16', null]);
    expect(r.groups[1].dateLabel).toBe('Date to be announced');
    expect(r.groups[1].items[0].timeLabel).toBe('Time to be announced');
  });

  test('an end before the start is ignored, the item is kept', () => {
    const r = selectSchedule([row({ end_datetime: '2027-01-16T09:00:00+05:30' })]);
    expect(r.groups[0].items[0].endsAt).toBeNull();
    expect(r.groups[0].items[0].timing).toBeNull();
  });

  test('a date-only start means the time is unknown: no invented time, no end, no timing', () => {
    const r = selectSchedule([row({ id: 'd', start_datetime: '2026-12-14', end_datetime: '2026-12-15' })], { now: NOW });
    const item = r.groups[0].items[0];
    expect(item.timeUnknown).toBe(true);
    expect(item.timeLabel).toBe('Time to be announced');
    expect(item.endsAt).toBeNull();
    expect(item.timing).toBeNull();
    expect(r.groups[0].dateKey).toBe('2026-12-14');
  });

  test('on the same day, a date-only item sorts after timed items', () => {
    const r = selectSchedule([
      row({ id: 'dateonly', title: 'AAA', start_datetime: '2027-01-16', end_datetime: null }),
      row({ id: 'timed', title: 'ZZZ', start_datetime: '2027-01-16T10:00:00+05:30' }),
    ]);
    expect(r.groups[0].items.map((i) => i.id)).toEqual(['timed', 'dateonly']);
  });

  test('computes timing per item', () => {
    const live = selectSchedule([row()], { now: new Date('2027-01-16T05:00:00Z') });
    expect(live.groups[0].items[0].timing).toBe('live');
  });
});

describe('selectAnnouncements', () => {
  const a = (over) => ({
    id: 'a', title: 'Test', body: 'b', status: 'published', pinned: false,
    published_at: '2027-01-01T10:00:00+05:30', ...over,
  });

  test('hides draft, scheduled and archived', () => {
    const r = selectAnnouncements(
      [a({ id: '1', status: 'draft' }), a({ id: '2', status: 'scheduled' }), a({ id: '3', status: 'archived' }), a({ id: '4' })],
      { now: NOW }
    );
    expect(r.map((x) => x.id)).toEqual(['4']);
  });

  test('pinned first, then newest first', () => {
    const r = selectAnnouncements(
      [
        a({ id: 'old', published_at: '2027-01-01T00:00:00Z' }),
        a({ id: 'new', published_at: '2027-01-05T00:00:00Z' }),
        a({ id: 'pin-old', pinned: true, published_at: '2026-12-20T00:00:00Z' }),
        a({ id: 'pin-new', pinned: true, published_at: '2026-12-25T00:00:00Z' }),
      ],
      { now: NOW }
    );
    expect(r.map((x) => x.id)).toEqual(['pin-new', 'pin-old', 'new', 'old']);
  });

  test('only a literal true counts as pinned', () => {
    const r = selectAnnouncements([a({ id: 'x', pinned: 'true' }), a({ id: 'y', pinned: 1 })], { now: NOW });
    expect(r.every((x) => x.pinned === false)).toBe(true);
  });

  test('a "published" row with a future published_at stays hidden', () => {
    const r = selectAnnouncements([a({ id: 'future', published_at: '2027-02-01T00:00:00Z' })], { now: NOW });
    expect(r).toEqual([]);
  });

  test('missing published_at is shown, sorted after dated ones in the same group', () => {
    const r = selectAnnouncements([a({ id: 'none', published_at: null }), a({ id: 'dated' })], { now: NOW });
    expect(r.map((x) => x.id)).toEqual(['dated', 'none']);
  });

  test('link_url only allows http(s)', () => {
    const r = selectAnnouncements(
      [a({ id: '1', link_url: 'javascript:alert(1)' }), a({ id: '2', link_url: 'https://example.com/x' })],
      { now: NOW }
    );
    const byId = Object.fromEntries(r.map((x) => [x.id, x.linkUrl]));
    expect(byId['1']).toBeNull();
    expect(byId['2']).toBe('https://example.com/x');
  });

  test('does not mutate its input', () => {
    const input = [a({ id: '1' }), a({ id: '2', pinned: true })];
    const copy = JSON.parse(JSON.stringify(input));
    selectAnnouncements(input, { now: NOW });
    expect(input).toEqual(copy);
  });
});

describe('selectPartners', () => {
  const p = (over) => ({ id: 'p', name: 'Test Partner', status: 'published', display_order: 1, logo_url: 'https://example.com/l.png', website_url: 'https://example.com', ...over });

  test('published only, in display_order, nulls last, then name', () => {
    const r = selectPartners([
      p({ id: 'hidden', status: 'draft', display_order: 0 }),
      p({ id: 'c', name: 'Zed', display_order: null }),
      p({ id: 'b', name: 'B', display_order: 2 }),
      p({ id: 'a', name: 'A', display_order: 1 }),
      p({ id: 'd', name: 'Alpha', display_order: null }),
    ]);
    expect(r.map((x) => x.id)).toEqual(['a', 'b', 'd', 'c']);
  });

  test('unsafe URLs are dropped but the partner still shows', () => {
    const [r] = selectPartners([p({ logo_url: 'javascript:x', website_url: 'data:text/html,x' })]);
    expect(r.logoUrl).toBeNull();
    expect(r.websiteUrl).toBeNull();
    expect(r.name).toBe('Test Partner');
  });

  test('empty and null give an empty list', () => {
    expect(selectPartners([])).toEqual([]);
    expect(selectPartners(null)).toEqual([]);
  });
});

describe('selectEvents', () => {
  const e = (over) => ({
    id: 'e', title: 'Test Event', slug: 't', status: 'published', venue: null, registration_url: null,
    start_date: '2027-01-16', start_time: '10:00', end_date: '2027-01-16', end_time: '13:00', ...over,
  });

  test('hides unpublished events and sorts by start with TBD last', () => {
    const r = selectEvents(
      [
        e({ id: 'tbd', title: 'TBD one', start_date: null, start_time: null, end_date: null, end_time: null }),
        e({ id: 'draft', status: 'draft' }),
        e({ id: 'late', start_time: '14:00', end_time: '15:00' }),
        e({ id: 'early' }),
      ],
      { now: NOW }
    );
    expect(r.map((x) => x.id)).toEqual(['early', 'late', 'tbd']);
    expect(r[2].timingLabel).toBe('TBD');
    expect(r[2].timing).toBeNull();
  });

  test('on the same day, date-only events sort after events with a confirmed start time', () => {
    const r = selectEvents(
      [
        e({ id: 'dateonly', title: 'AAA date only', start_time: null, end_time: null }),
        e({ id: 'afternoon', start_time: '14:00', end_time: '15:00' }),
        e({ id: 'morning', start_time: '10:00', end_time: '13:00' }),
        e({ id: 'otherday', start_date: '2027-01-15', end_date: '2027-01-15', start_time: null, end_time: null }),
      ],
      { now: NOW }
    );
    // A date-only event on an EARLIER day still comes first.
    expect(r.map((x) => x.id)).toEqual(['otherday', 'morning', 'afternoon', 'dateonly']);
  });

  test('computes timing label', () => {
    expect(selectEvents([e()], { now: NOW })[0].timingLabel).toBe('Upcoming');
    expect(selectEvents([e()], { now: new Date('2027-01-16T05:00:00Z') })[0].timingLabel).toBe('Live');
    expect(selectEvents([e()], { now: new Date('2027-01-17T05:00:00Z') })[0].timingLabel).toBe('Completed');
  });

  test('calendar link only when time is confirmed and the event is not over', () => {
    expect(selectEvents([e()], { now: NOW })[0].calendarUrl).toMatch(/^https:\/\/calendar\.google\.com\//);
    expect(selectEvents([e({ start_time: null, end_time: null })], { now: NOW })[0].calendarUrl).toBeNull();
    expect(selectEvents([e()], { now: new Date('2027-01-17T05:00:00Z') })[0].calendarUrl).toBeNull();
  });

  test('registration link is sanitised', () => {
    expect(selectEvents([e({ registration_url: 'javascript:alert(1)' })], { now: NOW })[0].registrationLink).toBeNull();
    expect(selectEvents([e({ registration_url: 'https://example.com/r' })], { now: NOW })[0].registrationLink).toBe('https://example.com/r');
  });
});
