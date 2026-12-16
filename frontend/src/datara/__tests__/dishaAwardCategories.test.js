/* eslint-disable no-script-url -- tests unsafe URL rejection explicitly */
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { selectAwards } from '../selectors/awards';

let mockPublicRows = {};
let mockAwardsError = null;
let mockPendingAwards = false;

function mockCreateQueryChain(table) {
  const chain = {
    select: () => chain,
    eq: () => chain,
    order: () => chain,
    limit: () => chain,
    maybeSingle: async () => {
      const rows = mockPublicRows[table] || [];
      return { data: rows[0] || null, error: null };
    },
    then: (resolve, reject) => {
      if (
        mockPendingAwards &&
        (table === 'datara_public_award_categories' || table === 'datara_public_awardees')
      ) {
        return new Promise(() => {}).then(resolve, reject);
      }
      if (
        mockAwardsError &&
        (table === 'datara_public_award_categories' || table === 'datara_public_awardees')
      ) {
        return Promise.resolve({ data: null, error: mockAwardsError }).then(resolve, reject);
      }
      const rows = mockPublicRows[table] || [];
      return Promise.resolve({ data: rows, error: null }).then(resolve, reject);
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

const PUBLISHED_DISHA_EVENT = {
  id: '00000000-0000-4027-8000-000000000102',
  slug: 'women-in-excellence',
  title: "DISHA '27 — Women in Excellence",
  category: 'award_ceremony',
  short_description: 'Award ceremony honouring inspiring women.',
  description: 'Award ceremony honouring inspiring women.',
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
  display_order: 2,
};

async function visitDisha({ waitForAwards = true } = {}) {
  render(
    <MemoryRouter initialEntries={['/datara/events/women-in-excellence']}>
      <Routes>
        <Route path="/datara/*" element={<DataraRoutes />} />
      </Routes>
    </MemoryRouter>
  );

  await waitFor(() => {
    expect(screen.queryByText('Loading event details...')).not.toBeInTheDocument();
  });

  if (waitForAwards) {
    await waitFor(() => {
      expect(screen.queryByText('Loading award categories...')).not.toBeInTheDocument();
    });
  }
}

beforeEach(() => {
  mockAwardsError = null;
  mockPendingAwards = false;
  mockPublicRows = {
    datara_public_events: [PUBLISHED_DISHA_EVENT],
    datara_public_award_categories: [],
    datara_public_awardees: [],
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

afterEach(() => {
  cleanup();
});

describe('selectAwards selector filtering and ordering', () => {
  test('allows only published status (drops draft, unpublished, archived, scheduled) and orders by display_order then name', () => {
    const selected = selectAwards([
      { id: 'c-draft', name: 'Draft Category', status: 'draft', display_order: 1 },
      { id: 'c-unpub', name: 'Unpublished Category', status: 'unpublished', display_order: 2 },
      { id: 'c-arch', name: 'Archived Category', status: 'archived', display_order: 3 },
      { id: 'c-sched', name: 'Scheduled Category', status: 'scheduled', display_order: 4 },
      { id: 'c-null-order', name: 'Zeta Null Order', status: 'published', display_order: null },
      { id: 'c-order-2', name: 'Beta Award', status: 'published', display_order: 2 },
      { id: 'c-order-1', name: 'Alpha Award', status: 'published', display_order: 1 },
    ]);

    expect(selected.map((c) => c.id)).toEqual(['c-order-1', 'c-order-2', 'c-null-order']);
  });

  test('drops unsafe non-http(s) badge URLs while computing meaningful badgeAlt fallback', () => {
    const selected = selectAwards([
      {
        id: 'c1',
        name: 'Media Excellence',
        status: 'published',
        display_order: 1,
        badge_url: 'javascript:alert(1)',
      },
      {
        id: 'c2',
        name: 'Social Impact',
        status: 'published',
        display_order: 2,
        badge_url: 'https://local.supabase.test/storage/v1/object/public/datara-public-media/badge.png',
      },
    ]);

    expect(selected[0].badgeUrl).toBeNull();
    expect(selected[0].badgeAlt).toBe('Media Excellence badge');
    expect(selected[1].badgeUrl).toBe(
      'https://local.supabase.test/storage/v1/object/public/datara-public-media/badge.png'
    );
  });

  test('filters awardees to published status matching category_id, sorts by display_order, and sanitizes photoUrl', () => {
    const selected = selectAwards([
      {
        id: 'cat-1',
        name: 'Public Leadership',
        status: 'published',
        display_order: 1,
        awardees: [
          {
            id: 'aw-draft',
            category_id: 'cat-1',
            name: 'Draft Recipient',
            status: 'draft',
            display_order: 1,
          },
          {
            id: 'aw-unpub',
            category_id: 'cat-1',
            name: 'Unpublished Recipient',
            status: 'unpublished',
            display_order: 2,
          },
          {
            id: 'aw-arch',
            category_id: 'cat-1',
            name: 'Archived Recipient',
            status: 'archived',
            display_order: 3,
          },
          {
            id: 'aw-wrong-cat',
            category_id: 'cat-other',
            name: 'Other Category Recipient',
            status: 'published',
            display_order: 1,
          },
          {
            id: 'aw-second',
            category_id: 'cat-1',
            name: 'Zara Second',
            designation_or_role: 'Director',
            organization: 'Org B',
            photo_url: 'javascript:alert(1)',
            status: 'published',
            display_order: 2,
          },
          {
            id: 'aw-first',
            category_id: 'cat-1',
            name: 'Anita First',
            designation_or_role: 'Chairperson',
            organization: 'Org A',
            photo_url: 'https://local.supabase.test/storage/v1/object/public/datara-public-media/anita.png',
            photo_alt: 'Anita portrait',
            status: 'published',
            display_order: 1,
          },
        ],
      },
    ]);

    expect(selected[0].awardees.map((a) => a.id)).toEqual(['aw-first', 'aw-second']);
    expect(selected[0].awardees[0]).toMatchObject({
      name: 'Anita First',
      designation: 'Chairperson',
      organisation: 'Org A',
      photoUrl: 'https://local.supabase.test/storage/v1/object/public/datara-public-media/anita.png',
      photoAlt: 'Anita portrait',
    });
    expect(selected[0].awardees[1].photoUrl).toBeNull();
    expect(selected[0].awardees[1].photoAlt).toBe('Zara Second portrait');
  });
});

describe('DISHA 27 public award categories and awardees integration', () => {
  test('renders published awardees under matching published categories, keeps empty category visible, and suppresses staging media & orphan awardees', async () => {
    mockPublicRows.datara_public_award_categories = [
      {
        id: 'cat-2',
        name: 'Second Test Category',
        slug: 'second-test-category',
        description: 'Description for second category.',
        badge_bucket: 'datara-private-staging',
        badge_path: 'award-categories/cat-2/badge/staging.png',
        display_order: 2,
      },
      {
        id: 'cat-1',
        name: 'First Test Category',
        slug: 'first-test-category',
        description: 'Description for first category.',
        badge_bucket: 'datara-public-media',
        badge_path: 'award-categories/cat-1/badge/public.png',
        display_order: 1,
      },
    ];
    mockPublicRows.datara_public_awardees = [
      {
        id: 'aw-2',
        category_id: 'cat-1',
        name: 'Second Recipient',
        designation_or_role: 'Founder',
        organization: 'Impact Labs',
        bio: 'Community innovation leader.',
        achievement_summary: 'Scaled rural tech literacy.',
        photo_bucket: 'datara-private-staging',
        photo_path: 'awardees/aw-2/photo/staging.png',
        photo_alt: null,
        edition_year: 2027,
        display_order: 2,
      },
      {
        id: 'aw-1',
        category_id: 'cat-1',
        name: 'First Recipient',
        designation_or_role: 'Chief Scientist',
        organization: 'National Lab',
        bio: 'Led climate analytics.',
        achievement_summary: '20 years of public policy research.',
        photo_bucket: 'datara-public-media',
        photo_path: 'awardees/aw-1/photo/public.png',
        photo_alt: 'First Recipient headshot',
        edition_year: 2027,
        display_order: 1,
      },
      {
        id: 'aw-orphan',
        category_id: 'cat-unpublished',
        name: 'Unpublished Category Recipient',
        designation_or_role: 'Hidden',
        organization: 'Hidden Org',
        bio: null,
        achievement_summary: null,
        photo_bucket: null,
        photo_path: null,
        photo_alt: null,
        edition_year: 2027,
        display_order: 1,
      },
    ];

    await visitDisha();

    expect(supabase.from).toHaveBeenCalledWith('datara_public_award_categories');
    expect(supabase.from).toHaveBeenCalledWith('datara_public_awardees');
    expect(supabase.from).not.toHaveBeenCalledWith('datara_award_categories');
    expect(supabase.from).not.toHaveBeenCalledWith('datara_awardees');

    const main = within(screen.getByRole('main'));
    expect(main.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(main.getByRole('heading', { level: 1 })).toHaveTextContent(/DISHA.*Women in Excellence/i);

    const sections = main.getAllByRole('region');
    expect(sections).toHaveLength(5);

    const categoryCards = main.getAllByRole('article');
    expect(categoryCards).toHaveLength(2);

    const firstCard = within(categoryCards[0]);
    expect(firstCard.getByRole('heading', { level: 3, name: 'First Test Category' })).toBeInTheDocument();
    expect(firstCard.getByRole('img', { name: 'First Test Category badge' })).toHaveAttribute(
      'src',
      'https://local.supabase.test/storage/v1/object/public/datara-public-media/award-categories/cat-1/badge/public.png'
    );
    const firstAwardees = firstCard
      .getAllByRole('heading', { level: 4 })
      .map((el) => el.textContent.trim());
    expect(firstAwardees).toEqual(['First Recipient', 'Second Recipient']);
    expect(firstCard.getByText('Chief Scientist · National Lab')).toBeInTheDocument();
    expect(firstCard.getByText('20 years of public policy research.')).toBeInTheDocument();
    expect(firstCard.getByText('Led climate analytics.')).toBeInTheDocument();
    expect(firstCard.getByRole('img', { name: 'First Recipient headshot' })).toHaveAttribute(
      'src',
      'https://local.supabase.test/storage/v1/object/public/datara-public-media/awardees/aw-1/photo/public.png'
    );
    expect(firstCard.getByText('Founder · Impact Labs')).toBeInTheDocument();
    expect(firstCard.queryByRole('img', { name: /Second Recipient/i })).not.toBeInTheDocument();

    const secondCard = within(categoryCards[1]);
    expect(secondCard.getByRole('heading', { level: 3, name: 'Second Test Category' })).toBeInTheDocument();
    expect(secondCard.getByText('Awardees will be announced soon.')).toBeInTheDocument();
    expect(secondCard.queryByRole('img')).not.toBeInTheDocument();

    expect(main.queryByText('Unpublished Category Recipient')).not.toBeInTheDocument();
    expect(main.queryByText(/Chief Guest/i)).not.toBeInTheDocument();
    expect(main.queryByText(/Category 1: To Be Announced/i)).not.toBeInTheDocument();
  });

  test('displays honest empty state when no published award categories exist', async () => {
    mockPublicRows.datara_public_award_categories = [];

    await visitDisha();

    const main = within(screen.getByRole('main'));
    expect(main.getByText('Award categories will be announced soon.')).toBeInTheDocument();
    expect(main.queryByText(/Category 1: To Be Announced/i)).not.toBeInTheDocument();
    expect(main.queryByRole('img')).not.toBeInTheDocument();
  });

  test('displays loading state while award categories query is pending', async () => {
    mockPendingAwards = true;

    await visitDisha({ waitForAwards: false });

    const main = within(screen.getByRole('main'));
    expect(main.getByText('Loading award categories...')).toBeInTheDocument();
    expect(main.queryByText(/Category 1: To Be Announced/i)).not.toBeInTheDocument();
  });

  test('displays error state with working Try Again button on API failure', async () => {
    mockAwardsError = new Error('Awards view query failed');

    await visitDisha();

    const main = within(screen.getByRole('main'));
    expect(main.getByRole('alert')).toBeInTheDocument();
    expect(main.getByRole('heading', { name: 'Unable to load award categories' })).toBeInTheDocument();

    mockAwardsError = null;
    mockPublicRows.datara_public_award_categories = [
      {
        id: 'cat-recovered',
        name: 'Recovered Category',
        slug: 'recovered-category',
        description: 'Loaded after retry.',
        badge_bucket: null,
        badge_path: null,
        display_order: 1,
      },
    ];

    fireEvent.click(main.getByRole('button', { name: 'Try Again' }));
    await waitFor(() => {
      expect(main.getByRole('heading', { level: 3, name: 'Recovered Category' })).toBeInTheDocument();
    });
  });

  test('apiService.getAwards throws when awards view returns configuration/query error', async () => {
    mockAwardsError = new Error('Supabase client is not configured.');
    await expect(apiService.getAwards()).rejects.toThrow(/Failed to load DATARA award categories/i);
  });

  test('existing PublishedEventGate continues to block DISHA page when women-in-excellence event is unpublished', async () => {
    mockPublicRows.datara_public_events = [];

    await visitDisha({ waitForAwards: false });

    const main = within(screen.getByRole('main'));
    expect(main.getByRole('heading', { level: 1, name: 'Event Not Available' })).toBeInTheDocument();
    expect(main.queryByText(/DISHA/i)).not.toBeInTheDocument();
    expect(main.queryByText(/Award Categories/i)).not.toBeInTheDocument();
  });

  test.each([1, 2, 3, 4])(
    'centers %i category card(s) with responsive flex layout and displays 3:4 object-contain portrait',
    async (count) => {
      mockPublicRows.datara_public_award_categories = Array.from({ length: count }, (_, i) => ({
        id: `cat-layout-${i + 1}`,
        name: `Category ${i + 1}`,
        slug: `category-${i + 1}`,
        description: `Description ${i + 1}`,
        badge_bucket: null,
        badge_path: null,
        display_order: i + 1,
      }));
      mockPublicRows.datara_public_awardees = [
        {
          id: 'aw-portrait',
          category_id: 'cat-layout-1',
          name: 'Dr. Meera Krishnan',
          designation_or_role: 'Director of AI Research',
          organization: 'Institute of Data Science',
          bio: 'A very long biography '.repeat(12).trim(),
          achievement_summary: 'Pioneered accessible healthcare ML across rural clinics.',
          photo_bucket: 'datara-public-media',
          photo_path: 'awardees/aw-portrait/photo/portrait.jpg',
          photo_alt: 'Dr. Meera Krishnan portrait',
          edition_year: 2027,
          display_order: 1,
        },
      ];

      await visitDisha();

      const grid = screen.getByTestId('award-categories-grid');
      expect(grid).toHaveClass('flex', 'flex-wrap', 'justify-center');

      const cards = within(grid).getAllByRole('article');
      expect(cards).toHaveLength(count);
      cards.forEach((card) => {
        expect(card).toHaveClass(
          'w-full',
          'sm:w-[calc((100%_-_1.25rem)/2)]',
          'lg:w-[calc((100%_-_2.5rem)/3)]'
        );
      });

      const portraitFrame = within(cards[0]).getByTestId('awardee-portrait-frame');
      expect(portraitFrame).toHaveClass('aspect-[3/4]');

      const portraitImg = within(portraitFrame).getByRole('img', {
        name: 'Dr. Meera Krishnan portrait',
      });
      expect(portraitImg).toHaveClass('object-contain');
    }
  );

  test('renders 3:4 fallback avatar when awardee has no portrait image', async () => {
    mockPublicRows.datara_public_award_categories = [
      {
        id: 'cat-fallback',
        name: 'Community Impact',
        slug: 'community-impact',
        description: 'Recognising community leadership.',
        badge_bucket: null,
        badge_path: null,
        display_order: 1,
      },
    ];
    mockPublicRows.datara_public_awardees = [
      {
        id: 'aw-no-photo',
        category_id: 'cat-fallback',
        name: 'Ananya Menon',
        designation_or_role: 'Community Lead',
        organization: 'OpenTech Kerala',
        bio: 'Mentored student builders.',
        achievement_summary: null,
        photo_bucket: null,
        photo_path: null,
        photo_alt: null,
        edition_year: 2027,
        display_order: 1,
      },
    ];

    await visitDisha();

    const fallback = screen.getByTestId('awardee-fallback-avatar');
    expect(fallback).toHaveClass('aspect-[3/4]');
    expect(fallback).toHaveAttribute('aria-hidden', 'true');
  });
});
