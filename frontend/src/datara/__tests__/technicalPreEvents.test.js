import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

let mockTables = {};
let mockInsertSpy = jest.fn();
let mockUpdateSpy = jest.fn();
let mockDeleteSpy = jest.fn();
let mockFunctionsInvokeSpy = jest.fn();
let mockVerifyAdminResult = null;

function mockApplyFilters(table, rows, eqFilters) {
  const baseRows = table.startsWith('datara_public_')
    ? rows.filter((row) => !row.status || row.status === 'published')
    : rows;
  return baseRows.filter((row) =>
    Object.entries(eqFilters).every(([col, val]) => row[col] === val)
  );
}

function mockCreateQueryChain(table) {
  const eqFilters = {};
  let insertPayload = null;
  let updatePayload = null;
  let deleteMode = false;

  const resolveSingle = async () => {
    if (insertPayload !== null) {
      mockInsertSpy(table, insertPayload);
      return {
        data: {
          id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
          ...insertPayload,
        },
        error: null,
      };
    }
    if (updatePayload !== null) {
      mockUpdateSpy(table, updatePayload, eqFilters);
      const existing = mockApplyFilters(table, mockTables[table] || [], eqFilters)[0] || {
        id: eqFilters.id || 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      };
      return { data: { ...existing, ...updatePayload }, error: null };
    }
    if (deleteMode) {
      mockDeleteSpy(table, eqFilters);
      return { data: { id: eqFilters.id }, error: null };
    }
    const rows = mockApplyFilters(table, mockTables[table] || [], eqFilters);
    return { data: rows[0] || null, error: null };
  };

  const chain = {
    select: () => chain,
    eq: (col, val) => {
      eqFilters[col] = val;
      return chain;
    },
    order: () => chain,
    range: () => chain,
    limit: () => chain,
    insert: (payload) => {
      insertPayload = payload;
      return chain;
    },
    update: (payload) => {
      updatePayload = payload;
      return chain;
    },
    delete: () => {
      deleteMode = true;
      return chain;
    },
    single: resolveSingle,
    maybeSingle: resolveSingle,
    then: (resolve, reject) => {
      const rows = mockApplyFilters(table, mockTables[table] || [], eqFilters);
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

jest.mock('../../services/dataraAuth', () => {
  const actual = jest.requireActual('../../services/dataraAuth');
  return {
    ...actual,
    verifyCurrentDataraAdmin: (...args) => Promise.resolve(mockVerifyAdminResult(...args)),
  };
});

const DataraRoutes = require('../routes/DataraRoutes').default;
const { selectTechnicalPreEvents } = require('../selectors/technicalPreEvents');
const {
  createAdminTechnicalPreEvent,
  updateAdminTechnicalPreEvent,
  deleteAdminTechnicalPreEvent,
} = require('../../services/dataraAdminApi');
const {
  uploadDataraMedia,
  promoteStagingMedia,
  deleteDataraMedia,
} = require('../../services/dataraMediaApi');

const PARENT_PRE_EVENTS_ID = '00000000-0000-4027-8000-000000000104';
const OTHER_EVENT_ID = '00000000-0000-4027-8000-000000000101';
const CODESPRINT_ID = '33333333-3333-4333-8333-333333333301';

const PARENT_PRE_EVENT = {
  id: PARENT_PRE_EVENTS_ID,
  slug: 'pre-events',
  title: 'Technical Pre-Events',
  category: 'pre_event',
  short_description: 'Technical competitions leading up to DATARA 27.',
  description: 'Technical competitions leading up to DATARA 27.',
  poster_bucket: null,
  poster_path: null,
  poster_external_url: null,
  poster_alt: null,
  start_at: '2026-12-15T04:00:00+00:00',
  end_at: null,
  venue: 'Christ College of Engineering',
  status: 'published',
  is_featured: true,
  display_order: 4,
};

const PUBLISHED_CODESPRINT = {
  id: CODESPRINT_ID,
  parent_event_id: PARENT_PRE_EVENTS_ID,
  title: 'CodeSprint',
  slug: 'codesprint',
  competition_type: 'Competitive Programming',
  short_description: '3-hour algorithmic coding showdown for teams of up to two.',
  description: 'Solve real-world algorithmic challenges in two timed rounds.',
  poster_bucket: 'datara-public-media',
  poster_path: `technical-pre-events/${CODESPRINT_ID}/poster/codesprint-poster.png`,
  poster_alt: 'CodeSprint poster',
  landscape_banner_bucket: 'datara-public-media',
  landscape_banner_path: `technical-pre-events/${CODESPRINT_ID}/landscape_banner/codesprint-16x9.jpg`,
  landscape_banner_alt: 'CodeSprint landscape hero',
  portrait_banner_bucket: 'datara-public-media',
  portrait_banner_path: `technical-pre-events/${CODESPRINT_ID}/portrait_banner/codesprint-9x16.jpg`,
  portrait_banner_alt: 'CodeSprint portrait hero',
  competition_date: '2026-12-20',
  start_time: '10:00:00',
  end_time: '13:00:00',
  timezone: 'Asia/Kolkata',
  venue: 'CCDS Lab 1',
  eligibility: 'All undergraduate students',
  max_team_size: 2,
  rules_and_guidelines: '1. No external AI assistants.\n2. Bring valid college ID.',
  participation_instructions: 'Check in at 9:30 AM IST at Lab Block.',
  highlights: 'Live leaderboard and spot finals.',
  prize_info: 'First Prize: Rs. 10,000\nSecond Prize: Rs. 5,000',
  additional_details: 'Systems run Linux with Python, C++, and Java.',
  registration_enabled: true,
  registration_url: 'https://forms.example.com/codesprint',
  registration_deadline: '2026-12-18T12:30:00+00:00',
  registration_instructions: 'Register one entry per team before deadline.',
  coordinator_name: 'Diya Thomas',
  coordinator_email: 'diya@cce.edu.in',
  coordinator_phone: '+91 9876543210',
  display_order: 1,
  status: 'published',
};

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/datara/*" element={<DataraRoutes />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  mockTables = {
    datara_public_events: [PARENT_PRE_EVENT],
    datara_public_technical_pre_events: [],
    datara_events: [PARENT_PRE_EVENT],
    datara_technical_pre_events: [],
  };
  mockInsertSpy = jest.fn();
  mockUpdateSpy = jest.fn();
  mockDeleteSpy = jest.fn();
  mockFunctionsInvokeSpy = jest.fn(async () => ({
    data: { ok: true, bucket: 'datara-public-media', path: 'ok.png' },
    error: null,
  }));
  mockVerifyAdminResult = () => ({
    isAuthorized: true,
    role: 'admin',
    adminProfile: {
      userId: '11111111-1111-4111-8111-111111111111',
      email: 'admin@datara.test',
      fullName: 'Admin Tester',
      role: 'admin',
      isActive: true,
    },
    error: null,
  });
});

afterEach(() => {
  cleanup();
});

describe('Technical Pre-Events Admin, Media, and Public Integration', () => {
  test('dataraAdminApi creates, updates, blocks staged media on publish, and deletes competitions', async () => {
    const blocked = await createAdminTechnicalPreEvent({
      parent_event_id: PARENT_PRE_EVENTS_ID,
      title: 'Staged Test',
      slug: 'staged-test',
      status: 'published',
      poster_bucket: 'datara-private-staging',
      poster_path: 'technical-pre-events/x/poster/test.png',
    });
    expect(blocked.data).toBeNull();
    expect(blocked.error).toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(mockInsertSpy).not.toHaveBeenCalled();

    const created = await createAdminTechnicalPreEvent({
      parent_event_id: PARENT_PRE_EVENTS_ID,
      title: 'CodeSprint',
      slug: 'codesprint',
      competition_date: '2026-12-20',
      start_time: '10:00',
      end_time: '13:00',
      max_team_size: 2,
      status: 'draft',
    });
    expect(created.error).toBeNull();
    expect(mockInsertSpy).toHaveBeenCalledWith(
      'datara_technical_pre_events',
      expect.objectContaining({
        parent_event_id: PARENT_PRE_EVENTS_ID,
        title: 'CodeSprint',
        slug: 'codesprint',
        max_team_size: 2,
        status: 'draft',
      })
    );

    const published = await updateAdminTechnicalPreEvent(CODESPRINT_ID, {
      status: 'published',
      display_order: 2,
    });
    expect(published.error).toBeNull();
    expect(mockUpdateSpy).toHaveBeenCalledWith(
      'datara_technical_pre_events',
      { status: 'published', display_order: 2 },
      { id: CODESPRINT_ID }
    );

    const removed = await deleteAdminTechnicalPreEvent(CODESPRINT_ID);
    expect(removed.error).toBeNull();
    expect(mockDeleteSpy).toHaveBeenCalledWith('datara_technical_pre_events', {
      id: CODESPRINT_ID,
    });
  });

  test('dataraMediaApi supports poster, landscape_banner, and portrait_banner slots for technical_pre_event', async () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const file = new Blob([pngBytes], { type: 'image/png' });
    file.name = 'comp.png';
    file.arrayBuffer = async () => pngBytes.buffer;

    for (const slot of ['poster', 'landscape_banner', 'portrait_banner']) {
      const up = await uploadDataraMedia({
        entityType: 'technical_pre_event',
        entityId: CODESPRINT_ID,
        slot,
        file,
      });
      expect(up.error).toBeNull();

      const promo = await promoteStagingMedia({
        entityType: 'technical_pre_event',
        entityId: CODESPRINT_ID,
        slot,
      });
      expect(promo.error).toBeNull();
    }

    const del = await deleteDataraMedia({
      entityType: 'technical_pre_event',
      entityId: CODESPRINT_ID,
      slot: 'poster',
    });
    expect(del.error).toBeNull();
    expect(mockFunctionsInvokeSpy).toHaveBeenCalledTimes(7);
  });

  test('Admin Technical Pre-Events compatibility route renders, auto-links parent event, auto-suggests editable slug, and creates competition without optional fields', async () => {
    renderAt('/datara/admin/content/technical-pre-events');

    const nav = await screen.findByRole('navigation', { name: /DATARA admin navigation/i });
    expect(within(nav).getByRole('link', { name: /Events/i })).toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: /^Technical Pre-Events$/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /New Competition/i }));

    const dialog = await screen.findByRole('dialog', { name: /Create Competition/i });
    const parentSelect = within(dialog).getByLabelText(/Parent Technical Pre-Events Event/i);
    await waitFor(() => {
      expect(parentSelect).toHaveValue(PARENT_PRE_EVENTS_ID);
    });

    const nameInput = within(dialog).getByLabelText(/Competition Name/i);
    const slugInput = within(dialog).getByLabelText(/URL Slug/i);

    fireEvent.change(nameInput, { target: { value: 'Prompt Craft Arena' } });
    expect(slugInput).toHaveValue('prompt-craft-arena');

    fireEvent.change(slugInput, { target: { value: 'prompt-arena' } });
    expect(slugInput).toHaveValue('prompt-arena');

    fireEvent.click(within(dialog).getByRole('button', { name: /Create Competition/i }));

    await waitFor(() => {
      expect(mockInsertSpy).toHaveBeenCalledWith(
        'datara_technical_pre_events',
        expect.objectContaining({
          parent_event_id: PARENT_PRE_EVENTS_ID,
          title: 'Prompt Craft Arena',
          slug: 'prompt-arena',
          max_team_size: null,
          status: 'draft',
        })
      );
    });
  });

  test('overview displays clean announcement when no published competitions exist and centers dynamic competition cards when published', async () => {
    renderAt('/datara/events/pre-events');
    expect(
      await screen.findByText('Technical competitions will be announced soon.')
    ).toBeInTheDocument();
    cleanup();

    mockTables.datara_public_technical_pre_events = [
      PUBLISHED_CODESPRINT,
      {
        ...PUBLISHED_CODESPRINT,
        id: '33333333-3333-4333-8333-333333333302',
        slug: 'draft-comp',
        title: 'Hidden Draft Competition',
        status: 'draft',
      },
      {
        ...PUBLISHED_CODESPRINT,
        id: '33333333-3333-4333-8333-333333333303',
        parent_event_id: OTHER_EVENT_ID,
        slug: 'foreign-parent-comp',
        title: 'Foreign Event Competition',
        status: 'published',
      },
    ];

    renderAt('/datara/events/pre-events');

    const grid = await screen.findByTestId('technical-pre-events-grid');
    expect(grid).toHaveClass('flex', 'flex-wrap', 'justify-center');

    const cards = within(grid).getAllByRole('article');
    expect(cards).toHaveLength(1);
    expect(within(cards[0]).getByText('CodeSprint')).toBeInTheDocument();
    expect(
      within(cards[0]).getByText('3-hour algorithmic coding showdown for teams of up to two.')
    ).toBeInTheDocument();
    expect(within(cards[0]).getByText('Sunday, 20 December 2026')).toBeInTheDocument();
    expect(within(cards[0]).getByText('10:00 AM – 1:00 PM (IST)')).toBeInTheDocument();
    expect(within(cards[0]).getByText('CCDS Lab 1')).toBeInTheDocument();
    expect(within(cards[0]).getByRole('link', { name: /View Details/i })).toHaveAttribute(
      'href',
      '/datara/events/technical-pre-events/codesprint'
    );
    expect(within(cards[0]).getByRole('img', { name: 'CodeSprint poster' })).toHaveAttribute(
      'src',
      `https://local.supabase.test/storage/v1/object/public/datara-public-media/technical-pre-events/${CODESPRINT_ID}/poster/codesprint-poster.png`
    );

    expect(screen.queryByText('Hidden Draft Competition')).not.toBeInTheDocument();
    expect(screen.queryByText('Foreign Event Competition')).not.toBeInTheDocument();
  });

  test('detail page renders competition hero banner selection, populated sections, and hides empty optional sections', async () => {
    mockTables.datara_public_technical_pre_events = [
      PUBLISHED_CODESPRINT,
      {
        id: '33333333-3333-4333-8333-333333333304',
        parent_event_id: PARENT_PRE_EVENTS_ID,
        title: 'Minimal Quiz',
        slug: 'minimal-quiz',
        display_order: 2,
        status: 'published',
      },
    ];

    renderAt('/datara/events/technical-pre-events/codesprint');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'CodeSprint' })
    ).toBeInTheDocument();

    const desktopSource = screen.getByTestId('event-hero-source');
    expect(desktopSource).toHaveAttribute(
      'srcset',
      `https://local.supabase.test/storage/v1/object/public/datara-public-media/technical-pre-events/${CODESPRINT_ID}/landscape_banner/codesprint-16x9.jpg`
    );
    const mobileImg = screen.getByRole('img', { name: 'CodeSprint landscape hero' });
    expect(mobileImg).toHaveAttribute(
      'src',
      `https://local.supabase.test/storage/v1/object/public/datara-public-media/technical-pre-events/${CODESPRINT_ID}/portrait_banner/codesprint-9x16.jpg`
    );

    expect(screen.getByRole('region', { name: 'About the Competition' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Competition Information' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Rules and Guidelines' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Prizes' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Registration' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Contact Coordinator' })).toBeInTheDocument();

    expect(screen.getByText('Up to 2 members')).toBeInTheDocument();
    expect(screen.getByText('All undergraduate students')).toBeInTheDocument();
    expect(screen.getByText(/First Prize: Rs\. 10,000/)).toBeInTheDocument();
    expect(screen.getByText('Diya Thomas')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'diya@cce.edu.in' })).toHaveAttribute(
      'href',
      'mailto:diya@cce.edu.in'
    );
    expect(screen.queryByText('+91 9876543210')).not.toBeInTheDocument();
    screen.getAllByRole('link').forEach((link) => {
      expect(link.getAttribute('href') || '').not.toMatch(/^tel:/i);
    });
    expect(screen.getAllByRole('link', { name: /Registration/i }).length).toBeGreaterThan(0);

    cleanup();

    renderAt('/datara/events/technical-pre-events/minimal-quiz');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Minimal Quiz' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'About the Competition' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Rules and Guidelines' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Prizes' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Registration' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Contact Coordinator' })).not.toBeInTheDocument();

    cleanup();

    mockTables.datara_public_technical_pre_events = [
      {
        id: '33333333-3333-4333-8333-333333333305',
        parent_event_id: PARENT_PRE_EVENTS_ID,
        title: 'Phone Only Quiz',
        slug: 'phone-only-quiz',
        coordinator_phone: '+91 9988776655',
        display_order: 3,
        status: 'published',
      },
    ];
    renderAt('/datara/events/technical-pre-events/phone-only-quiz');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Phone Only Quiz' })
    ).toBeInTheDocument();
    expect(screen.queryByText('+91 9988776655')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Contact Coordinator' })).not.toBeInTheDocument();
  });

  test('hides unpublished competitions and blocks child competitions when parent Technical Pre-Events event is unpublished', async () => {
    mockTables.datara_public_technical_pre_events = [
      { ...PUBLISHED_CODESPRINT, status: 'unpublished' },
    ];
    expect(
      selectTechnicalPreEvents(mockTables.datara_public_technical_pre_events, {
        parentEventId: PARENT_PRE_EVENTS_ID,
      })
    ).toEqual([]);

    renderAt('/datara/events/technical-pre-events/codesprint');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Competition Not Available' })
    ).toBeInTheDocument();
    expect(screen.queryByText('CodeSprint')).not.toBeInTheDocument();
    cleanup();

    // Parent unpublished -> both overview and individual competition are blocked
    mockTables.datara_public_events = [];
    mockTables.datara_public_technical_pre_events = [PUBLISHED_CODESPRINT];

    renderAt('/datara/events/technical-pre-events/codesprint');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Event Not Available' })
    ).toBeInTheDocument();
    expect(screen.queryByText('CodeSprint')).not.toBeInTheDocument();
  });
});
