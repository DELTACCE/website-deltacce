import React from 'react';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import {
  selectEvents,
  selectFeaturedEvents,
  toEventCard,
} from '../selectors/events';

let mockPublicRows = {};

function mockCreateQueryChain(table) {
  let slugFilter = null;
  let featuredFilter = null;
  const applyFilters = () => {
    let rows = [...(mockPublicRows[table] || [])];
    if (slugFilter) rows = rows.filter((r) => r.slug === slugFilter);
    if (featuredFilter !== null) rows = rows.filter((r) => Boolean(r.is_featured) === featuredFilter);
    return rows;
  };
  const chain = {
    select: () => chain,
    eq: (col, val) => {
      if (col === 'slug') slugFilter = val;
      if (col === 'is_featured') featuredFilter = Boolean(val);
      return chain;
    },
    order: () => chain,
    limit: () => chain,
    maybeSingle: async () => {
      const rows = applyFilters();
      return { data: rows[0] || null, error: null };
    },
    then: (resolve, reject) =>
      Promise.resolve({ data: applyFilters(), error: null }).then(resolve, reject),
  };
  return chain;
}

jest.mock('../../lib/supabaseClient', () => ({
  supabase: {
    supabaseUrl: 'https://local.supabase.test',
    from: jest.fn((table) => mockCreateQueryChain(table)),
    storage: {
      from: jest.fn((bucket) => ({
        getPublicUrl: (path) => ({
          data: {
            publicUrl: `https://local.supabase.test/storage/v1/object/public/${bucket}/${path}`,
          },
        }),
      })),
    },
  },
}));

const DataraRoutes = require('../routes/DataraRoutes').default;
const { supabase } = require('../../lib/supabaseClient');

const BASE_EVENTS = [
  {
    id: '00000000-0000-4027-8000-000000000101',
    slug: 'department-day',
    title: 'Department Day',
    subtitle: 'Celebrating Our Journey.',
    category: 'main_event',
    short_description: 'Department Day flagship programme.',
    description: 'Full Department Day programme.',
    start_at: '2027-01-16T04:30:00+00:00',
    end_at: '2027-01-16T07:30:00+00:00',
    date_label: '16 January 2027',
    timezone: 'Asia/Kolkata',
    venue: 'Christ College of Engineering',
    eligibility: null,
    registration_url: null,
    is_featured: true,
    display_order: 1,
    status: 'published',
  },
  {
    id: '00000000-0000-4027-8000-000000000102',
    slug: 'women-in-excellence',
    title: "DISHA '27 — Women in Excellence",
    subtitle: 'Women in Excellence.',
    category: 'award_ceremony',
    short_description: 'Honouring inspiring women.',
    description: 'Honouring inspiring women.',
    start_at: '2027-01-16T04:30:00+00:00',
    end_at: '2027-01-16T07:30:00+00:00',
    date_label: '16 January 2027',
    timezone: 'Asia/Kolkata',
    venue: 'Christ College of Engineering',
    eligibility: null,
    registration_url: null,
    is_featured: true,
    display_order: 2,
    status: 'published',
  },
  {
    id: '00000000-0000-4027-8000-000000000103',
    slug: 'proshow',
    title: 'Pro Show',
    subtitle: 'Feel the Energy.',
    category: 'entertainment',
    short_description: 'Live musical performance.',
    description: 'Live musical performance.',
    start_at: '2027-01-16T08:30:00+00:00',
    end_at: '2027-01-16T10:00:00+00:00',
    date_label: '16 January 2027',
    timezone: 'Asia/Kolkata',
    venue: 'Christ College of Engineering',
    eligibility: null,
    registration_url: null,
    is_featured: true,
    display_order: 3,
    status: 'published',
  },
  {
    id: '00000000-0000-4027-8000-000000000104',
    slug: 'pre-events',
    title: 'Technical Pre-Events',
    subtitle: "The Build-Up to DATARA '27.",
    category: 'pre_event',
    short_description: 'Technical competitions and challenges.',
    description: 'Technical competitions and challenges.',
    start_at: '2026-12-14T18:30:00+00:00',
    end_at: null,
    date_label: '15 December 2026 onwards',
    timezone: 'Asia/Kolkata',
    venue: 'To Be Announced',
    eligibility: null,
    registration_url: null,
    is_featured: true,
    display_order: 4,
    status: 'published',
  },
  {
    id: '00000000-0000-4027-8000-000000000105',
    slug: 'hacknsky',
    title: 'HACKnSKY',
    subtitle: 'Innovation Beyond Boundaries.',
    category: 'main_event',
    short_description: 'Overnight destination hackathon.',
    description: 'Overnight destination hackathon details.',
    start_at: '2027-01-21T18:30:00+00:00',
    end_at: '2027-01-23T18:29:00+00:00',
    date_label: '22–23 January 2027',
    timezone: 'Asia/Kolkata',
    venue: 'Riveredge Resort & Sky Storm',
    eligibility: null,
    registration_url: 'https://www.hacknsky.in/',
    is_featured: true,
    display_order: 5,
    status: 'published',
  },
];

async function visit(path) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/datara/*" element={<DataraRoutes />} />
      </Routes>
    </MemoryRouter>
  );
  await waitFor(() => {
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
}

beforeEach(() => {
  mockPublicRows = {
    datara_public_events: [...BASE_EVENTS],
    datara_public_schedules: [],
    datara_public_announcements: [],
    datara_public_partners: [],
    datara_public_gallery: [],
    datara_public_site_settings: [],
    datara_public_artists: [],
    datara_public_award_categories: [],
    datara_public_awardees: [],
    datara_public_technical_pre_events: [],
  };
  supabase.from.mockImplementation((table) => mockCreateQueryChain(table));
  supabase.storage.from.mockImplementation((bucket) => ({
    getPublicUrl: (path) => ({
      data: {
        publicUrl: `https://local.supabase.test/storage/v1/object/public/${bucket}/${path}`,
      },
    }),
  }));
});

describe('Event selectors for featured and general events', () => {
  test('selectFeaturedEvents returns only published and featured events while hiding draft, unpublished, and archived rows', () => {
    const rows = [
      { id: '1', slug: 'general-pub', title: 'General Published', category: 'general', status: 'published', featured: true, start_date: '2027-01-10' },
      { id: '2', slug: 'general-nonfeat', title: 'General Non-Featured', category: 'general', status: 'published', featured: false, start_date: '2027-01-11' },
      { id: '3', slug: 'hidden-draft', title: 'Hidden Draft', category: 'general', status: 'draft', featured: true, start_date: '2027-01-12' },
      { id: '4', slug: 'hidden-unpub', title: 'Hidden Unpublished', category: 'general', status: 'unpublished', featured: true, start_date: '2027-01-12' },
      { id: '5', slug: 'hidden-arch', title: 'Hidden Archived', category: 'general', status: 'archived', featured: true, start_date: '2027-01-12' },
    ];

    expect(selectEvents(rows).map((e) => e.slug)).toEqual(['general-pub', 'general-nonfeat']);
    expect(selectFeaturedEvents(rows).map((e) => e.slug)).toEqual(['general-pub']);

    const card = toEventCard(selectEvents(rows)[1], 1);
    expect(card).toMatchObject({
      number: '02',
      slug: 'general-nonfeat',
      title: 'General Non-Featured',
      category: 'General',
      route: '/datara/events/general-nonfeat',
      featured: false,
    });
  });
});

describe('Public Events page & Home Featured Events integration', () => {
  test('displays published flagship events, HACKnSKY, and newly created general events regardless of Featured status', async () => {
    mockPublicRows.datara_public_events = [
      ...BASE_EVENTS,
      {
        id: 'e-new-general',
        slug: 'ai-workshop',
        title: 'AI Hands-On Workshop',
        subtitle: null,
        category: 'general',
        short_description: 'Student-led ML lab session.',
        description: 'Full workshop agenda.',
        start_at: '2027-01-12T04:30:00+00:00',
        end_at: null,
        date_label: '12 January 2027',
        timezone: 'Asia/Kolkata',
        venue: 'To Be Announced',
        eligibility: 'All Students',
        registration_url: null,
        is_featured: false,
        display_order: 6,
        status: 'published',
      },
    ];

    await visit('/datara/events');
    const eventsMain = within(screen.getByRole('main'));

    expect(eventsMain.getByRole('heading', { name: 'Department Day' })).toBeInTheDocument();
    expect(eventsMain.getByRole('heading', { name: "DISHA '27 — Women in Excellence" })).toBeInTheDocument();
    expect(eventsMain.getByRole('heading', { name: 'Pro Show' })).toBeInTheDocument();
    expect(eventsMain.getByRole('heading', { name: 'Technical Pre-Events' })).toBeInTheDocument();
    expect(eventsMain.getByRole('heading', { name: 'HACKnSKY' })).toBeInTheDocument();
    expect(eventsMain.getByRole('heading', { name: 'AI Hands-On Workshop' })).toBeInTheDocument();
    expect(eventsMain.getByText('General')).toBeInTheDocument();
    cleanup();

    await visit('/datara');
    const featuredSection = within(screen.getByRole('region', { name: 'featured events' }));

    expect(featuredSection.getByRole('heading', { name: 'Department Day' })).toBeInTheDocument();
    expect(featuredSection.getByRole('heading', { name: 'HACKnSKY' })).toBeInTheDocument();
    expect(featuredSection.queryByRole('heading', { name: 'AI Hands-On Workshop' })).not.toBeInTheDocument();
  });

  test('toggling Featured controls Home Featured Events independently from the Events page', async () => {
    const generalEvent = {
      id: 'e-gen-toggle',
      slug: 'community-jam',
      title: 'Data Science Community Jam',
      subtitle: 'Open Meetup',
      category: 'entertainment',
      short_description: 'Evening showcase.',
      description: 'Evening showcase details.',
      start_at: '2026-12-22T14:00:00+00:00',
      end_at: '2026-12-22T16:00:00+00:00',
      date_label: '22 December 2026',
      timezone: 'Asia/Kolkata',
      venue: 'Auditorium',
      eligibility: null,
      registration_url: null,
      is_featured: true,
      display_order: 7,
      status: 'published',
    };

    mockPublicRows.datara_public_events = [...BASE_EVENTS, generalEvent];

    await visit('/datara');
    const featuredWhenEnabled = within(screen.getByRole('region', { name: 'featured events' }));
    expect(featuredWhenEnabled.getByRole('heading', { name: 'Data Science Community Jam' })).toBeInTheDocument();
    cleanup();

    // Disable Featured while keeping the event published
    mockPublicRows.datara_public_events = [
      ...BASE_EVENTS,
      { ...generalEvent, is_featured: false },
    ];

    await visit('/datara');
    const featuredWhenDisabled = within(screen.getByRole('region', { name: 'featured events' }));
    expect(featuredWhenDisabled.queryByRole('heading', { name: 'Data Science Community Jam' })).not.toBeInTheDocument();
    cleanup();

    await visit('/datara/events');
    const eventsMain = within(screen.getByRole('main'));
    expect(eventsMain.getByRole('heading', { name: 'Data Science Community Jam' })).toBeInTheDocument();
  });

  test('unpublishing a flagship event still hides it from both Events and Home, while leaving other events intact', async () => {
    mockPublicRows.datara_public_events = BASE_EVENTS.filter((e) => e.slug !== 'proshow');

    await visit('/datara/events');
    expect(screen.queryByRole('heading', { name: 'Pro Show' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Department Day' })).toBeInTheDocument();
    cleanup();

    await visit('/datara');
    const featuredSection = within(screen.getByRole('region', { name: 'featured events' }));
    expect(featuredSection.queryByRole('heading', { name: 'Pro Show' })).not.toBeInTheDocument();
    expect(featuredSection.getByRole('heading', { name: 'Department Day' })).toBeInTheDocument();
  });

  test('general event and HACKnSKY detail routes render live details cleanly and unknown slugs show Not Found', async () => {
    mockPublicRows.datara_public_events = [
      ...BASE_EVENTS,
      {
        id: 'e-gen-detail',
        slug: 'data-viz-challenge',
        title: 'Data Viz Challenge',
        subtitle: 'Storytelling with Data',
        category: 'general',
        short_description: 'Visualize real datasets.',
        description: 'Participants create interactive charts.',
        additional_details: 'Bring your own laptop.',
        start_at: '2027-01-10T04:30:00+00:00',
        end_at: '2027-01-10T07:30:00+00:00',
        date_label: '10 January 2027',
        timezone: 'Asia/Kolkata',
        venue: 'Data Lab 2',
        eligibility: 'Open to UG/PG students',
        registration_url: null,
        is_featured: false,
        display_order: 8,
        status: 'published',
      },
    ];

    await visit('/datara/events/data-viz-challenge');
    expect(screen.getByRole('heading', { level: 1, name: 'Data Viz Challenge' })).toBeInTheDocument();
    expect(screen.getByText('Participants create interactive charts.')).toBeInTheDocument();
    expect(screen.getByText('Bring your own laptop.')).toBeInTheDocument();
    expect(screen.getByText('Data Lab 2')).toBeInTheDocument();
    cleanup();

    await visit('/datara/events/hacknsky');
    expect(screen.getByRole('heading', { level: 1, name: 'HACKnSKY' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Visit Official Portal/i })).toHaveAttribute(
      'href',
      'https://www.hacknsky.in/'
    );
    cleanup();

    await visit('/datara/events/unpublished-draft-event');
    expect(screen.getByRole('heading', { level: 1, name: 'DATARA Page Not Found' })).toBeInTheDocument();
  });

  test.each([1, 2, 3, 4, 5, 6, 7])(
    'Events and Home Featured Events use the centered datara-events-grid container for %i event(s)',
    async (count) => {
      const sampleEvents = Array.from({ length: count }, (_, idx) => ({
        id: `e-count-${idx + 1}`,
        slug: `sample-event-${idx + 1}`,
        title: `Sample Event ${idx + 1}`,
        subtitle: null,
        category: 'general',
        short_description: `Summary ${idx + 1}.`,
        description: `Description ${idx + 1}.`,
        start_at: `2027-01-${String(10 + idx).padStart(2, '0')}T04:30:00+00:00`,
        end_at: `2027-01-${String(10 + idx).padStart(2, '0')}T07:30:00+00:00`,
        date_label: `${10 + idx} January 2027`,
        timezone: 'Asia/Kolkata',
        venue: 'Christ College of Engineering',
        eligibility: null,
        registration_url: null,
        is_featured: true,
        display_order: idx + 1,
        status: 'published',
      }));
      mockPublicRows.datara_public_events = sampleEvents;

      await visit('/datara/events');
      const eventsGrid = screen.getByTestId('datara-events-grid');
      expect(eventsGrid).toHaveClass('datara-events-grid');
      expect(within(eventsGrid).getAllByRole('article')).toHaveLength(count);
      cleanup();

      await visit('/datara');
      const featuredGrid = screen.getByTestId('datara-featured-events-grid');
      expect(featuredGrid).toHaveClass('datara-events-grid');
      expect(within(featuredGrid).getAllByRole('article')).toHaveLength(count);
    }
  );

  test('all event cards render uniform structural slots regardless of title/description length or missing fields', async () => {
    mockPublicRows.datara_public_events = [
      ...BASE_EVENTS,
      {
        id: 'e-short',
        slug: 'quick-talk',
        title: 'AI',
        subtitle: null,
        category: 'general',
        short_description: 'Short.',
        description: null,
        start_at: null,
        end_at: null,
        date_label: null,
        timezone: 'Asia/Kolkata',
        venue: null,
        eligibility: null,
        registration_url: null,
        is_featured: true,
        display_order: 6,
        status: 'published',
      },
      {
        id: 'e-long',
        slug: 'long-symposium',
        title: 'International Data Science & Computational Intelligence Symposium',
        subtitle: 'Three Lines Of Title & Detailed Overview',
        category: 'main_event',
        short_description:
          'An extended multi-sentence summary covering workshops, keynote panels, research posters, and hands-on technical sessions across campus.',
        description: null,
        start_at: '2027-01-19T04:30:00+00:00',
        end_at: '2027-01-19T11:30:00+00:00',
        date_label: '19 January 2027',
        timezone: 'Asia/Kolkata',
        venue: 'Main Auditorium, Christ College of Engineering',
        eligibility: null,
        registration_url: null,
        is_featured: true,
        display_order: 7,
        status: 'published',
      },
    ];

    await visit('/datara/events');
    const topbars = screen.getAllByTestId('datara-event-card-topbar');
    const heroes = screen.getAllByTestId('datara-event-card-hero');
    const bodies = screen.getAllByTestId('datara-event-card-body');
    const footers = screen.getAllByTestId('datara-event-card-footer');

    expect(topbars).toHaveLength(7);
    expect(heroes).toHaveLength(7);
    expect(bodies).toHaveLength(7);
    expect(footers).toHaveLength(7);

    topbars.forEach((bar) => expect(bar).toHaveClass('min-h-[60px]', 'shrink-0'));
    heroes.forEach((hero) => expect(hero).toHaveClass('min-h-[212px]', 'shrink-0'));
    bodies.forEach((body) => expect(body).toHaveClass('flex-1', 'flex-col', 'justify-between'));
    footers.forEach((footer) => expect(footer).toHaveClass('mt-auto', 'min-h-[54px]', 'shrink-0'));
  });

  test('renders promoted poster as blurred hero background with dark-purple overlay and crisp foreground text across Events and Home', async () => {
    mockPublicRows.datara_public_events = [
      {
        ...BASE_EVENTS[0],
        poster_bucket: 'datara-public-media',
        poster_path: 'events/00000000-0000-4027-8000-000000000101/poster/dept-poster.png',
        poster_alt: 'Department Day hero backdrop',
      },
      BASE_EVENTS[2], // Pro Show without poster
    ];

    await visit('/datara/events');

    const heroes = screen.getAllByTestId('datara-event-card-hero');
    const heroContents = screen.getAllByTestId('datara-event-card-hero-content');
    const bodies = screen.getAllByTestId('datara-event-card-body');

    // Card 1: Department Day (with poster)
    const posterImg = screen.getByTestId('datara-event-card-hero-poster');
    expect(posterImg).toHaveAttribute('alt', 'Department Day hero backdrop');
    expect(posterImg).toHaveClass('object-cover', 'blur-[0.75px]', 'absolute', 'inset-0');
    expect(screen.getByTestId('datara-event-card-hero-overlay')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByTestId('datara-event-card-hero-overlay')).toHaveClass('bg-[#3D105E]/40');
    expect(heroes[0]).toHaveClass('min-h-[212px]', 'shrink-0');
    expect(heroes[0]).not.toHaveClass('datara-bg-violet');
    expect(heroContents[0]).toHaveClass('relative', 'z-10', 'text-white');
    expect(heroContents[0]).not.toHaveClass('blur-[0.75px]');
    expect(within(heroContents[0]).getByText('Main Event')).toBeInTheDocument();
    expect(within(heroContents[0]).getByRole('heading', { name: 'Department Day' })).toBeInTheDocument();
    expect(within(heroContents[0]).getByText('Celebrating Our Journey.')).toBeInTheDocument();
    expect(within(bodies[0]).queryByRole('heading', { name: 'Department Day' })).toBeNull();

    // Card 2: Pro Show (without poster -> retains patterned purple hero)
    expect(heroes[1]).toHaveClass('datara-bg-violet', 'min-h-[212px]', 'shrink-0');
    expect(within(heroes[1]).queryByRole('img')).toBeNull();
    cleanup();

    // Home Featured Events shares the exact same poster hero behavior
    await visit('/datara');
    const homeFeatured = within(screen.getByTestId('datara-featured-events-grid'));
    const homePoster = homeFeatured.getByTestId('datara-event-card-hero-poster');
    expect(homePoster).toHaveClass('object-cover', 'blur-[0.75px]');
    expect(homeFeatured.getByTestId('datara-event-card-hero-overlay')).toBeInTheDocument();
  });
});
