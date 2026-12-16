/* eslint-disable no-script-url -- a javascript: URL is used on purpose to prove it is rejected */
import { toAnnouncementItem, toPartnerItem, toScheduleListProps } from '../integration/adapters';
import { selectSchedule } from '../selectors/schedule';
import { selectAnnouncements } from '../selectors/announcements';
import { selectPartners } from '../selectors/partners';

describe('toScheduleListProps (-> ScheduleList { groups, isEmpty })', () => {
  const rows = [
    {
      id: 's1', event_id: 'e', title: 'Test Session', description: 'Desc', status: 'published', venue: 'Test Hall',
      start_datetime: '2027-01-16T10:00:00+05:30', end_datetime: '2027-01-16T13:00:00+05:30',
    },
    {
      id: 's2', event_id: 'e', title: 'No Venue', description: null, status: 'published', venue: null,
      start_datetime: '2027-01-16T14:00:00+05:30', end_datetime: null,
    },
    { id: 's3', event_id: 'e', title: 'Undated', status: 'published', start_datetime: null, end_datetime: null },
  ];

  test('uses startTime / endTime strings in IST, as ScheduleList expects', () => {
    const props = toScheduleListProps(selectSchedule(rows));
    expect(props.isEmpty).toBe(false);
    const [first, second] = props.groups[0].items;
    expect(first).toMatchObject({ id: 's1', title: 'Test Session', startTime: '10:00 AM', endTime: '1:00 PM', venue: 'Test Hall' });
    // A missing end becomes "TBD", which ScheduleList hides.
    expect(second).toMatchObject({ startTime: '2:00 PM', endTime: 'TBD', venue: '' });
  });

  test('undated items keep a TBD time inside the trailing group', () => {
    const props = toScheduleListProps(selectSchedule(rows));
    const last = props.groups[props.groups.length - 1];
    expect(last.dateLabel).toBe('Date to be announced');
    expect(last.items[0]).toMatchObject({ startTime: 'TBD', endTime: 'TBD' });
  });

  test('a date-only item prints TBD for both times', () => {
    const props = toScheduleListProps(
      selectSchedule([{ id: 'x', title: 'Day only', status: 'published', start_datetime: '2026-12-14', end_datetime: null }])
    );
    expect(props.groups[0].items[0]).toMatchObject({ startTime: 'TBD', endTime: 'TBD' });
  });

  test('empty or missing input gives the empty state', () => {
    expect(toScheduleListProps(selectSchedule([]))).toEqual({ groups: [], isEmpty: true });
    expect(toScheduleListProps(null)).toEqual({ groups: [], isEmpty: true });
    expect(toScheduleListProps(undefined)).toEqual({ groups: [], isEmpty: true });
  });
});

describe('toAnnouncementItem (-> AnnouncementCard { item })', () => {
  const [item] = selectAnnouncements(
    [{ id: 'a', title: 'Test', body: 'Body text', status: 'published', pinned: true, published_at: '2027-01-15T20:00:00Z', category: 'Notice' }],
    { now: new Date('2027-02-01T00:00:00Z') }
  );

  test('maps body to summary and prints the IST calendar date', () => {
    // 20:00 UTC on 15 Jan is already 16 Jan in IST.
    expect(toAnnouncementItem(item)).toEqual({
      id: 'a', title: 'Test', summary: 'Body text', publishedAt: '2027-01-16', category: 'Notice', pinned: true,
    });
  });

  test('tolerates missing optional fields', () => {
    const bare = toAnnouncementItem({ id: 'x', title: 'T', publishedAt: null });
    expect(bare).toEqual({ id: 'x', title: 'T', summary: '', publishedAt: '', category: '', pinned: false });
  });
});

describe('toPartnerItem (-> PartnerCard { partner })', () => {
  test('passes only safe, sanitised URLs', () => {
    const [partner] = selectPartners([
      { id: 'p', name: 'Test Partner', status: 'published', logo_url: 'https://example.com/l.png', website_url: 'javascript:alert(1)' },
    ]);
    expect(toPartnerItem(partner)).toEqual({
      id: 'p', name: 'Test Partner', logoUrl: 'https://example.com/l.png', websiteUrl: null, category: '',
    });
  });
});
