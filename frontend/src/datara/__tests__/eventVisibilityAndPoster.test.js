import React from 'react';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

let mockPublicRows = {};
let mockEventsError = null;

function mockCreateQueryChain(table) {
  const chain = {
    select: () => chain,
    eq: () => chain,
    order: () => chain,
    limit: () => chain,
    maybeSingle: async () => {
      if (table === 'datara_public_events' && mockEventsError) {
        return { data: null, error: mockEventsError };
      }
      const rows = mockPublicRows[table] || [];
      return { data: rows[0] || null, error: null };
    },
    then: (resolve, reject) => {
      const result =
        table === 'datara_public_events' && mockEventsError
          ? { data: null, error: mockEventsError }
          : { data: mockPublicRows[table] || [], error: null };
      return Promise.resolve(result).then(resolve, reject);
    },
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
const apiService = require('../services/api/apiService');
const { supabase } = require('../../lib/supabaseClient');

const PUBLIC_DEPARTMENT_DAY = {
  id: '00000000-0000-4027-8000-000000000101',
  slug: 'department-day',
  title: 'Department Day',
  category: 'main_event',
  short_description: 'Official Department Day celebration.',
  description: 'Official Department Day celebration.',
  poster_bucket: 'datara-public-media',
  poster_path: 'events/00000000-0000-4027-8000-000000000101/poster/acd4754e-b061-4e54-9767-7a2a2429522c.png',
  poster_external_url: null,
  poster_alt: null,
  start_at: '2027-01-16T04:30:00+00:00',
  end_at: '2027-01-16T07:30:00+00:00',
  venue: 'Christ College of Engineering',
  registration_url: null,
  status: 'published',
  is_featured: true,
  sort_order: 1,
};

const PUBLIC_PROSHOW = {
  id: '00000000-0000-4027-8000-000000000103',
  slug: 'proshow',
  title: 'Pro Show',
  category: 'pro_show',
  short_description: 'Live musical performance.',
  description: 'Live musical performance.',
  poster_bucket: null,
  poster_path: null,
  poster_external_url: null,
  poster_alt: null,
  start_at: '2027-01-16T08:30:00+00:00',
  end_at: '2027-01-16T10:00:00+00:00',
  venue: 'Christ College of Engineering',
  registration_url: null,
  status: 'published',
  is_featured: true,
  sort_order: 2,
};

const PUBLIC_WIE = {
  id: '00000000-0000-4027-8000-000000000102',
  slug: 'women-in-excellence',
  title: 'Women in Excellence',
  category: 'award_ceremony',
  short_description: 'Honouring inspiring women leaders.',
  description: 'Honouring inspiring women leaders.',
  poster_bucket: null,
  poster_path: null,
  poster_external_url: null,
  poster_alt: null,
  start_at: '2027-01-16T04:30:00+00:00',
  end_at: '2027-01-16T07:30:00+00:00',
  venue: 'Christ College of Engineering',
  registration_url: null,
  status: 'published',
  is_featured: true,
  sort_order: 3,
};

const PUBLIC_PRE_EVENTS = {
  id: '00000000-0000-4027-8000-000000000104',
  slug: 'pre-events',
  title: 'Technical Pre-Events',
  category: 'pre_event',
  short_description: 'Technical competitions and challenges.',
  description: 'Technical competitions and challenges.',
  poster_bucket: null,
  poster_path: null,
  poster_external_url: null,
  poster_alt: null,
  start_at: '2026-12-15T04:00:00+00:00',
  end_at: null,
  venue: 'To Be Announced',
  registration_url: null,
  status: 'published',
  is_featured: true,
  sort_order: 4,
};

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
  mockEventsError = null;
  mockPublicRows = {
    datara_public_events: [PUBLIC_DEPARTMENT_DAY, PUBLIC_WIE, PUBLIC_PROSHOW, PUBLIC_PRE_EVENTS],
    datara_public_schedules: [],
    datara_public_announcements: [],
    datara_public_partners: [],
    datara_public_gallery: [],
    datara_public_site_settings: [],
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

describe('DATARA event poster rendering and visibility gating', () => {
  test('apiService maps promoted public poster URL and poster_alt, and drops private staging references', async () => {
    mockPublicRows.datara_public_events = [
      { ...PUBLIC_DEPARTMENT_DAY, poster_alt: 'Department Day keynote banner' },
      {
        ...PUBLIC_PROSHOW,
        poster_bucket: 'datara-private-staging',
        poster_path: 'events/00000000-0000-4027-8000-000000000103/poster/secret.png',
        poster_alt: 'Unapproved staging poster',
      },
    ];

    const events = await apiService.getEvents();
    const dept = events.find((e) => e.slug === 'department-day');
    const proshow = events.find((e) => e.slug === 'proshow');

    expect(dept.poster_url).toBe(
      'https://local.supabase.test/storage/v1/object/public/datara-public-media/events/00000000-0000-4027-8000-000000000101/poster/acd4754e-b061-4e54-9767-7a2a2429522c.png'
    );
    expect(dept.poster_alt).toBe('Department Day keynote banner');
    expect(proshow.poster_url).toBeNull();
  });

  test('renders promoted Department Day poster on /datara/events and /datara without broken images on posterless events', async () => {
    await visit('/datara/events');

    const img = screen.getByRole('img', { name: 'Department Day poster' });
    expect(img).toHaveAttribute(
      'src',
      'https://local.supabase.test/storage/v1/object/public/datara-public-media/events/00000000-0000-4027-8000-000000000101/poster/acd4754e-b061-4e54-9767-7a2a2429522c.png'
    );
    expect(within(screen.getByRole('main')).getAllByRole('img')).toHaveLength(1);
  });

  test('renders promoted poster on /datara/events/department-day when published', async () => {
    await visit('/datara/events/department-day');

    expect(screen.getByRole('heading', { level: 1, name: 'Department Day' })).toBeInTheDocument();
    const img = screen.getByRole('img', { name: 'Department Day poster' });
    expect(img).toHaveAttribute(
      'src',
      'https://local.supabase.test/storage/v1/object/public/datara-public-media/events/00000000-0000-4027-8000-000000000101/poster/acd4754e-b061-4e54-9767-7a2a2429522c.png'
    );
  });

  test('renders custom poster_alt on detail page and omits img element when poster is null or staging-only', async () => {
    mockPublicRows.datara_public_events = [
      { ...PUBLIC_DEPARTMENT_DAY, poster_alt: 'Department Day main stage poster' },
      {
        ...PUBLIC_PROSHOW,
        poster_bucket: 'datara-private-staging',
        poster_path: 'events/00000000-0000-4027-8000-000000000103/poster/private.png',
      },
    ];

    await visit('/datara/events/department-day');
    expect(screen.getByRole('img', { name: 'Department Day main stage poster' })).toBeInTheDocument();
    cleanup();

    await visit('/datara/events/proshow');
    expect(screen.getByRole('heading', { level: 1, name: 'Pro Show' })).toBeInTheDocument();
    expect(within(screen.getByRole('main')).queryByRole('img')).not.toBeInTheDocument();
  });

  test('hides unpublished Department Day across /datara/events/department-day, /datara/events, /datara, and /datara/registration redirect', async () => {
    mockPublicRows.datara_public_events = [PUBLIC_WIE, PUBLIC_PROSHOW, PUBLIC_PRE_EVENTS];

    await visit('/datara/events/department-day');
    const detailMain = within(screen.getByRole('main'));
    expect(detailMain.getByRole('heading', { level: 1, name: 'Event Not Available' })).toBeInTheDocument();
    expect(detailMain.queryByText(/Department Day/i)).not.toBeInTheDocument();
    expect(detailMain.queryByText(/Programme, Speakers & Guests/i)).not.toBeInTheDocument();
    expect(detailMain.queryByRole('img')).not.toBeInTheDocument();
    cleanup();

    await visit('/datara/events');
    const listMain = within(screen.getByRole('main'));
    expect(listMain.getByText('Pro Show')).toBeInTheDocument();
    expect(listMain.queryByText('Department Day')).not.toBeInTheDocument();
    screen.getAllByRole('link').forEach((link) => {
      expect(link).not.toHaveAttribute('href', '/datara/events/department-day');
    });
    cleanup();

    await visit('/datara');
    expect(screen.getAllByText('Pro Show').length).toBeGreaterThan(0);
    // Static editorial copy (tapes, flight plan) may name the day; the live
    // listings must never surface an unpublished event.
    expect(within(screen.getByTestId('datara-featured-events-grid')).queryByText('Department Day')).not.toBeInTheDocument();
    expect(within(screen.getByLabelText('Festival Roadmap')).queryByText('Department Day')).not.toBeInTheDocument();
    screen.getAllByRole('link').forEach((link) => {
      expect(link).not.toHaveAttribute('href', '/datara/events/department-day');
    });
    cleanup();

    await visit('/datara/registration');
    const regMain = within(screen.getByRole('main'));
    expect(regMain.getByText('Pro Show')).toBeInTheDocument();
    expect(regMain.queryByText('Department Day')).not.toBeInTheDocument();
    screen.getAllByRole('link').forEach((link) => {
      expect(link).not.toHaveAttribute('href', '/datara/events/department-day');
    });
  });

  test.each([
    ['/datara/events/proshow', /Pro Show/i],
    ['/datara/events/women-in-excellence', /Women in Excellence/i],
    ['/datara/events/pre-events', /Technical Pre-events/i],
  ])('shows Event Not Available for %s when excluded from datara_public_events', async (path, hiddenTitlePattern) => {
    mockPublicRows.datara_public_events = [PUBLIC_DEPARTMENT_DAY];

    await visit(path);
    const main = within(screen.getByRole('main'));
    expect(main.getByRole('heading', { level: 1, name: 'Event Not Available' })).toBeInTheDocument();
    expect(main.queryByText(hiddenTitlePattern)).not.toBeInTheDocument();
  });

  test('renders error state instead of static event details when public event fetch fails', async () => {
    mockEventsError = new Error('Database unreachable');

    await visit('/datara/events/department-day');

    const main = within(screen.getByRole('main'));
    expect(main.getByRole('alert')).toBeInTheDocument();
    expect(main.getByRole('heading', { name: 'Unable to load event' })).toBeInTheDocument();
    expect(main.getByRole('button', { name: 'Try Again' })).toBeInTheDocument();
    expect(main.queryByText('Department Day')).not.toBeInTheDocument();
  });

  test('shows Events To Be Announced when no published events remain', async () => {
    mockPublicRows.datara_public_events = [];

    await visit('/datara/events');

    expect(screen.getByText('Events To Be Announced')).toBeInTheDocument();
  });

  test('DISHA hero prioritizes Landscape Banner over Poster on desktop and mobile when Portrait is absent, while listing cards still use Poster', async () => {
    const dishaWithPosterAndLandscape = {
      ...PUBLIC_WIE,
      poster_bucket: 'datara-public-media',
      poster_path: 'events/00000000-0000-4027-8000-000000000102/poster/disha-poster.jpg',
      poster_alt: 'DISHA listing poster',
      landscape_banner_bucket: 'datara-public-media',
      landscape_banner_path: 'events/00000000-0000-4027-8000-000000000102/landscape_banner/disha-16x9.jpg',
      landscape_banner_alt: 'DISHA landscape hero banner',
      portrait_banner_bucket: null,
      portrait_banner_path: null,
    };
    mockPublicRows.datara_public_events = [dishaWithPosterAndLandscape];

    await visit('/datara/events/women-in-excellence');

    const desktopSource = screen.getByTestId('event-hero-source');
    expect(desktopSource).toHaveAttribute('media', '(min-width: 640px)');
    expect(desktopSource).toHaveAttribute(
      'srcset',
      'https://local.supabase.test/storage/v1/object/public/datara-public-media/events/00000000-0000-4027-8000-000000000102/landscape_banner/disha-16x9.jpg'
    );

    const heroImg = screen.getByRole('img', { name: 'DISHA landscape hero banner' });
    expect(heroImg).toHaveAttribute(
      'src',
      'https://local.supabase.test/storage/v1/object/public/datara-public-media/events/00000000-0000-4027-8000-000000000102/landscape_banner/disha-16x9.jpg'
    );
    expect(heroImg).toHaveClass('w-full', 'h-auto', 'object-contain');
    expect(screen.queryByRole('img', { name: 'DISHA listing poster' })).not.toBeInTheDocument();
    cleanup();

    await visit('/datara/events');
    expect(screen.getByRole('img', { name: 'DISHA listing poster' })).toHaveAttribute(
      'src',
      'https://local.supabase.test/storage/v1/object/public/datara-public-media/events/00000000-0000-4027-8000-000000000102/poster/disha-poster.jpg'
    );
  });

  test('DISHA hero uses Landscape on desktop and Portrait on mobile when Poster, Landscape, and Portrait all exist', async () => {
    mockPublicRows.datara_public_events = [
      {
        ...PUBLIC_WIE,
        poster_bucket: 'datara-public-media',
        poster_path: 'events/00000000-0000-4027-8000-000000000102/poster/disha-poster.jpg',
        landscape_banner_bucket: 'datara-public-media',
        landscape_banner_path: 'events/00000000-0000-4027-8000-000000000102/landscape_banner/disha-16x9.jpg',
        landscape_banner_alt: 'DISHA desktop landscape',
        portrait_banner_bucket: 'datara-public-media',
        portrait_banner_path: 'events/00000000-0000-4027-8000-000000000102/portrait_banner/disha-9x16.jpg',
        portrait_banner_alt: 'DISHA mobile portrait',
      },
    ];

    await visit('/datara/events/women-in-excellence');

    const desktopSource = screen.getByTestId('event-hero-source');
    expect(desktopSource).toHaveAttribute(
      'srcset',
      'https://local.supabase.test/storage/v1/object/public/datara-public-media/events/00000000-0000-4027-8000-000000000102/landscape_banner/disha-16x9.jpg'
    );

    const mobileHeroImg = screen.getByRole('img', { name: 'DISHA desktop landscape' });
    expect(mobileHeroImg).toHaveAttribute(
      'src',
      'https://local.supabase.test/storage/v1/object/public/datara-public-media/events/00000000-0000-4027-8000-000000000102/portrait_banner/disha-9x16.jpg'
    );
    expect(mobileHeroImg).toHaveClass('w-full', 'h-auto', 'object-contain');
  });
});
