import fs from 'fs';
import path from 'path';
import React from 'react';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import * as dataraService from '../services';
import DataraHome from '../pages/DataraHome';
import DataraSchedule from '../pages/DataraSchedule';
import ScheduleContainer from '../integration/ScheduleContainer';
import {
  buildRoadmapItems,
  selectUndatedUpcomingEvents,
  formatRoadmapDateRange,
} from '../utils/roadmap';

function makeEvent(overrides = {}) {
  return {
    id: overrides.id || 'evt-1',
    slug: overrides.slug || 'sample-event',
    route: overrides.route || `/datara/events/${overrides.slug || 'sample-event'}`,
    title: overrides.title || 'Sample Event',
    short_description: overrides.short_description || 'Event overview',
    venue: overrides.venue || 'Main Auditorium',
    start_date: 'start_date' in overrides ? overrides.start_date : '2027-01-16',
    end_date: 'end_date' in overrides ? overrides.end_date : null,
    start_time: 'start_time' in overrides ? overrides.start_time : '09:00',
    end_time: 'end_time' in overrides ? overrides.end_time : '17:00',
    display_order: 'display_order' in overrides ? overrides.display_order : 1,
    status: 'status' in overrides ? overrides.status : 'published',
    featured: 'featured' in overrides ? overrides.featured : false,
    ...overrides,
  };
}

describe('roadmap utilities', () => {
  test('formats single-day, 2-day, and cross-month ranges consistently', () => {
    expect(formatRoadmapDateRange('2026-12-15', '2026-12-15')).toEqual({
      shortDate: '15 DEC',
      date: '15 December 2026',
    });

    expect(formatRoadmapDateRange('2027-01-22', '2027-01-23')).toEqual({
      shortDate: '22, 23 JAN',
      date: '22–23 January 2027',
    });

    expect(formatRoadmapDateRange('2027-01-30', '2027-02-02')).toEqual({
      shortDate: '30 JAN–02 FEB',
      date: '30 January – 2 February 2027',
    });
  });

  test('buildRoadmapItems excludes undated, unpublished, and show_in_roadmap=false rows, keeps missing/true flags, sorts soonest first, and caps at 6', () => {
    const now = new Date('2027-01-10T10:00:00+05:30');
    const input = [
      makeEvent({ id: 'draft', title: 'Hidden Draft', start_date: '2027-01-12', status: 'draft' }),
      makeEvent({ id: 'hidden-roadmap', title: 'Excluded Roadmap Event', start_date: '2027-01-13', show_in_roadmap: false }),
      makeEvent({ id: 'hidden-roadmap-camel', title: 'Excluded Camel Event', start_date: '2027-01-14', showInRoadmap: false }),
      makeEvent({ id: 'undated', title: 'Undated Talk', start_date: null, end_date: null }),
      makeEvent({ id: 'comp-old', title: 'Old Launch', start_date: '2026-12-01', end_date: '2026-12-01' }),
      makeEvent({ id: 'comp-recent', title: 'Pre-Events Kickoff', start_date: '2026-12-15', end_date: '2026-12-15', start_time: null, end_time: null }),
      makeEvent({ id: 'comp-mid', title: 'Mid Workshop', start_date: '2026-12-10', end_date: '2026-12-10' }),
      makeEvent({ id: 'live-now', title: 'Live Qualifier', start_date: '2027-01-09', end_date: '2027-01-11', start_time: '09:30', end_time: '17:30' }),
      makeEvent({ id: 'up-late', title: 'HACKnSKY', start_date: '2027-01-22', end_date: '2027-01-23', start_time: null, end_time: null }),
      makeEvent({ id: 'up-soon', title: 'Main Day', start_date: '2027-01-16', end_date: '2027-01-16', show_in_roadmap: undefined }),
      makeEvent({ id: 'up-mid', title: 'Curtain Raiser', start_date: '2027-01-18', end_date: '2027-01-18', show_in_roadmap: true }),
    ];

    const items = buildRoadmapItems(input, now);

    expect(items).toHaveLength(6);
    expect(items.map((item) => item.title)).toEqual([
      'Live Qualifier',
      'Main Day',
      'Curtain Raiser',
      'HACKnSKY',
      'Pre-Events Kickoff',
      'Mid Workshop',
    ]);
    expect(items[0]).toMatchObject({
      shortDate: '09–11 JAN',
      timeLabel: '9:30 AM – 5:30 PM',
    });
    expect(items[3]).toMatchObject({
      shortDate: '22, 23 JAN',
      timeLabel: null,
    });
    expect(items[4]).toMatchObject({
      shortDate: '15 DEC',
      timeLabel: null,
    });
  });

  test('buildRoadmapItems hides times for all-day, midnight-only, and unknown-time events', () => {
    const now = new Date('2027-01-01T00:00:00+05:30');
    const items = buildRoadmapItems(
      [
        makeEvent({ id: 'all-day-flag', title: 'All Day Flag', start_date: '2027-01-15', start_time: '09:00', end_time: '17:00', is_all_day: true }),
        makeEvent({ id: 'midnight-open', title: 'Date Only Midnight', start_date: '2027-01-16', start_time: '00:00', end_time: null }),
        makeEvent({ id: 'midnight-full', title: 'Full 24h Window', start_date: '2027-01-17', start_time: '00:00', end_time: '23:59' }),
        makeEvent({ id: 'timed', title: 'Timed Session', start_date: '2027-01-18', start_time: '09:30', end_time: '17:30' }),
      ],
      now
    );

    expect(items.map((item) => [item.title, item.timeLabel])).toEqual([
      ['All Day Flag', null],
      ['Date Only Midnight', null],
      ['Full 24h Window', null],
      ['Timed Session', '9:30 AM – 5:30 PM'],
    ]);
  });

  test('buildRoadmapItems preserves IST calendar day for late-evening UTC timestamps', () => {
    const now = new Date('2027-01-01T00:00:00+05:30');
    const istMidnightCrossover = makeEvent({
      id: 'ist-check',
      title: 'IST Midnight Check',
      start_date: null,
      end_date: null,
      startsAt: '2027-01-15T20:00:00Z',
      endsAt: '2027-01-15T22:00:00Z',
    });

    const items = buildRoadmapItems([istMidnightCrossover], now);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      shortDate: '16 JAN',
      date: '16 January 2027',
    });
  });

  test('selectUndatedUpcomingEvents returns only published undated events marked Upcoming', () => {
    const events = [
      makeEvent({ id: 'dated', title: 'Dated Event', start_date: '2027-01-16' }),
      makeEvent({ id: 'draft-undated', title: 'Draft Event', start_date: null, status: 'draft' }),
      makeEvent({ id: 'undated-b', title: 'Design Jam', start_date: null, display_order: 2, slug: 'design-jam' }),
      makeEvent({ id: 'undated-a', title: 'AI Expo', start_date: null, display_order: 1, slug: 'ai-expo' }),
    ];

    const undated = selectUndatedUpcomingEvents(events);
    expect(undated.map((e) => e.title)).toEqual(['AI Expo', 'Design Jam']);
    expect(undated[0]).toMatchObject({
      startTime: 'Date to be announced',
      status: 'Upcoming',
      route: '/datara/events/ai-expo',
    });
  });
});

describe('DataraHome dynamic Festival Roadmap', () => {
  beforeAll(() => {
    if (typeof window.IntersectionObserver === 'undefined') {
      window.IntersectionObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('DataraHome.jsx no longer embeds hardcoded IMPORTANT_DATES roadmap items', () => {
    const homeSource = fs.readFileSync(
      path.join(__dirname, '../pages/DataraHome.jsx'),
      'utf8'
    );
    expect(homeSource).not.toContain('IMPORTANT_DATES');
    expect(homeSource).not.toContain('Official Launch');
    expect(homeSource).not.toContain('Internal Hackathon Qualifier');
    expect(homeSource).not.toContain('Curtain Raiser');
  });

  test('renders dynamic dated published events once per row with time range only when timed, and hides show_in_roadmap=false events', async () => {
    jest.spyOn(dataraService, 'getEvents').mockResolvedValue([
      makeEvent({
        id: 'e1',
        slug: 'hacknsky',
        title: 'HACKnSKY',
        start_date: '2027-01-22',
        end_date: '2027-01-23',
        start_time: null,
        end_time: null,
        featured: true,
        show_in_roadmap: true,
      }),
      makeEvent({
        id: 'e2',
        slug: 'department-day',
        title: 'Department Day',
        start_date: '2027-01-16',
        end_date: '2027-01-16',
        start_time: '09:30',
        end_time: '17:30',
        featured: true,
        show_in_roadmap: true,
      }),
      makeEvent({
        id: 'e-hidden-roadmap',
        slug: 'women-in-excellence',
        title: 'Roadmap Opted Out Event',
        start_date: '2027-01-17',
        end_date: '2027-01-17',
        show_in_roadmap: false,
      }),
      makeEvent({
        id: 'e3',
        slug: 'mystery-event',
        title: 'Undated Mystery Event',
        start_date: null,
        end_date: null,
      }),
    ]);

    render(
      <MemoryRouter>
        <DataraHome />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('region', { name: 'Festival Roadmap' })).toBeInTheDocument();
    });

    const roadmapColumn = screen.getByRole('region', { name: 'Festival Roadmap' });
    expect(within(roadmapColumn).getByText('Department Day')).toBeInTheDocument();

    expect(within(roadmapColumn).getByText('16 JAN')).toBeInTheDocument();
    expect(within(roadmapColumn).getByText(/9:30 AM\s+–\s+5:30 PM/)).toBeInTheDocument();
    expect(within(roadmapColumn).getByText('HACKnSKY')).toBeInTheDocument();
    expect(within(roadmapColumn).getByText('22, 23 JAN')).toBeInTheDocument();

    expect(within(roadmapColumn).queryByText(/16 JANUARY 2027/i)).not.toBeInTheDocument();
    expect(within(roadmapColumn).queryByText(/22–23 JANUARY 2027/i)).not.toBeInTheDocument();
    expect(within(roadmapColumn).queryByText('Roadmap Opted Out Event')).not.toBeInTheDocument();
    expect(within(roadmapColumn).queryByText('Undated Mystery Event')).not.toBeInTheDocument();
    expect(screen.getByText(/Counting Down to Main Day/i)).toBeInTheDocument();
  });

  test('shows clean empty state in roadmap without blocking countdown when no dated events exist', async () => {
    jest.spyOn(dataraService, 'getEvents').mockResolvedValue([
      makeEvent({ id: 'u1', title: 'TBD Event', start_date: null }),
    ]);

    render(
      <MemoryRouter>
        <DataraHome />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Schedule will be announced soon/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Counting Down to Main Day/i)).toBeInTheDocument();
  });

  test('shows calm error state with retry in roadmap when events fetch fails', async () => {
    const getEventsSpy = jest
      .spyOn(dataraService, 'getEvents')
      .mockRejectedValue(new Error('Network down'));

    render(
      <MemoryRouter>
        <DataraHome />
      </MemoryRouter>
    );

    const roadmapRegion = await screen.findByRole('region', { name: 'Festival Roadmap' });
    expect(within(roadmapRegion).getByText(/Unable to load festival dates right now/i)).toBeInTheDocument();

    getEventsSpy.mockResolvedValue([
      makeEvent({ id: 'e1', title: 'Recovered Event', start_date: '2027-01-16' }),
    ]);

    fireEvent.click(within(roadmapRegion).getByRole('button', { name: /Retry/i }));

    await waitFor(() => {
      expect(screen.getByText('Recovered Event')).toBeInTheDocument();
    });
    expect(getEventsSpy).toHaveBeenCalledTimes(3);
  });
});

describe('Schedule page undated Upcoming events integration', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('renders dated schedule groups and separates undated published events under Upcoming', async () => {
    jest.spyOn(dataraService, 'getSchedules').mockResolvedValue([
      {
        id: 'sch-1',
        title: 'Inaugural Session',
        date_label: 'Saturday, 16 January 2027',
        date_iso: '2027-01-16',
        start_time: '09:30',
        end_time: '11:00',
        venue: 'Main Auditorium',
        display_order: 1,
        status: 'published',
      },
    ]);

    jest.spyOn(dataraService, 'getEvents').mockResolvedValue([
      makeEvent({
        id: 'dated-1',
        slug: 'department-day',
        title: 'Department Day',
        start_date: '2027-01-16',
      }),
      makeEvent({
        id: 'undated-1',
        slug: 'ai-workshop',
        title: 'AI Innovation Workshop',
        start_date: null,
        end_date: null,
        venue: 'Seminar Hall B',
        show_in_roadmap: false,
      }),
    ]);

    render(
      <MemoryRouter>
        <DataraSchedule />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Inaugural Session')).toBeInTheDocument();
    });

    const upcomingRegion = screen.getByRole('region', { name: 'Upcoming' });
    expect(within(upcomingRegion).getByRole('link', { name: 'AI Innovation Workshop' })).toHaveAttribute(
      'href',
      '/datara/events/ai-workshop'
    );
    expect(within(upcomingRegion).getByText('Date to be announced')).toBeInTheDocument();
    expect(within(upcomingRegion).getAllByText('Upcoming')).toHaveLength(2);
    expect(within(upcomingRegion).getByText('Seminar Hall B')).toBeInTheDocument();
    expect(within(upcomingRegion).queryByText('Department Day')).not.toBeInTheDocument();
  });

  test('renders empty state cleanly when neither schedules nor undated events exist', async () => {
    jest.spyOn(dataraService, 'getSchedules').mockResolvedValue([]);
    jest.spyOn(dataraService, 'getEvents').mockResolvedValue([]);

    render(
      <MemoryRouter>
        <ScheduleContainer />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Schedule will be announced soon/i)).toBeInTheDocument();
    });
  });
});
