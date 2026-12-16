import React from 'react';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

let mockPublicRows = {};
let mockUpdateSpy = jest.fn();
let mockFunctionsInvokeSpy = jest.fn();

function applyMockFilters(table, rows, eqFilters) {
  const viewFiltered = table.startsWith('datara_public_')
    ? rows.filter((row) => !row.status || row.status === 'published')
    : rows;
  return viewFiltered.filter((row) =>
    Object.entries(eqFilters).every(([col, val]) => row[col] === val)
  );
}

function mockCreateQueryChain(table) {
  const eqFilters = {};
  let updatePayload = null;
  const resolveSingle = async () => {
    if (updatePayload !== null) {
      mockUpdateSpy(table, updatePayload, eqFilters);
      const existing =
        applyMockFilters(table, mockPublicRows[table] || [], eqFilters)[0] || {
          id: eqFilters.id || '00000000-0000-4027-8000-000000000103',
        };
      return { data: { ...existing, ...updatePayload }, error: null };
    }
    const rows = applyMockFilters(table, mockPublicRows[table] || [], eqFilters);
    return { data: rows[0] || null, error: null };
  };
  const chain = {
    select: () => chain,
    eq: (col, val) => {
      eqFilters[col] = val;
      return chain;
    },
    order: () => chain,
    limit: () => chain,
    update: (payload) => {
      updatePayload = payload;
      return chain;
    },
    single: resolveSingle,
    maybeSingle: resolveSingle,
    then: (resolve, reject) => {
      const rows = applyMockFilters(table, mockPublicRows[table] || [], eqFilters);
      return Promise.resolve({ data: rows, error: null }).then(resolve, reject);
    },
  };
  return chain;
}

jest.mock('../../lib/supabaseClient', () => ({
  supabase: {
    supabaseUrl: 'https://local.supabase.test',
    from: (table) => mockCreateQueryChain(table),
    auth: {
      getSession: async () => ({
        data: { session: { access_token: 'test-jwt-token' } },
        error: null,
      }),
      getUser: async () => ({
        data: { user: { id: '11111111-1111-4111-8111-111111111111' } },
        error: null,
      }),
    },
    functions: {
      invoke: (...args) => mockFunctionsInvokeSpy(...args),
    },
    storage: {
      from: (bucket) => ({
        getPublicUrl: (path) => ({
          data: {
            publicUrl: `https://local.supabase.test/storage/v1/object/public/${bucket}/${path}`,
          },
        }),
      }),
    },
  },
}));

const DataraRoutes = require('../routes/DataraRoutes').default;
const apiService = require('../services/api/apiService');
const { selectArtists } = require('../selectors/artists');
const { updateAdminEvent } = require('../../services/dataraAdminApi');
const {
  uploadDataraMedia,
  promoteStagingMedia,
} = require('../../services/dataraMediaApi');

const PROSHOW_EVENT_ID = '00000000-0000-4027-8000-000000000103';
const OTHER_EVENT_ID = '00000000-0000-4027-8000-000000000101';

const PUBLIC_PROSHOW_EVENT = {
  id: PROSHOW_EVENT_ID,
  slug: 'proshow',
  title: 'DATARA Night Pro Show',
  subtitle: null,
  category: 'pro_show',
  short_description: 'An electrifying evening of live music under the stars.',
  description: 'Full concert showcase featuring headliner and supporting acts.',
  additional_details: 'Gates open at 1:30 PM IST.\nCollege ID mandatory at entry.',
  poster_bucket: null,
  poster_path: null,
  poster_external_url: null,
  poster_alt: null,
  landscape_banner_bucket: 'datara-public-media',
  landscape_banner_path: `events/${PROSHOW_EVENT_ID}/landscape_banner/hero-16x9.jpg`,
  landscape_banner_external_url: null,
  landscape_banner_alt: 'Pro Show stage landscape banner',
  portrait_banner_bucket: 'datara-public-media',
  portrait_banner_path: `events/${PROSHOW_EVENT_ID}/portrait_banner/hero-9x16.jpg`,
  portrait_banner_external_url: null,
  portrait_banner_alt: 'Pro Show stage portrait banner',
  start_at: '2027-01-16T08:30:00+00:00',
  end_at: '2027-01-16T10:00:00+00:00',
  date_label: '16 January 2027',
  timezone: 'Asia/Kolkata',
  venue: 'Christ College Amphitheater',
  eligibility: 'Open to all students',
  registration_url: 'https://tickets.datara.example/proshow',
  is_featured: true,
  display_order: 3,
  status: 'published',
  published_at: '2026-12-10T10:00:00+00:00',
};

const HEADLINER_ARTIST = {
  id: '22222222-2222-4222-8222-222222222201',
  event_id: PROSHOW_EVENT_ID,
  name: 'Rohan Menon',
  stage_name: 'DJ Pulse',
  genre_or_role: 'Electronic / Headliner',
  bio: 'Progressive house and festival producer closing the DATARA main stage.',
  photo_bucket: 'datara-public-media',
  photo_path: 'artists/22222222-2222-4222-8222-222222222201/photo/dj-pulse.jpg',
  photo_alt: 'DJ Pulse performing live',
  banner_bucket: 'datara-public-media',
  banner_path: 'artists/22222222-2222-4222-8222-222222222201/banner/stage-banner.jpg',
  performance_start_at: '2027-01-16T09:00:00+00:00',
  performance_end_at: '2027-01-16T10:00:00+00:00',
  venue: 'Main Arena Stage',
  access_notes: 'SECRET_BACKSTAGE_CODE_9981',
  social_links: {
    instagram: 'https://instagram.com/djpulse',
    spotify: 'https://open.spotify.com/artist/djpulse',
    website: `${'javascript'}:alert(1)`,
  },
  is_headliner: true,
  display_order: 2,
  status: 'published',
};

const SUPPORT_ARTIST = {
  id: '22222222-2222-4222-8222-222222222202',
  event_id: PROSHOW_EVENT_ID,
  name: 'Neha Nair',
  stage_name: null,
  genre_or_role: 'Indie Vocalist',
  bio: 'Opening acoustic and indie-pop set.',
  photo_bucket: 'datara-public-media',
  photo_path: 'artists/22222222-2222-4222-8222-222222222202/photo/neha.jpg',
  photo_alt: null,
  performance_start_at: '2027-01-16T08:30:00+00:00',
  performance_end_at: '2027-01-16T09:00:00+00:00',
  venue: 'Acoustic Deck',
  social_links: {
    youtube: 'https://youtube.com/@nehanair',
  },
  is_headliner: false,
  display_order: 1,
  status: 'published',
};

const UNLINKED_ARTIST = {
  id: '8792b680-6b22-4bf4-aef3-3d1b9164bc68',
  event_id: null,
  name: 'Abel',
  stage_name: 'amphitheater',
  genre_or_role: 'Standalone Performer',
  bio: 'Must never leak into Pro Show lineup.',
  photo_bucket: null,
  photo_path: null,
  is_headliner: true,
  display_order: 0,
  status: 'published',
};

const FOREIGN_EVENT_ARTIST = {
  id: '22222222-2222-4222-8222-222222222203',
  event_id: OTHER_EVENT_ID,
  name: 'Department Keynote Performer',
  stage_name: 'Keynote Act',
  genre_or_role: 'Guest',
  bio: 'Linked to Department Day, not Pro Show.',
  is_headliner: false,
  display_order: 1,
  status: 'published',
};

function renderProShowRoute() {
  return render(
    <MemoryRouter initialEntries={['/datara/events/proshow']}>
      <Routes>
        <Route path="/datara/*" element={<DataraRoutes />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  mockPublicRows = {
    datara_public_events: [PUBLIC_PROSHOW_EVENT],
    datara_public_artists: [],
    datara_admins: [{ role: 'admin', is_active: true }],
  };
  mockUpdateSpy = jest.fn();
  mockFunctionsInvokeSpy = jest.fn(async () => ({
    data: { ok: true, bucket: 'datara-public-media', path: 'ok.jpg' },
    error: null,
  }));
});

afterEach(() => {
  cleanup();
});

describe('Pro Show Admin CRUD, Media Slots, and Public Page Integration', () => {
  test('saves additional_details and landscape/portrait banner fields and blocks staging banners when published', async () => {
    const blocked = await updateAdminEvent(PROSHOW_EVENT_ID, {
      status: 'published',
      landscape_banner_bucket: 'datara-private-staging',
      landscape_banner_path: 'events/proshow/landscape_banner/staging.jpg',
    });
    expect(blocked.data).toBeNull();
    expect(blocked.error).toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(mockUpdateSpy).not.toHaveBeenCalled();

    const saved = await updateAdminEvent(PROSHOW_EVENT_ID, {
      title: 'DATARA Night Pro Show',
      additional_details: 'Gates open at 1:30 PM IST.',
      landscape_banner_bucket: 'datara-public-media',
      landscape_banner_path: `events/${PROSHOW_EVENT_ID}/landscape_banner/hero-16x9.jpg`,
      landscape_banner_alt: 'Pro Show stage landscape banner',
      portrait_banner_bucket: 'datara-public-media',
      portrait_banner_path: `events/${PROSHOW_EVENT_ID}/portrait_banner/hero-9x16.jpg`,
      portrait_banner_alt: 'Pro Show stage portrait banner',
      status: 'published',
    });

    expect(saved.error).toBeNull();
    expect(mockUpdateSpy).toHaveBeenCalledWith(
      'datara_events',
      expect.objectContaining({
        additional_details: 'Gates open at 1:30 PM IST.',
        landscape_banner_bucket: 'datara-public-media',
        landscape_banner_alt: 'Pro Show stage landscape banner',
        portrait_banner_bucket: 'datara-public-media',
        portrait_banner_alt: 'Pro Show stage portrait banner',
      }),
      { id: PROSHOW_EVENT_ID }
    );
  });

  test('supports landscape_banner and portrait_banner media slots via dataraMediaApi', async () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const fakeFile = new Blob([pngBytes], { type: 'image/png' });
    fakeFile.name = 'banner.png';
    fakeFile.arrayBuffer = async () => pngBytes.buffer;

    const uploadLandscape = await uploadDataraMedia({
      entityType: 'event',
      entityId: PROSHOW_EVENT_ID,
      slot: 'landscape_banner',
      file: fakeFile,
    });
    expect(uploadLandscape.error).toBeNull();
    expect(mockFunctionsInvokeSpy.mock.calls[0][1].body.get('slot')).toBe('landscape_banner');

    const promotePortrait = await promoteStagingMedia({
      entityType: 'event',
      entityId: PROSHOW_EVENT_ID,
      slot: 'portrait_banner',
    });
    expect(promotePortrait.error).toBeNull();

    expect(mockFunctionsInvokeSpy).toHaveBeenCalledTimes(2);
    expect(mockFunctionsInvokeSpy).toHaveBeenNthCalledWith(
      2,
      'manage-datara-media',
      expect.objectContaining({
        body: {
          action: 'promote',
          entityType: 'event',
          entityId: PROSHOW_EVENT_ID,
          slot: 'portrait_banner',
        },
      })
    );
  });

  test('renders Pro Show banners, full description, additional details, headliner first, and strips access_notes and unsafe links', async () => {
    mockPublicRows.datara_public_artists = [
      SUPPORT_ARTIST,
      HEADLINER_ARTIST,
      UNLINKED_ARTIST,
      FOREIGN_EVENT_ARTIST,
    ];

    renderProShowRoute();

    const heading = await screen.findByRole('heading', {
      level: 1,
      name: 'DATARA Night Pro Show',
    });
    expect(heading).toBeInTheDocument();

    expect(screen.getByText('An electrifying evening of live music under the stars.')).toBeInTheDocument();
    expect(screen.getByText('Full concert showcase featuring headliner and supporting acts.')).toBeInTheDocument();
    expect(screen.getByText(/Gates open at 1:30 PM IST\./i)).toBeInTheDocument();
    expect(screen.getByText(/College ID mandatory at entry\./i)).toBeInTheDocument();

    const desktopSource = screen.getByTestId('event-hero-source');
    expect(desktopSource).toHaveAttribute('media', '(min-width: 640px)');
    expect(desktopSource).toHaveAttribute(
      'srcset',
      `https://local.supabase.test/storage/v1/object/public/datara-public-media/events/${PROSHOW_EVENT_ID}/landscape_banner/hero-16x9.jpg`
    );

    const mobileHeroImg = screen.getByAltText('Pro Show stage landscape banner');
    expect(mobileHeroImg).toHaveAttribute(
      'src',
      `https://local.supabase.test/storage/v1/object/public/datara-public-media/events/${PROSHOW_EVENT_ID}/portrait_banner/hero-9x16.jpg`
    );

    const lineupSection = screen.getByRole('region', { name: 'Artist Lineup' });
    await waitFor(() => {
      expect(within(lineupSection).getByText('DJ Pulse')).toBeInTheDocument();
    });

    const cards = within(lineupSection).getAllByRole('article');
    expect(cards).toHaveLength(2);
    expect(within(cards[0]).getByText('DJ Pulse')).toBeInTheDocument();
    expect(within(cards[0]).getByText('Headliner')).toBeInTheDocument();
    expect(within(cards[0]).getByText('2:30 PM – 3:30 PM (IST)')).toBeInTheDocument();

    // Headliner displays BOTH 16:9 object-cover stage banner and separate 3:4 object-contain photo.
    const headlinerBanner = within(cards[0]).getByTestId('artist-stage-banner');
    expect(headlinerBanner).toHaveClass('aspect-video');
    const headlinerBannerImg = within(headlinerBanner).getByRole('img', {
      name: 'DJ Pulse stage banner',
    });
    expect(headlinerBannerImg).toHaveAttribute(
      'src',
      'https://local.supabase.test/storage/v1/object/public/datara-public-media/artists/22222222-2222-4222-8222-222222222201/banner/stage-banner.jpg'
    );
    expect(headlinerBannerImg).toHaveClass('object-cover');

    const headlinerPhotoFrame = within(cards[0]).getByTestId('artist-photo-frame');
    expect(headlinerPhotoFrame).toHaveClass('aspect-[3/4]');
    const headlinerPhotoImg = within(headlinerPhotoFrame).getByRole('img', {
      name: 'DJ Pulse performing live',
    });
    expect(headlinerPhotoImg).toHaveAttribute(
      'src',
      'https://local.supabase.test/storage/v1/object/public/datara-public-media/artists/22222222-2222-4222-8222-222222222201/photo/dj-pulse.jpg'
    );
    expect(headlinerPhotoImg).toHaveClass('object-contain');

    expect(within(cards[0]).getByRole('link', { name: /Instagram/i })).toHaveAttribute(
      'href',
      'https://instagram.com/djpulse'
    );
    expect(within(cards[0]).queryByRole('link', { name: /Website/i })).toBeNull();

    // Photo-only artist omits the stage banner cleanly while retaining 3:4 object-contain portrait.
    expect(within(cards[1]).getByText('Neha Nair')).toBeInTheDocument();
    expect(within(cards[1]).queryByTestId('artist-stage-banner')).toBeNull();
    const supportPhotoFrame = within(cards[1]).getByTestId('artist-photo-frame');
    expect(supportPhotoFrame).toHaveClass('aspect-[3/4]');
    expect(within(supportPhotoFrame).getByRole('img', { name: 'Neha Nair photo' })).toHaveClass(
      'object-contain'
    );
    expect(within(cards[1]).getByRole('link', { name: /YouTube/i })).toHaveAttribute(
      'href',
      'https://youtube.com/@nehanair'
    );

    // Unlinked artist ('Abel' with event_id = null), foreign-event artist, and access_notes must never render.
    expect(screen.queryByText('Abel')).toBeNull();
    expect(screen.queryByText('Keynote Act')).toBeNull();
    expect(document.body.textContent).not.toContain('SECRET_BACKSTAGE_CODE_9981');
  });

  test('hides staging media paths and unlinked/non-published artists, showing empty lineup state', async () => {
    mockPublicRows.datara_public_events = [
      {
        ...PUBLIC_PROSHOW_EVENT,
        landscape_banner_bucket: 'datara-private-staging',
        landscape_banner_path: 'events/proshow/landscape_banner/private.jpg',
        portrait_banner_bucket: 'datara-private-staging',
        portrait_banner_path: 'events/proshow/portrait_banner/private.jpg',
      },
    ];
    mockPublicRows.datara_public_artists = [
      UNLINKED_ARTIST,
      FOREIGN_EVENT_ARTIST,
      { ...HEADLINER_ARTIST, status: 'draft' },
      { ...SUPPORT_ARTIST, status: 'unpublished' },
      { ...SUPPORT_ARTIST, id: '22222222-2222-4222-8222-222222222209', status: 'archived' },
    ];

    expect(
      selectArtists(mockPublicRows.datara_public_artists, { eventId: PROSHOW_EVENT_ID })
    ).toEqual([]);

    renderProShowRoute();

    expect(
      await screen.findByText('Artist Lineup & Access Details: To Be Announced')
    ).toBeInTheDocument();

    expect(screen.queryByAltText('Pro Show stage landscape banner')).toBeNull();
    expect(screen.queryByAltText('Pro Show stage portrait banner')).toBeNull();
    expect(screen.queryByText('DJ Pulse')).toBeNull();
    expect(screen.queryByText('Neha Nair')).toBeNull();
    expect(screen.queryByText('Abel')).toBeNull();
  });

  test('renders unavailable state when Pro Show event itself is not published', async () => {
    mockPublicRows.datara_public_events = [];
    mockPublicRows.datara_public_artists = [HEADLINER_ARTIST];

    renderProShowRoute();

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Event Not Available' })
    ).toBeInTheDocument();
    expect(screen.queryByText('DATARA Night Pro Show')).toBeNull();
    expect(screen.queryByText('DJ Pulse')).toBeNull();

    const mapped = await apiService.getArtists({ eventId: '' });
    expect(mapped).toEqual([]);
  });

  test('renders fallback when artist has neither photo nor stage banner and drops staging banner URLs', async () => {
    mockPublicRows.datara_public_artists = [
      {
        ...SUPPORT_ARTIST,
        id: '22222222-2222-4222-8222-222222222208',
        name: 'No Media Act',
        photo_bucket: 'datara-private-staging',
        photo_path: 'artists/no-media/photo/staging.jpg',
        banner_bucket: 'datara-private-staging',
        banner_path: 'artists/no-media/banner/staging-banner.jpg',
      },
    ];

    renderProShowRoute();

    const lineupSection = await screen.findByRole('region', { name: 'Artist Lineup' });
    await waitFor(() => {
      expect(within(lineupSection).getByText('No Media Act')).toBeInTheDocument();
    });

    const card = within(lineupSection).getByRole('article');
    expect(within(card).queryByTestId('artist-stage-banner')).toBeNull();
    expect(within(card).queryByTestId('artist-photo-frame')).toBeNull();
    expect(within(card).getByTestId('artist-fallback-frame')).toHaveClass('aspect-[3/4]');
    expect(within(card).queryByRole('img')).toBeNull();
  });
});
