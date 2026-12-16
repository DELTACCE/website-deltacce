/* eslint-disable no-script-url -- a javascript: URL is used on purpose to prove it is rejected */
import * as api from '../../services/dataraApi';
import {
  SERVICE_SOURCE,
  getAnnouncements,
  getEvents,
  getGallery,
  getPartners,
  getSchedules,
  submitEnquiry,
} from '../services/api/apiService';
import { selectEvents } from '../selectors/events';
import { selectSchedule } from '../selectors/schedule';
import { selectAnnouncements } from '../selectors/announcements';
import { selectPartners } from '../selectors/partners';
import { selectGallery } from '../selectors/gallery';
import { toAnnouncementItem, toScheduleListProps } from '../integration/adapters';

jest.mock('../../services/dataraApi', () => ({
  getPublicEvents: jest.fn(),
  getPublicSchedules: jest.fn(),
  getPublicAnnouncements: jest.fn(),
  getPublicPartners: jest.fn(),
  getPublicGallery: jest.fn(),
  submitContactEnquiry: jest.fn(),
  submitSponsorshipEnquiry: jest.fn(),
}));

// Rows below have the shape dataraApi.js produces (its normalize* functions).
// All names are obvious test fixtures.
const ok = (data) => ({ data, error: null });
const fail = (message, extra = {}) => ({ data: null, error: Object.assign(new Error(message), extra) });

const eventRow = (over = {}) => ({
  id: 'e1', slug: 'department-day', title: 'Test Event', category: 'Main Event', summary: 'Summary', description: 'Long text',
  poster: 'https://example.com/p.png', startAt: '2027-01-16T04:30:00+00:00', endAt: '2027-01-16T07:30:00+00:00',
  venue: 'Test Hall', registrationUrl: null, isFeatured: false, status: 'Upcoming', publishStatus: 'published', ...over,
});

beforeEach(() => {
  Object.values(api)
    .filter((fn) => typeof fn === 'function' && typeof fn.mockReset === 'function')
    .forEach((fn) => fn.mockReset());
});

test('identifies itself as the Supabase source', () => {
  expect(SERVICE_SOURCE).toBe('supabase');
});

describe('getEvents', () => {
  test('splits UTC timestamps into IST date and time', async () => {
    api.getPublicEvents.mockResolvedValue(ok([eventRow()]));
    const [e] = await getEvents();
    expect(e).toMatchObject({
      id: 'e1', slug: 'department-day', title: 'Test Event', start_date: '2027-01-16', start_time: '10:00',
      end_date: '2027-01-16', end_time: '13:00', poster_url: 'https://example.com/p.png', venue: 'Test Hall',
    });
  });

  test('an IST morning that is the previous UTC day lands on the right IST date', async () => {
    api.getPublicEvents.mockResolvedValue(ok([eventRow({ startAt: '2027-01-15T20:00:00Z', endAt: null })]));
    const [e] = await getEvents();
    expect(e.start_date).toBe('2027-01-16');
    expect(e.start_time).toBe('01:30');
  });

  test('an event with no end keeps no end, so it is never called Completed', async () => {
    api.getPublicEvents.mockResolvedValue(ok([eventRow({ slug: 'pre-events', startAt: '2026-12-14T18:30:00Z', endAt: null })]));
    const [e] = await getEvents();
    expect(e).toMatchObject({ start_date: '2026-12-15', end_date: null, end_time: null });
    const [selected] = selectEvents([e], { now: new Date('2027-03-01T00:00:00Z') });
    expect(selected.timing).toBeNull();
    expect(selected.timingLabel).toBe('TBD');
  });

  test('"TBD" venue text becomes empty, so no calendar link gets "TBD" as its location', async () => {
    api.getPublicEvents.mockResolvedValue(ok([eventRow({ venue: 'TBD' })]));
    const [e] = await getEvents();
    expect(e.venue).toBeNull();
    const [selected] = selectEvents([e], { now: new Date('2027-01-01T00:00:00Z') });
    expect(new URL(selected.calendarUrl).searchParams.has('location')).toBe(false);
  });

  test('their status label is ignored and recomputed by my logic', async () => {
    api.getPublicEvents.mockResolvedValue(ok([eventRow({ status: 'Completed' })]));
    const [e] = await getEvents();
    const [selected] = selectEvents([e], { now: new Date('2027-01-16T05:00:00Z') });
    expect(selected.timingLabel).toBe('Live');
  });

  test('an event with no start date has no dates and shows TBD', async () => {
    api.getPublicEvents.mockResolvedValue(ok([eventRow({ startAt: null, endAt: null })]));
    const [e] = await getEvents();
    expect(e).toMatchObject({ start_date: null, start_time: null, end_date: null, end_time: null });
    expect(selectEvents([e])[0].timingLabel).toBe('TBD');
  });

  test('rows reach the selectors as visible', async () => {
    api.getPublicEvents.mockResolvedValue(ok([eventRow()]));
    expect(selectEvents(await getEvents())).toHaveLength(1);
  });

  test('an unsafe registration link is dropped by the selectors', async () => {
    api.getPublicEvents.mockResolvedValue(ok([eventRow({ registrationUrl: 'javascript:alert(1)' })]));
    expect(selectEvents(await getEvents())[0].registrationLink).toBeNull();
  });

  test('throws when the data service reports an error, so the page shows a retry', async () => {
    api.getPublicEvents.mockResolvedValue(fail('Failed to load events'));
    await expect(getEvents()).rejects.toThrow('Failed to load events');
  });

  test('tolerates null data', async () => {
    api.getPublicEvents.mockResolvedValue(ok(null));
    expect(await getEvents()).toEqual([]);
  });
});

describe('getSchedules', () => {
  const item = (over = {}) => ({
    id: 's1', eventId: null, title: 'Test Session', description: 'Desc', startAt: '2027-01-16T04:30:00Z', endAt: '2027-01-16T07:30:00Z',
    venue: 'Test Hall', displayOrder: 1, ...over,
  });
  const groups = (items) => [{ dateKey: 'k', dateLabel: 'L', items }];

  test('flattens their date groups back to rows and regroups through my selector', async () => {
    api.getPublicSchedules.mockResolvedValue(ok({
      groups: [
        { dateKey: '2027-01-16', dateLabel: 'a', items: [item({ id: 'a' }), item({ id: 'b', startAt: '2027-01-16T08:30:00Z', endAt: '2027-01-16T10:00:00Z' })] },
        { dateKey: '2027-01-17', dateLabel: 'b', items: [item({ id: 'c', startAt: '2027-01-17T04:30:00Z', endAt: null })] },
      ],
      isEmpty: false,
    }));
    const rows = await getSchedules();
    expect(rows.map((r) => r.id)).toEqual(['a', 'b', 'c']);
    const result = selectSchedule(rows, { now: new Date('2027-01-01T00:00:00Z') });
    expect(result.groups.map((g) => g.dateKey)).toEqual(['2027-01-16', '2027-01-17']);
    const list = toScheduleListProps(result);
    expect(list.groups[0].items[0]).toMatchObject({ startTime: '10:00 AM', endTime: '1:00 PM', venue: 'Test Hall' });
    expect(list.groups[0].items[1]).toMatchObject({ startTime: '2:00 PM', endTime: '3:30 PM' });
  });

  test('a session with no start time goes to the "to be announced" group', async () => {
    api.getPublicSchedules.mockResolvedValue(ok({ groups: groups([item({ startAt: null, endAt: null })]), isEmpty: false }));
    const result = selectSchedule(await getSchedules());
    expect(result.groups[0].dateKey).toBeNull();
    expect(result.groups[0].dateLabel).toBe('Date to be announced');
  });

  test('"To Be Announced" venue becomes empty', async () => {
    api.getPublicSchedules.mockResolvedValue(ok({ groups: groups([item({ venue: 'To Be Announced' })]), isEmpty: false }));
    expect((await getSchedules())[0].venue).toBeNull();
  });

  test('an empty schedule gives the empty-state message', async () => {
    api.getPublicSchedules.mockResolvedValue(ok({ groups: [], isEmpty: true }));
    const result = selectSchedule(await getSchedules());
    expect(result.isEmpty).toBe(true);
    expect(result.emptyMessage).toBe('Schedule will be announced soon');
  });

  test('throws on error and tolerates missing groups', async () => {
    api.getPublicSchedules.mockResolvedValue(fail('boom'));
    await expect(getSchedules()).rejects.toThrow('boom');
    api.getPublicSchedules.mockResolvedValue(ok({}));
    expect(await getSchedules()).toEqual([]);
  });
});

describe('getAnnouncements', () => {
  const row = (over = {}) => ({
    id: 'a1', title: 'Test Notice', summary: 'Short', body: 'A much longer body', category: 'Important Notice',
    pinned: true, publishedAt: '2026-12-10T00:00:00+05:30', externalLink: 'https://example.com/x', ...over,
  });

  test('maps fields and the card shows the short summary', async () => {
    api.getPublicAnnouncements.mockResolvedValue(ok([row()]));
    const [a] = selectAnnouncements(await getAnnouncements(), { now: new Date('2027-01-01T00:00:00Z') });
    expect(a).toMatchObject({ id: 'a1', pinned: true, linkUrl: 'https://example.com/x' });
    expect(toAnnouncementItem(a)).toMatchObject({ summary: 'Short', publishedAt: '2026-12-10', category: 'Important Notice', pinned: true });
  });

  test('falls back to the body when there is no summary', async () => {
    api.getPublicAnnouncements.mockResolvedValue(ok([row({ summary: '' })]));
    const [a] = selectAnnouncements(await getAnnouncements(), { now: new Date('2027-01-01T00:00:00Z') });
    expect(toAnnouncementItem(a).summary).toBe('A much longer body');
  });

  test('pinned first, then newest, using my ordering', async () => {
    api.getPublicAnnouncements.mockResolvedValue(ok([
      row({ id: 'old', pinned: false, publishedAt: '2026-12-01T00:00:00Z' }),
      row({ id: 'new', pinned: false, publishedAt: '2026-12-05T00:00:00Z' }),
      row({ id: 'pin', pinned: true, publishedAt: '2026-11-01T00:00:00Z' }),
    ]));
    const ids = selectAnnouncements(await getAnnouncements(), { now: new Date('2027-01-01T00:00:00Z') }).map((a) => a.id);
    expect(ids).toEqual(['pin', 'new', 'old']);
  });

  test('throws on error', async () => {
    api.getPublicAnnouncements.mockResolvedValue(fail('x'));
    await expect(getAnnouncements()).rejects.toThrow('x');
  });
});

describe('getPartners', () => {
  test('maps fields, keeps display order and drops unsafe links', async () => {
    api.getPublicPartners.mockResolvedValue(ok([
      { id: 'p2', name: 'Second', category: 'Partner', logoUrl: 'https://example.com/b.png', websiteUrl: 'javascript:alert(1)', displayOrder: 2 },
      { id: 'p1', name: 'First', category: 'Sponsor', logoUrl: 'https://example.com/a.png', websiteUrl: 'https://example.com', displayOrder: 1 },
    ]));
    const partners = selectPartners(await getPartners());
    expect(partners.map((p) => p.id)).toEqual(['p1', 'p2']);
    expect(partners[0]).toMatchObject({ category: 'Sponsor', logoUrl: 'https://example.com/a.png', websiteUrl: 'https://example.com/' });
    expect(partners[1].websiteUrl).toBeNull();
  });

  test('throws on error', async () => {
    api.getPublicPartners.mockResolvedValue(fail('x'));
    await expect(getPartners()).rejects.toThrow('x');
  });
});

describe('getGallery', () => {
  const row = (over = {}) => ({ id: 'g1', url: 'https://example.com/a.jpg', alt: 'Alt A', caption: 'Cap', mediaType: 'image', displayOrder: 1, ...over });

  test('images are mapped with their alt text', async () => {
    api.getPublicGallery.mockResolvedValue(ok([row()]));
    const [image] = selectGallery(await getGallery());
    expect(image).toMatchObject({ id: 'g1', url: 'https://example.com/a.jpg', alt: 'Alt A', title: 'Cap' });
  });

  test('videos are left out, because the lightbox cannot play them', async () => {
    api.getPublicGallery.mockResolvedValue(ok([row({ id: 'v', mediaType: 'video' }), row({ id: 'i' })]));
    expect((await getGallery()).map((r) => r.id)).toEqual(['i']);
  });

  test('a row with no URL is dropped by the selector', async () => {
    api.getPublicGallery.mockResolvedValue(ok([row({ url: null })]));
    expect(selectGallery(await getGallery())).toEqual([]);
  });

  test('throws on error', async () => {
    api.getPublicGallery.mockResolvedValue(fail('x'));
    await expect(getGallery()).rejects.toThrow('x');
  });
});

describe('submitEnquiry', () => {
  const accepted = ok({ accepted: true, message: 'Thanks' });

  test('contact: sends the values with the allowed source page', async () => {
    api.submitContactEnquiry.mockResolvedValue(accepted);
    const values = { name: 'Test User', email: 'test@example.com', subject: 'Hi there', message: 'A long enough message.' };
    expect(await submitEnquiry('contact', values)).toEqual({ ok: true });
    expect(api.submitContactEnquiry).toHaveBeenCalledWith({ ...values, sourcePage: '/datara/contact' });
    expect(api.submitSponsorshipEnquiry).not.toHaveBeenCalled();
  });

  test('sponsorship: uses the sponsorship function', async () => {
    api.submitSponsorshipEnquiry.mockResolvedValue(accepted);
    const values = { name: 'Test User', organisation: 'Test Org', email: 'test@example.com', phone: '', message: 'A long enough message.' };
    expect(await submitEnquiry('sponsorship', values)).toEqual({ ok: true });
    expect(api.submitSponsorshipEnquiry).toHaveBeenCalledWith({ ...values, sourcePage: '/datara/contact' });
  });

  test('rate limiting is reported as such', async () => {
    api.submitContactEnquiry.mockResolvedValue(fail('Too many', { code: 'RATE_LIMITED', status: 429 }));
    expect(await submitEnquiry('contact', {})).toEqual({ ok: false, reason: 'rate_limited' });
  });

  test('validation errors carry their field messages', async () => {
    const fieldErrors = { email: 'Please provide a valid email address.' };
    api.submitContactEnquiry.mockResolvedValue(fail('Review', { code: 'VALIDATION_ERROR', fieldErrors }));
    expect(await submitEnquiry('contact', {})).toEqual({ ok: false, reason: 'validation', fieldErrors });
  });

  test('a missing Supabase configuration means "backend pending", not a failure', async () => {
    api.submitContactEnquiry.mockResolvedValue(fail('Supabase client is not configured. Ensure REACT_APP_SUPABASE_URL and REACT_APP_SUPABASE_ANON_KEY are set.'));
    expect(await submitEnquiry('contact', {})).toEqual({ ok: false, reason: 'not_configured' });
  });

  test('network and server errors are failures with their code', async () => {
    api.submitContactEnquiry.mockResolvedValue(fail('down', { code: 'NETWORK_ERROR' }));
    expect(await submitEnquiry('contact', {})).toEqual({ ok: false, reason: 'NETWORK_ERROR' });
    api.submitContactEnquiry.mockResolvedValue(fail('boom'));
    expect(await submitEnquiry('contact', {})).toEqual({ ok: false, reason: 'error' });
  });

  test('a response that is not "accepted" is a failure, never a success', async () => {
    api.submitContactEnquiry.mockResolvedValue(ok({ accepted: false }));
    const result = await submitEnquiry('contact', {});
    expect(result.ok).toBe(false);
  });

  test('an unknown kind sends nothing', async () => {
    expect(await submitEnquiry('newsletter', {})).toEqual({ ok: false, reason: 'unknown_kind' });
    expect(api.submitContactEnquiry).not.toHaveBeenCalled();
    expect(api.submitSponsorshipEnquiry).not.toHaveBeenCalled();
  });
});
