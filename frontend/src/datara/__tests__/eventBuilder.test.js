import fs from 'fs';
import path from 'path';
import React from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';

import {
  buildDefaultCardDetailSections,
  buildTemplateSections,
  getEventLegacyRendererInfo,
  PAGE_TEMPLATE_LIST,
  SECTION_LIBRARY_LIST,
} from '../builder/builderSchema';
import BuilderPageRenderer from '../builder/renderer/BuilderPageRenderer';
import DataraRoutes from '../routes/DataraRoutes';
import AdminEventBuilderPage from '../admin/builder/AdminEventBuilderPage';
import {
  buildDraftPreviewPage,
  createAdminItemDetailSection,
  createAdminPageSection,
  createAdminSectionItem,
  ensureBuilderCustomMediaSlot,
  getPublicBuilderCardDetail,
  getPublicBuilderPageByEventSlug,
  normalizeSnapshotForRender,
  publishAdminEventPage,
  reorderAdminItemDetailSections,
  reorderAdminPageSections,
  reorderAdminSectionItems,
  resolveBuilderMediaSlot,
  syncSectionCustomMediaEntries,
} from '../../services/eventBuilderApi';

let mockTables = {};
let mockRpcSpy = jest.fn();
let mockInvokeSpy = jest.fn();
let mockGetSessionSpy = jest.fn();
let mockGetUserSpy = jest.fn();
let mockUpdateCalls = [];
let mockPageUpdateError = null;

function mockCreateQueryChain(tableName) {
  const filters = [];
  const orders = [];
  let updatePayload = null;
  let insertPayload = null;
  let deleteMode = false;
  let singleMode = null;

  const applyFilter = (rows) =>
    rows.filter((row) =>
      filters.every((f) => {
        if (f.type === 'eq') return row[f.col] === f.val;
        if (f.type === 'in') return Array.isArray(f.val) && f.val.includes(row[f.col]);
        if (f.type === 'not') return row[f.col] !== f.val;
        return true;
      })
    );

  const applyOrders = (rows) => {
    if (orders.length === 0) return rows;
    return rows.slice().sort((a, b) => {
      for (const ord of orders) {
        const va = a[ord.col] ?? 0;
        const vb = b[ord.col] ?? 0;
        if (va < vb) return ord.ascending ? -1 : 1;
        if (va > vb) return ord.ascending ? 1 : -1;
      }
      return 0;
    });
  };

  const execute = async () => {
    const source = mockTables[tableName] || [];
    if (deleteMode) {
      mockTables[tableName] = source.filter(
        (r) =>
          !filters.every((f) => {
            if (f.type === 'eq') return r[f.col] === f.val;
            if (f.type === 'in') return Array.isArray(f.val) && f.val.includes(r[f.col]);
            return true;
          })
      );
      return { data: null, error: null };
    }
    if (insertPayload !== null) {
      const list = Array.isArray(insertPayload) ? insertPayload : [insertPayload];
      const created = list.map((item, idx) => ({
        id: item.id || `99999999-0000-4000-8000-${String(Date.now() + idx).slice(-12).padStart(12, '0')}`,
        created_at: '2026-12-14T10:00:00Z',
        ...item,
      }));
      mockTables[tableName] = [...source, ...created];
      return {
        data: singleMode === 'single' ? created[0] : created,
        error: null,
      };
    }

    if (updatePayload !== null) {
      if (tableName === 'datara_event_pages' && mockPageUpdateError) {
        return { data: null, error: mockPageUpdateError };
      }
      const matched = applyFilter(source);
      const updatedIds = new Set(matched.map((r) => r.id));
      mockUpdateCalls.push({ table: tableName, filters: [...filters], payload: updatePayload });
      mockTables[tableName] = source.map((r) =>
        updatedIds.has(r.id) ? { ...r, ...updatePayload } : r
      );
      const nextRows = mockTables[tableName].filter((r) => updatedIds.has(r.id));
      if (tableName === 'datara_event_pages') {
        const currentPublic = mockTables.datara_public_event_pages || [];
        const activePages = mockTables.datara_event_pages.filter(
          (pg) => pg.status === 'published' && pg.page_mode === 'builder' && pg.published_revision_id
        );
        mockTables.datara_public_event_pages = activePages.map((pg) => {
          const existing = currentPublic.find((row) => row.page_id === pg.id);
          if (existing) return existing;
          const ev = (mockTables.datara_events || []).find((e) => e.id === pg.event_id) || SAMPLE_EVENT;
          const rev = (mockTables.datara_event_page_revisions || []).find(
            (r) => r.id === pg.published_revision_id
          );
          return {
            page_id: pg.id,
            event_id: pg.event_id,
            event_slug: ev.slug,
            event_title: ev.title,
            template_key: pg.template_key,
            revision_id: pg.published_revision_id,
            revision_number: rev?.revision_number || 1,
            published_at: pg.published_at || '2026-12-14T10:00:00Z',
            snapshot: rev?.snapshot || SAMPLE_SNAPSHOT,
          };
        });
      }
      if (singleMode === 'single') {
        return { data: nextRows[0] || null, error: null };
      }
      if (singleMode === 'maybeSingle') {
        return { data: nextRows[0] || null, error: null };
      }
      return { data: nextRows, error: null };
    }

    const selected = applyOrders(applyFilter(source));
    if (singleMode === 'maybeSingle' || singleMode === 'single') {
      return { data: selected[0] || null, error: null };
    }
    return { data: selected, error: null };
  };

  const builder = {
    select: () => builder,
    insert: (payload) => {
      insertPayload = payload;
      return builder;
    },
    update: (payload) => {
      updatePayload = payload;
      return builder;
    },
    delete: () => {
      deleteMode = true;
      return builder;
    },
    eq: (col, val) => {
      filters.push({ type: 'eq', col, val });
      return builder;
    },
    in: (col, val) => {
      filters.push({ type: 'in', col, val });
      return builder;
    },
    not: (col, _op, val) => {
      filters.push({ type: 'not', col, val });
      return builder;
    },
    order: (col, opts = {}) => {
      orders.push({ col, ascending: opts.ascending !== false });
      return builder;
    },
    limit: () => builder,
    maybeSingle: () => {
      singleMode = 'maybeSingle';
      return execute();
    },
    single: () => {
      singleMode = 'single';
      return execute();
    },
    then: (resolve, reject) => execute().then(resolve, reject),
  };
  return builder;
}

jest.mock('../../lib/supabaseClient', () => ({
  supabase: {
    auth: {
      getSession: (...args) => mockGetSessionSpy(...args),
      getUser: (...args) => mockGetUserSpy(...args),
    },
    functions: {
      invoke: (...args) => mockInvokeSpy(...args),
    },
    from: (tableName) => mockCreateQueryChain(tableName),
    rpc: (...args) => mockRpcSpy(...args),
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

const SEC_HERO_ID = '44444444-4444-4444-8444-444444444401';
const SEC_STATS_ID = '44444444-4444-4444-8444-444444444402';
const SEC_CARDS_ID = '44444444-4444-4444-8444-444444444403';
const SEC_UNKNOWN_ID = '44444444-4444-4444-8444-444444444404';
const CARD_DISPLAY_ID = '55555555-5555-4555-8555-555555555501';
const CARD_DETAIL_ID = '55555555-5555-4555-8555-555555555502';
const CARD_EXT_ID = '55555555-5555-4555-8555-555555555503';
const DET_HERO_ID = '66666666-6666-4666-8666-666666666601';
const DET_RULES_ID = '66666666-6666-4666-8666-666666666602';

const SAMPLE_EVENT = {
  id: '11111111-1111-4111-8111-111111111101',
  slug: 'ai-workshop-2027',
  title: 'AI Systems Workshop',
  subtitle: 'Hands-on LLM Engineering',
  category: 'general',
  short_description: 'Build production AI workflows.',
  description: 'A full-day practical engineering workshop.',
  venue: 'Seminar Hall 2',
  eligibility: 'Open to all B.Tech students',
  date_label: '15 January 2027',
  status: 'published',
  is_featured: true,
};

const SAMPLE_PAGE = {
  id: '22222222-2222-4222-8222-222222222201',
  event_id: SAMPLE_EVENT.id,
  page_mode: 'builder',
  template_key: 'workshop',
  status: 'published',
  has_unpublished_changes: false,
  draft_version: 2,
  published_revision_id: '33333333-3333-4333-8333-333333333301',
  published_at: '2026-12-14T10:00:00Z',
  settings: {},
};

const SAMPLE_SNAPSHOT = {
  schema_version: 1,
  page: {
    id: SAMPLE_PAGE.id,
    event_id: SAMPLE_EVENT.id,
    page_mode: 'builder',
    template_key: 'workshop',
    settings: {},
  },
  event: {
    id: SAMPLE_EVENT.id,
    slug: SAMPLE_EVENT.slug,
    title: SAMPLE_EVENT.title,
  },
  sections: [
    {
      id: SEC_HERO_ID,
      section_type: 'hero',
      eyebrow: 'Hands-On Track',
      heading: 'AI Systems Workshop',
      subheading: 'Build reliable LLM applications.',
      display_order: 0,
      layout_config: { showBackLink: true, showStatusBadge: false },
      source_config: {},
      section_data: {},
      items: [],
    },
    {
      id: SEC_STATS_ID,
      section_type: 'statistics',
      eyebrow: 'Metrics',
      heading: 'By the Numbers',
      display_order: 1,
      layout_config: {},
      source_config: {},
      section_data: {
        stats: [{ value: '6 Hrs', label: 'Lab Duration', note: 'Bring laptop' }],
      },
      items: [],
    },
    {
      id: SEC_CARDS_ID,
      section_type: 'card_collection',
      eyebrow: 'Tracks',
      heading: 'Workshop Modules',
      display_order: 2,
      layout_config: {
        cardLayout: 'poster',
        columns: 2,
        imageRatio: '16/9',
        cardAlignment: 'center',
        defaultSort: 'manual',
        showBadge: true,
        showAction: true,
      },
      source_config: { mode: 'custom' },
      section_data: {},
      items: [
        {
          id: CARD_DISPLAY_ID,
          card_type: 'custom',
          title: 'Prompt Lab (Display Only)',
          short_description: 'No button or link should render on this card.',
          badge: 'Display',
          action_type: 'none',
          detail_page_enabled: false,
          display_order: 0,
          detail_sections: [],
        },
        {
          id: CARD_DETAIL_ID,
          card_type: 'workshop',
          title: 'Agentic Pipelines Track',
          slug: 'agentic-pipelines',
          short_description: 'Deep dive into tool calling and evals.',
          badge: 'Deep Dive',
          action_type: 'detail_page',
          action_label: 'View Track Page',
          detail_page_enabled: true,
          display_order: 1,
          detail_sections: [
            {
              id: DET_HERO_ID,
              section_type: 'hero',
              eyebrow: 'Module 02',
              heading: 'Agentic Pipelines Track',
              subheading: 'Independent detail page hero.',
              display_order: 0,
              layout_config: { showBackLink: true },
              section_data: {},
            },
            {
              id: DET_RULES_ID,
              section_type: 'rules_eligibility',
              eyebrow: 'Prerequisites',
              heading: 'What to Bring',
              display_order: 1,
              layout_config: {},
              section_data: {
                eligibility: 'Basic Python knowledge',
                rules: ['Bring a laptop with Node or Python installed.'],
              },
            },
          ],
        },
        {
          id: CARD_EXT_ID,
          card_type: 'standard',
          title: 'Pre-Read Repo',
          short_description: 'Starter materials on GitHub.',
          action_type: 'external_url',
          action_label: 'Open Starter Kit',
          action_url: 'https://example.com/starter',
          detail_page_enabled: false,
          display_order: 2,
          detail_sections: [],
        },
      ],
    },
    {
      id: SEC_UNKNOWN_ID,
      section_type: 'future_experimental_widget',
      eyebrow: 'Future',
      heading: 'Graceful Unknown Section',
      content: 'Rendered safely without crashing.',
      display_order: 3,
      layout_config: {},
      section_data: {},
      items: [],
    },
  ],
};

beforeEach(() => {
  mockUpdateCalls = [];
  mockPageUpdateError = null;
  mockGetSessionSpy = jest.fn(async () => ({
    data: { session: { access_token: 'mock-admin-jwt' } },
    error: null,
  }));
  mockGetUserSpy = jest.fn(async () => ({
    data: { user: { id: 'admin-user-id' } },
    error: null,
  }));
  mockInvokeSpy = jest.fn(async () => ({
    data: { ok: true, action: 'delete', deletedFromStorage: true },
    error: null,
  }));
  mockRpcSpy = jest.fn(async (fnName, params) => {
    if (fnName === 'datara_publish_event_page') {
      return {
        data: {
          page_id: params.p_page_id,
          revision_id: 'rev-new',
          revision_number: 2,
          status: 'published',
          has_unpublished_changes: false,
        },
        error: null,
      };
    }
    return { data: { status: 'unpublished' }, error: null };
  });

  mockTables = {
    datara_events: [SAMPLE_EVENT],
    datara_event_pages: [SAMPLE_PAGE],
    datara_event_sections: SAMPLE_SNAPSHOT.sections.map((s) => ({
      ...s,
      page_id: SAMPLE_PAGE.id,
      is_visible: true,
      status: 'draft',
    })),
    datara_event_section_items: SAMPLE_SNAPSHOT.sections[2].items.map((i) => ({
      ...i,
      page_id: SAMPLE_PAGE.id,
      section_id: SEC_CARDS_ID,
      is_visible: true,
      status: 'draft',
    })),
    datara_event_item_sections: SAMPLE_SNAPSHOT.sections[2].items[1].detail_sections.map((ds) => ({
      ...ds,
      item_id: CARD_DETAIL_ID,
      is_visible: true,
      status: 'draft',
    })),
    datara_event_page_revisions: [
      {
        id: '33333333-3333-4333-8333-333333333301',
        page_id: SAMPLE_PAGE.id,
        revision_number: 1,
        status: 'published',
        published_at: '2026-12-14T10:00:00Z',
        snapshot: SAMPLE_SNAPSHOT,
      },
    ],
    datara_public_events: [SAMPLE_EVENT],
    datara_public_event_pages: [
      {
        page_id: SAMPLE_PAGE.id,
        event_id: SAMPLE_EVENT.id,
        event_slug: SAMPLE_EVENT.slug,
        event_title: SAMPLE_EVENT.title,
        template_key: 'workshop',
        revision_id: SAMPLE_PAGE.published_revision_id,
        revision_number: 1,
        published_at: SAMPLE_PAGE.published_at,
        snapshot: SAMPLE_SNAPSHOT,
      },
    ],
    datara_public_schedules: [],
    datara_public_artists: [],
    datara_public_award_categories: [],
    datara_public_awardees: [],
    datara_public_partners: [],
    datara_public_gallery: [],
    datara_public_technical_pre_events: [],
    datara_builder_custom_media: [],
  };
});

afterEach(() => {
  cleanup();
});

describe('Event Builder Schema & Presets', () => {
  test('all templates build ordered sections with a single hero first', () => {
    expect(PAGE_TEMPLATE_LIST.length).toBeGreaterThanOrEqual(8);
    expect(SECTION_LIBRARY_LIST.length).toBeGreaterThanOrEqual(20);

    for (const tpl of PAGE_TEMPLATE_LIST) {
      const secs = buildTemplateSections(tpl.key, { title: 'Test Event' });
      expect(secs.length).toBeGreaterThanOrEqual(1);
      expect(secs[0].section_type).toBe('hero');
      const heroCount = secs.filter((s) => s.section_type === 'hero').length;
      expect(heroCount).toBe(1);
      expect(secs.map((s) => s.display_order)).toEqual(secs.map((_, i) => i));
    }

    const cardDefaults = buildDefaultCardDetailSections({
      title: 'Hack Track',
      short_description: 'Track summary',
      badge: 'AI',
    });
    expect(cardDefaults.map((d) => d.section_type)).toEqual([
      'hero',
      'rich_text',
      'registration',
    ]);
  });
});

describe('Event Builder API, Media Security & Independent Ordering', () => {
  test('never resolves private staging media URLs and blocks publishing staged assets', async () => {
    const staged = resolveBuilderMediaSlot('datara-private-staging', 'event-sections/x/media/img.png', null);
    expect(staged).toEqual({
      url: null,
      isStaged: true,
      bucket: 'datara-private-staging',
      path: 'event-sections/x/media/img.png',
    });

    const pub = resolveBuilderMediaSlot('datara-public-media', 'event-sections/x/media/img.png', null);
    expect(pub.isStaged).toBe(false);
    expect(pub.url).toBe(
      'https://local.supabase.test/storage/v1/object/public/datara-public-media/event-sections/x/media/img.png'
    );

    // Put a visible section into staging and attempt publish
    mockTables.datara_event_sections[1].media_bucket = 'datara-private-staging';
    mockTables.datara_event_sections[1].media_path = 'event-sections/s1/media/unpromoted.png';

    const blockedPublish = await publishAdminEventPage(SAMPLE_PAGE.id);
    expect(blockedPublish.data).toBeNull();
    expect(blockedPublish.error).toMatchObject({ code: 'STAGING_MEDIA_NOT_ALLOWED' });
    expect(mockRpcSpy).not.toHaveBeenCalled();

    // Clear staging -> RPC executes
    mockTables.datara_event_sections[1].media_bucket = null;
    mockTables.datara_event_sections[1].media_path = null;
    const okPublish = await publishAdminEventPage(SAMPLE_PAGE.id, 'Ready');
    expect(okPublish.error).toBeNull();
    expect(mockRpcSpy).toHaveBeenCalledWith('datara_publish_event_page', {
      p_page_id: SAMPLE_PAGE.id,
      p_summary: 'Ready',
    });
  });

  test('loads only published builder pages and card detail pages cleanly', async () => {
    const pubPage = await getPublicBuilderPageByEventSlug('ai-workshop-2027');
    expect(pubPage.error).toBeNull();
    expect(pubPage.data.sections).toHaveLength(4);

    const cardDet = await getPublicBuilderCardDetail('ai-workshop-2027', 'agentic-pipelines');
    expect(cardDet.error).toBeNull();
    expect(cardDet.data.item.title).toBe('Agentic Pipelines Track');
    expect(cardDet.data.detailSections).toHaveLength(2);

    const missingCard = await getPublicBuilderCardDetail('ai-workshop-2027', 'non-existent');
    expect(missingCard).toEqual({ data: null, error: null });

    // Unpublished / non-public view hides builder page
    mockTables.datara_public_event_pages = [];
    const hiddenPage = await getPublicBuilderPageByEventSlug('ai-workshop-2027');
    expect(hiddenPage).toEqual({ data: null, error: null });
  });

  test('reorders sections, collection cards, and detail sections independently', async () => {
    const pageSecRes = await reorderAdminPageSections(SAMPLE_PAGE.id, [
      SEC_HERO_ID,
      SEC_CARDS_ID,
      SEC_STATS_ID,
    ]);
    expect(pageSecRes.error).toBeNull();
    expect(
      mockUpdateCalls.filter((c) => c.table === 'datara_event_sections').map((c) => c.payload.display_order)
    ).toEqual([0, 1, 2]);

    const cardOrderRes = await reorderAdminSectionItems(SEC_CARDS_ID, [
      CARD_EXT_ID,
      CARD_DISPLAY_ID,
      CARD_DETAIL_ID,
    ]);
    expect(cardOrderRes.error).toBeNull();
    expect(
      mockUpdateCalls.filter((c) => c.table === 'datara_event_section_items').map((c) => c.payload.display_order)
    ).toEqual([0, 1, 2]);

    const detailOrderRes = await reorderAdminItemDetailSections(CARD_DETAIL_ID, [
      DET_RULES_ID,
      DET_HERO_ID,
    ]);
    expect(detailOrderRes.error).toBeNull();
    expect(
      mockUpdateCalls.filter((c) => c.table === 'datara_event_item_sections').map((c) => c.payload.display_order)
    ).toEqual([0, 1]);
  });

  test('validates required titles, detail slugs, and builds draft preview without hidden sections when requested', async () => {
    const missingTitle = await createAdminSectionItem(SAMPLE_PAGE.id, SEC_CARDS_ID, { title: '   ' });
    expect(missingTitle.error).toMatchObject({ code: 'VALIDATION_ERROR' });

    const badSlug = await createAdminSectionItem(SAMPLE_PAGE.id, SEC_CARDS_ID, {
      title: 'Invalid Slug Card',
      detail_page_enabled: true,
      slug: '',
    });
    expect(badSlug.error).toMatchObject({ code: 'VALIDATION_ERROR' });

    const createdSec = await createAdminPageSection(SAMPLE_PAGE.id, {
      section_type: 'faqs',
      eyebrow: 'Help',
      heading: 'FAQs',
      section_data: { items: [{ question: 'Free?', answer: 'Yes.' }] },
    });
    expect(createdSec.error).toBeNull();

    const createdDetail = await createAdminItemDetailSection(CARD_DETAIL_ID, {
      section_type: 'prizes',
      heading: 'Awards',
    });
    expect(createdDetail.error).toBeNull();

    // Draft preview with hidden filtering
    const hiddenWorkspace = {
      event: SAMPLE_EVENT,
      page: SAMPLE_PAGE,
      sections: [
        { ...mockTables.datara_event_sections[0], is_visible: true },
        { ...mockTables.datara_event_sections[1], is_visible: false },
      ],
      items: [],
      detailSections: [],
    };
    const publicOnlyPreview = buildDraftPreviewPage(hiddenWorkspace, { includeHidden: false });
    expect(publicOnlyPreview.sections).toHaveLength(1);
    const fullDraftPreview = buildDraftPreviewPage(hiddenWorkspace, { includeHidden: true });
    expect(fullDraftPreview.sections).toHaveLength(2);
  });
});

describe('Public Builder Page Renderer, Card Actions & Detail Route', () => {
  test('renders sections in saved order, respects display-only vs clickable cards, and survives unknown section types', () => {
    const view = normalizeSnapshotForRender(mockTables.datara_public_event_pages[0]);

    render(
      <MemoryRouter>
        <BuilderPageRenderer pageSnapshot={view} event={SAMPLE_EVENT} />
      </MemoryRouter>
    );

    const regions = screen.getAllByRole('region');
    expect(regions.map((r) => r.getAttribute('aria-label'))).toEqual([
      'AI Systems Workshop',
      'By the Numbers',
      'Workshop Modules',
      'Graceful Unknown Section',
    ]);
    expect(screen.getByRole('heading', { level: 1, name: 'AI Systems Workshop' })).toBeInTheDocument();
    expect(screen.getByText('Hands-On Track')).toBeInTheDocument();
    expect(screen.getByText('6 Hrs')).toBeInTheDocument();
    expect(screen.getByText('Rendered safely without crashing.')).toBeInTheDocument();

    // Display-only card has no links/buttons inside it
    const displayCard = screen
      .getAllByRole('article')
      .find((el) => within(el).queryByText('Prompt Lab (Display Only)'));
    expect(displayCard).toBeDefined();
    expect(within(displayCard).queryAllByRole('link')).toHaveLength(0);
    expect(within(displayCard).queryAllByRole('button')).toHaveLength(0);

    // Detail-page card links cleanly to /datara/events/:eventSlug/:itemSlug
    const detailLink = screen.getByRole('link', { name: /View Track Page/i });
    expect(detailLink).toHaveAttribute('href', '/datara/events/ai-workshop-2027/agentic-pipelines');

    // External URL card opens safely
    const extLink = screen.getByRole('link', { name: /Open Starter Kit/i });
    expect(extLink).toHaveAttribute('href', 'https://example.com/starter');
    expect(extLink).toHaveAttribute('rel', 'noopener noreferrer');
  });

  test('routes /datara/events/:slug and /datara/events/:eventSlug/:itemSlug through live DataraRoutes', async () => {
    render(
      <MemoryRouter initialEntries={['/datara/events/ai-workshop-2027']}>
        <Routes>
          <Route path="/datara/*" element={<DataraRoutes />} />
        </Routes>
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: 'AI Systems Workshop' })
    ).toBeInTheDocument();
    expect(screen.getByText('Workshop Modules')).toBeInTheDocument();

    cleanup();

    render(
      <MemoryRouter initialEntries={['/datara/events/ai-workshop-2027/agentic-pipelines']}>
        <Routes>
          <Route path="/datara/*" element={<DataraRoutes />} />
        </Routes>
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Agentic Pipelines Track' })
    ).toBeInTheDocument();
    expect(screen.getByText(/Basic Python knowledge/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back to AI Systems Workshop/i })).toHaveAttribute(
      'href',
      '/datara/events/ai-workshop-2027'
    );

    cleanup();

    // Unpublished builder event or disabled detail card returns 404
    render(
      <MemoryRouter initialEntries={['/datara/events/ai-workshop-2027/non-existent']}>
        <Routes>
          <Route path="/datara/*" element={<DataraRoutes />} />
        </Routes>
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: 'DATARA Page Not Found' })
    ).toBeInTheDocument();
  });
});

describe('AdminEventBuilderPage UI Workflows', () => {
  test('renders Page Structure, reorders sections, toggles preview, and publishes changes', async () => {
    render(
      <MemoryRouter initialEntries={[`/datara/admin/events/${SAMPLE_EVENT.id}/builder`]}>
        <Routes>
          <Route
            path="/datara/admin/events/:eventId/builder"
            element={<AdminEventBuilderPage role="admin" />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(
      await screen.findByText(/Event Builder: AI Systems Workshop/)
    ).toBeInTheDocument();

    // Structure list renders ordered sections
    const sectionList = screen.getByRole('list', { name: 'Event page sections' });
    expect(within(sectionList).getByText('By the Numbers')).toBeInTheDocument();

    // Move "By the Numbers" down
    fireEvent.click(screen.getByRole('button', { name: 'Move By the Numbers down' }));
    await waitFor(() => {
      expect(
        mockUpdateCalls.some((c) => c.table === 'datara_event_sections' && c.payload.display_order === 2)
      ).toBe(true);
    });

    // Open Add Section Modal
    fireEvent.click(screen.getByRole('button', { name: /Add Section/i }));
    expect(screen.getByRole('heading', { name: 'Add Section to Event Page' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Close dialog/i }));

    // Toggle Preview Draft
    fireEvent.click(screen.getByRole('button', { name: 'Preview Draft' }));
    expect(screen.getByText('Authorized Draft Preview')).toBeInTheDocument();

    // Click Publish Changes
    fireEvent.click(screen.getByRole('button', { name: /Publish Changes/i }));
    await waitFor(() => {
      expect(mockRpcSpy).toHaveBeenCalledWith('datara_publish_event_page', {
        p_page_id: SAMPLE_PAGE.id,
        p_summary: 'Published via Event Builder',
      });
    });
  });

  test('renders starting templates onboarding when an event has no builder page yet', async () => {
    mockTables.datara_event_pages = [];
    mockTables.datara_event_sections = [];

    render(
      <MemoryRouter initialEntries={[`/datara/admin/events/${SAMPLE_EVENT.id}/builder`]}>
        <Routes>
          <Route
            path="/datara/admin/events/:eventId/builder"
            element={<AdminEventBuilderPage role="admin" />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(
      await screen.findByText(/Choose a Starting Preset/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Hackathon/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Workshop/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Workshop/i }));
    await waitFor(() => {
      expect(mockTables.datara_event_pages).toHaveLength(1);
    });
    expect(mockTables.datara_event_sections.length).toBeGreaterThanOrEqual(5);
  });
});

describe('Event Builder Renderer & Draft Staging Preview Coverage', () => {
  test('renders Hero description, secondary CTA, custom Artists/Awards/Awardees/Gallery/Partners, all 4 card layouts, and all 5 card actions', async () => {
    const BuilderPageRenderer = require('../builder/renderer/BuilderPageRenderer').default;
    const {
      collectStagingPreviewPaths,
      hydrateStagingPreviewSnapshot,
    } = require('../admin/builder/previewStagingMedia');

    const utils = normalizeSnapshotForRender(
      {
        page_id: 'pg-showcase',
        event_id: 'ev-showcase',
        event_slug: 'datara-general-event-showcase',
        event_title: 'DATARA General Event Showcase',
        template_key: 'general_event',
        snapshot: {
          schema_version: 1,
          page: { id: 'pg-showcase', event_id: 'ev-showcase', page_mode: 'builder' },
          event: { id: 'ev-showcase', slug: 'datara-general-event-showcase', title: 'DATARA General Event Showcase' },
          sections: [
            {
              id: 'sec-hero',
              section_type: 'hero',
              eyebrow: 'Test Showcase',
              heading: 'DATARA General Event Showcase',
              subheading: 'All modules preview',
              content: 'Welcome to the showcase hero description.',
              landscape_banner_bucket: 'datara-private-staging',
              landscape_banner_path: 'event-sections/sec-hero/landscape_banner/hero.png',
              section_data: {
                primaryCtaLabel: 'Explore Tracks',
                primaryCtaUrl: 'https://example.com/tracks',
                secondaryCtaLabel: 'Download Handbook',
                secondaryCtaUrl: 'https://example.com/handbook',
              },
              layout_config: { showBackLink: false, showStatusBadge: true },
              source_config: {},
              items: [],
            },
            {
              id: 'sec-artists',
              section_type: 'artists',
              heading: 'Custom Artists',
              source_config: { mode: 'custom' },
              layout_config: { columns: 2 },
              section_data: {
                artists: [
                  {
                    id: 'art-1',
                    stageName: 'Kiran Live',
                    genreOrRole: 'Synth Set',
                    isHeadliner: true,
                    photoBucket: 'datara-private-staging',
                    photoPath: 'event-sections/sec-artists/media/kiran.png',
                  },
                ],
              },
              items: [],
            },
            {
              id: 'sec-awards',
              section_type: 'awards',
              heading: 'Custom Awards',
              source_config: { mode: 'custom' },
              layout_config: { columns: 2 },
              section_data: {
                categories: [
                  {
                    id: 'cat-1',
                    name: 'Systems Craft Citation',
                    description: 'Clean engineering merit.',
                  },
                ],
              },
              items: [],
            },
            {
              id: 'sec-awardees',
              section_type: 'awardees',
              heading: 'Custom Awardees',
              source_config: { mode: 'custom' },
              layout_config: { columns: 2 },
              section_data: {
                awardees: [
                  {
                    id: 'aw-1',
                    name: 'Nikhil Thomas',
                    categoryName: 'Systems Craft Citation',
                    designationOrRole: 'Builder',
                  },
                ],
              },
              items: [],
            },
            {
              id: 'sec-gallery',
              section_type: 'gallery',
              heading: 'Custom Gallery',
              source_config: { mode: 'custom' },
              layout_config: { columns: 3 },
              section_data: {
                images: [
                  {
                    id: 'g-1',
                    title: 'Atrium Setup',
                    alt: 'Atrium visual',
                    stagingBucket: 'datara-private-staging',
                    stagingPath: 'event-sections/sec-gallery/media/atrium.png',
                  },
                ],
              },
              items: [],
            },
            {
              id: 'sec-partners',
              section_type: 'partner_grid',
              heading: 'Custom Partners',
              source_config: { mode: 'custom' },
              layout_config: { columns: 3 },
              section_data: {
                partners: [
                  {
                    id: 'p-1',
                    name: 'Northstar Compute',
                    category: 'Supporter',
                    websiteUrl: 'https://example.com/northstar',
                  },
                ],
              },
              items: [],
            },
            {
              id: 'sec-cards-all',
              section_type: 'card_collection',
              heading: 'Horizontal Cards',
              source_config: { mode: 'custom' },
              layout_config: {
                cardLayout: 'horizontal',
                columns: 2,
                equalHeight: true,
                showBadge: true,
                showAction: true,
              },
              section_data: {},
              items: [
                {
                  id: 'card-reg',
                  card_type: 'workshop',
                  title: 'UI Lab',
                  badge: 'Workshop',
                  metadata: { Track: 'Frontend' },
                  action_type: 'registration_url',
                  action_label: 'Register Seat',
                  action_url: 'https://example.com/register',
                },
                {
                  id: 'card-jump',
                  card_type: 'standard',
                  title: 'Arena FAQ Jump',
                  action_type: 'section_link',
                  action_label: 'Jump to Artists',
                  action_target_section_id: 'sec-artists',
                },
              ],
            },
            {
              id: 'sec-cards-compact',
              section_type: 'card_collection',
              heading: 'Compact Cards',
              source_config: { mode: 'custom' },
              layout_config: {
                cardLayout: 'compact',
                columns: 4,
                equalHeight: true,
                showBadge: true,
                showAction: true,
              },
              section_data: {},
              items: [
                {
                  id: 'card-none',
                  card_type: 'custom',
                  title: 'Helpdesk Desk',
                  venue: 'Room 102',
                  metadata: { Hours: '10 AM - 4 PM' },
                  action_type: 'none',
                },
              ],
            },
          ],
        },
      },
      { isDraftPreview: true }
    );

    // Public/normalized snapshot leaves staging paths unexposed (url: null, isStaged: true)
    expect(utils.sections[0].landscapeBannerUrl).toBeNull();
    expect(utils.sections[0].landscapeBannerIsStaged).toBe(true);

    // Admin Draft Preview helper collects all staging paths and hydrates temporary signed URLs in-memory only
    const stagingPaths = collectStagingPreviewPaths(utils);
    expect(stagingPaths).toEqual(
      expect.arrayContaining([
        'event-sections/sec-hero/landscape_banner/hero.png',
        'event-sections/sec-artists/media/kiran.png',
        'event-sections/sec-gallery/media/atrium.png',
      ])
    );

    const hydrated = hydrateStagingPreviewSnapshot(utils, {
      'event-sections/sec-hero/landscape_banner/hero.png': 'http://127.0.0.1:54321/storage/v1/object/sign/hero.png',
      'event-sections/sec-artists/media/kiran.png': 'http://127.0.0.1:54321/storage/v1/object/sign/kiran.png',
      'event-sections/sec-gallery/media/atrium.png': 'http://127.0.0.1:54321/storage/v1/object/sign/atrium.png',
    });

    expect(hydrated.sections[0].landscapeBannerIsStaged).toBe(false);

    render(
      <MemoryRouter>
        <BuilderPageRenderer
          pageSnapshot={hydrated}
          event={{
            id: 'ev-showcase',
            slug: 'datara-general-event-showcase',
            title: 'DATARA General Event Showcase',
            category: 'general',
            status: 'draft',
          }}
          isPreview
        />
      </MemoryRouter>
    );

    expect(await screen.findByText('Welcome to the showcase hero description.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Explore Tracks/i })).toHaveAttribute('href', 'https://example.com/tracks');
    expect(screen.getByRole('link', { name: /Download Handbook/i })).toHaveAttribute('href', 'https://example.com/handbook');
    expect(screen.getByText('Kiran Live')).toBeInTheDocument();
    expect(screen.getAllByText('Systems Craft Citation').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Nikhil Thomas')).toBeInTheDocument();
    expect(screen.getByAltText('Atrium visual')).toHaveAttribute(
      'src',
      'http://127.0.0.1:54321/storage/v1/object/sign/atrium.png'
    );
    expect(screen.getByRole('heading', { name: 'Northstar Compute' })).toBeInTheDocument();
    expect(screen.getByText(/Track: Frontend/)).toBeInTheDocument();
    expect(screen.getByText(/Hours: 10 AM - 4 PM/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Register Seat/i })).toHaveAttribute('href', 'https://example.com/register');
    expect(screen.getByRole('link', { name: /Jump to Artists/i })).toHaveAttribute('href', '#section-sec-artists');
  });

  test('validates custom media slots, supports mixed staging/public Draft Preview without mutation, and rejects custom staging media on publish', async () => {
    const SectionEditorPanel = require('../admin/builder/SectionEditorPanel').default;
    const {
      collectStagingPreviewPaths,
      hydrateStagingPreviewSnapshot,
    } = require('../admin/builder/previewStagingMedia');

    const galSectionId = '44444444-4444-4444-8444-444444444499';
    const detailGalId = '66666666-6666-4666-8666-666666666699';

    // 1. Invalid section/slot combination is rejected before any DB insert
    const invalidSlotRes = await ensureBuilderCustomMediaSlot({
      pageId: SAMPLE_PAGE.id,
      parentScope: 'event_section',
      sectionId: galSectionId,
      sectionType: 'gallery',
      itemKey: 'g-1',
      slot: 'banner',
    });
    expect(invalidSlotRes.error).toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(mockTables.datara_builder_custom_media).toHaveLength(0);

    // 2. Sync creates slots cleanly and tracks stable item_key identity even when items are reordered
    const syncRes = await syncSectionCustomMediaEntries({
      pageId: SAMPLE_PAGE.id,
      parentScope: 'event_section',
      sectionId: galSectionId,
      sectionType: 'gallery',
      sectionData: {
        images: [
          { id: 'img-a', title: 'First Shot', alt: 'Alt A' },
          { id: 'img-b', title: 'Second Shot', alt: 'Alt B' },
        ],
      },
    });
    expect(syncRes.error).toBeNull();
    expect(syncRes.data).toHaveLength(2);
    expect(syncRes.data.map((r) => r.item_key)).toEqual(['img-a', 'img-b']);

    // Simulate mixed states: img-a promoted to public, img-b still in private staging, plus missing staging url scenario
    mockTables.datara_builder_custom_media = [
      {
        id: syncRes.data[0].id,
        page_id: SAMPLE_PAGE.id,
        parent_scope: 'event_section',
        section_id: galSectionId,
        section_type: 'gallery',
        item_key: 'img-a',
        slot: 'image',
        media_bucket: 'datara-public-media',
        media_path: 'builder-custom-media/public-a.png',
        alt_text: 'Alt A',
        status: 'draft',
      },
      {
        id: syncRes.data[1].id,
        page_id: SAMPLE_PAGE.id,
        parent_scope: 'event_section',
        section_id: galSectionId,
        section_type: 'gallery',
        item_key: 'img-b',
        slot: 'image',
        media_bucket: 'datara-private-staging',
        media_path: 'builder-custom-media/staging-b.png',
        alt_text: 'Alt B',
        status: 'draft',
      },
    ];

    // Reorder items in draft JSON: img-b first, img-a second
    const reorderedGallerySection = {
      id: galSectionId,
      page_id: SAMPLE_PAGE.id,
      section_type: 'gallery',
      heading: 'Mixed Custom Gallery',
      display_order: 4,
      is_visible: true,
      source_config: { mode: 'custom' },
      layout_config: { columns: 2 },
      section_data: {
        images: [
          { id: 'img-b', title: 'Second Shot', alt: 'Alt B' },
          { id: 'img-a', title: 'First Shot', alt: 'Alt A' },
        ],
      },
    };
    mockTables.datara_event_sections.push(reorderedGallerySection);

    // 3. Draft Preview resolves promoted public URL immediately and collects only remaining staging path
    const draftUtils = buildDraftPreviewPage({
      event: SAMPLE_EVENT,
      page: SAMPLE_PAGE,
      sections: [reorderedGallerySection],
      items: [],
      detailSections: [],
      customMedia: mockTables.datara_builder_custom_media,
    });
    const previewGal = draftUtils.sections[0];
    expect(previewGal.section_data.images[0].id).toBe('img-b');
    expect(previewGal.section_data.images[0].imageIsStaged).toBe(true);
    expect(previewGal.section_data.images[0].url).toBeNull();
    expect(previewGal.section_data.images[1].id).toBe('img-a');
    expect(previewGal.section_data.images[1].imageIsStaged).toBe(false);
    expect(previewGal.section_data.images[1].url).toContain('datara-public-media/builder-custom-media/public-a.png');

    // Saved section_data stays untouched (never mutated by opening Draft Preview)
    expect(reorderedGallerySection.section_data.images[0].url).toBeUndefined();

    const collectedPaths = collectStagingPreviewPaths(draftUtils);
    expect(collectedPaths).toEqual(['builder-custom-media/staging-b.png']);

    const signedDraft = hydrateStagingPreviewSnapshot(draftUtils, {
      'builder-custom-media/staging-b.png': 'http://127.0.0.1:54321/storage/v1/object/sign/staging-b.png',
    });
    expect(signedDraft.sections[0].section_data.images[0].url).toBe(
      'http://127.0.0.1:54321/storage/v1/object/sign/staging-b.png'
    );
    // Missing signed URL marks entry cleanly without throwing
    const missingSigned = hydrateStagingPreviewSnapshot(draftUtils, {});
    expect(missingSigned.sections[0].section_data.images[0].imageMissing).toBe(true);

    // 4. Public snapshot normalization NEVER exposes staging paths
    const { sections: publicSections } = normalizeSnapshotForRender(
      {
        page_id: SAMPLE_PAGE.id,
        event_id: SAMPLE_EVENT.id,
        event_slug: SAMPLE_EVENT.slug,
        event_title: SAMPLE_EVENT.title,
        snapshot: {
          schema_version: 1,
          page: { id: SAMPLE_PAGE.id },
          event: { id: SAMPLE_EVENT.id },
          sections: [
            {
              ...reorderedGallerySection,
              section_data: {
                images: [
                  { id: 'img-b', mediaBucket: 'datara-private-staging', mediaPath: 'staging-b.png' },
                  { id: 'img-a', mediaBucket: 'datara-public-media', mediaPath: 'public-a.png' },
                ],
              },
            },
          ],
        },
      },
      { isDraftPreview: false }
    );
    expect(publicSections[0].section_data.images[0].url).toBeNull();
    expect(publicSections[0].section_data.images[0].mediaBucket).toBeUndefined();
    expect(publicSections[0].section_data.images[1].url).toContain('datara-public-media/public-a.png');

    // 5. Publishing validation rejects top-level custom media staging references with section, entry & slot details
    const blockedTopRes = await publishAdminEventPage(SAMPLE_PAGE.id, 'Attempt publish with staging custom media');
    expect(blockedTopRes.error).toBeTruthy();
    expect(blockedTopRes.error.message).toMatch(/Mixed Custom Gallery/);
    expect(blockedTopRes.error.message).toMatch(/img-b/);
    expect(blockedTopRes.error.message).toMatch(/slot "image"/i);
    expect(mockRpcSpy).not.toHaveBeenCalledWith('datara_publish_event_page', expect.anything());

    // Promote img-b cleanly, then verify detail-page custom media staging reference is also caught before RPC
    mockTables.datara_builder_custom_media[1].media_bucket = 'datara-public-media';
    mockTables.datara_builder_custom_media[1].media_path = 'builder-custom-media/public-b.png';
    mockTables.datara_event_item_sections.push({
      id: detailGalId,
      item_id: CARD_DETAIL_ID,
      section_type: 'gallery',
      heading: 'Track Detail Gallery',
      display_order: 2,
      is_visible: true,
      source_config: { mode: 'custom' },
      section_data: { images: [{ id: 'dg-1', title: 'Lab View' }] },
      status: 'draft',
    });
    mockTables.datara_builder_custom_media.push({
      id: '77777777-7777-4777-8777-777777777709',
      page_id: SAMPLE_PAGE.id,
      parent_scope: 'event_item_section',
      item_section_id: detailGalId,
      section_type: 'gallery',
      item_key: 'dg-1',
      slot: 'image',
      media_bucket: 'datara-private-staging',
      media_path: 'builder-custom-media/dg-1.png',
      status: 'draft',
    });

    const blockedDetailRes = await publishAdminEventPage(SAMPLE_PAGE.id, 'Attempt publish with detail staging media');
    expect(blockedDetailRes.error).toBeTruthy();
    expect(blockedDetailRes.error.message).toMatch(/Track Detail Gallery/);
    expect(blockedDetailRes.error.message).toMatch(/slot "image"/i);
    expect(mockRpcSpy).not.toHaveBeenCalled();

    // Promote detail slot -> publish succeeds and invokes RPC
    mockTables.datara_builder_custom_media[2].media_bucket = 'datara-public-media';
    mockTables.datara_builder_custom_media[2].media_path = 'builder-custom-media/public-dg-1.png';
    const cleanPublishRes = await publishAdminEventPage(SAMPLE_PAGE.id, 'All custom media promoted');
    expect(cleanPublishRes.error).toBeNull();
    expect(mockRpcSpy).toHaveBeenCalledWith('datara_publish_event_page', {
      p_page_id: SAMPLE_PAGE.id,
      p_summary: 'All custom media promoted',
    });

    // 6. SectionEditorPanel renders MediaSlotManager state badges for custom entries without manual bucket inputs
    render(
      <SectionEditorPanel
        section={reorderedGallerySection}
        pageId={SAMPLE_PAGE.id}
        customMedia={mockTables.datara_builder_custom_media}
        role="admin"
        onSave={jest.fn(async () => ({ error: null }))}
        onMediaUpdated={jest.fn()}
      />
    );
    expect(screen.getAllByText('Public Media').length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByPlaceholderText(/datara-private-staging/i)).not.toBeInTheDocument();
  });

  test('requires explicit confirmation before removing a custom item with attached media and handles both success and failure safely', async () => {
    const SectionEditorPanel = require('../admin/builder/SectionEditorPanel').default;

    const galSectionId = '44444444-4444-4444-8444-444444444488';
    const secRecord = {
      id: galSectionId,
      page_id: SAMPLE_PAGE.id,
      section_type: 'gallery',
      heading: 'Controlled Gallery',
      is_visible: true,
      source_config: { mode: 'custom' },
      layout_config: { columns: 2 },
      section_data: {
        images: [
          { id: 'img-keep', title: 'Keep Photo', alt: 'Keep Alt' },
          { id: 'img-del', title: 'Delete Photo', alt: 'Delete Alt' },
        ],
      },
    };
    const cmRows = [
      {
        id: '77777777-7777-4777-8777-777777777801',
        page_id: SAMPLE_PAGE.id,
        parent_scope: 'event_section',
        section_id: galSectionId,
        section_type: 'gallery',
        item_key: 'img-keep',
        slot: 'image',
        media_bucket: 'datara-private-staging',
        media_path: 'builder-custom-media/keep.png',
        status: 'draft',
      },
      {
        id: '77777777-7777-4777-8777-777777777802',
        page_id: SAMPLE_PAGE.id,
        parent_scope: 'event_section',
        section_id: galSectionId,
        section_type: 'gallery',
        item_key: 'img-del',
        slot: 'image',
        media_bucket: 'datara-private-staging',
        media_path: 'builder-custom-media/del.png',
        status: 'draft',
      },
      {
        id: '77777777-7777-4777-8777-777777777803',
        page_id: SAMPLE_PAGE.id,
        parent_scope: 'event_section',
        section_id: galSectionId,
        section_type: 'gallery',
        item_key: 'img-orphan-prev',
        slot: 'image',
        media_bucket: 'datara-private-staging',
        media_path: 'builder-custom-media/orphan.png',
        status: 'draft',
      },
    ];
    mockTables.datara_builder_custom_media = [...cmRows];
    const onSave = jest.fn(async () => ({ error: null }));
    const onMediaUpdated = jest.fn();

    render(
      <SectionEditorPanel
        section={secRecord}
        pageId={SAMPLE_PAGE.id}
        customMedia={cmRows}
        role="admin"
        onSave={onSave}
        onMediaUpdated={onMediaUpdated}
      />
    );

    // Pre-existing orphaned row surfaces explicit cleanup prompt
    expect(screen.getByText(/Orphaned Custom Media References Detected/i)).toBeInTheDocument();

    // Case 1: Failed media deletion keeps the item intact and surfaces the server error
    mockInvokeSpy.mockResolvedValueOnce({
      data: null,
      error: {
        name: 'FunctionsHttpError',
        message: 'Edge Function returned a non-2xx status code',
        context: {
          status: 409,
          clone: () => ({
            text: async () =>
              JSON.stringify({
                code: 'PUBLISHED_MEDIA_PROTECTED',
                error: 'Cannot delete media referenced by published content.',
              }),
          }),
        },
      },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Remove Custom Gallery Images item 2' }));
    expect(
      screen.getByRole('heading', { name: /Remove "Delete Photo" and delete attached media\?/i })
    ).toBeInTheDocument();
    // Entry must NOT be removed from the editor before confirmation succeeds
    expect(screen.getByDisplayValue('Delete Photo')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete Media & Remove' }));
    expect(
      await screen.findByText(/Cannot delete media referenced by published content\./i)
    ).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByDisplayValue('Delete Photo')).toBeInTheDocument();

    // Case 2: Successful deletion invokes authorized deleteDataraMedia, prunes DB slot row, removes item, and saves section_data
    mockInvokeSpy.mockResolvedValueOnce({
      data: { ok: true, action: 'delete', deletedFromStorage: false, preservedReason: 'shared_reference_preserved' },
      error: null,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Delete Media & Remove' }));

    await waitFor(() => {
      expect(mockInvokeSpy).toHaveBeenLastCalledWith(
        'manage-datara-media',
        expect.objectContaining({
          body: {
            action: 'delete',
            entityType: 'builder_custom_media',
            entityId: '77777777-7777-4777-8777-777777777802',
            slot: 'image',
          },
        })
      );
    });
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(
        galSectionId,
        expect.objectContaining({
          section_data: {
            images: [{ id: 'img-keep', title: 'Keep Photo', alt: 'Keep Alt' }],
          },
        })
      );
    });
    expect(
      mockTables.datara_builder_custom_media.some((r) => r.id === '77777777-7777-4777-8777-777777777802')
    ).toBe(false);
    expect(onMediaUpdated).toHaveBeenCalled();
  });

  test('isolates Draft Preview EventDetails and Awards Honourees contrast in Admin Dark Mode, fixes Banner tone contrast, and preserves stable section_link anchors after reordering', async () => {
    const detailsId = '99999999-0000-4000-8000-000000000008';
    const bannerId = '99999999-0000-4000-8000-000000000003';
    const awardsId = '99999999-0000-4000-8000-000000000012';
    const cardsId = '99999999-0000-4000-8000-000000000027';

    mockTables.datara_events = [SAMPLE_EVENT];
    mockTables.datara_event_pages = [
      {
        ...SAMPLE_PAGE,
        status: 'draft',
        has_unpublished_changes: true,
        published_revision_id: null,
      },
    ];
    mockTables.datara_event_sections = [
      {
        id: '99999999-0000-4000-8000-000000000001',
        page_id: SAMPLE_PAGE.id,
        section_type: 'hero',
        eyebrow: 'Showcase',
        heading: 'Contrast & Anchor Hero',
        display_order: 0,
        is_visible: true,
        layout_config: {},
        source_config: {},
        section_data: {},
      },
      {
        id: bannerId,
        page_id: SAMPLE_PAGE.id,
        section_type: 'banner',
        eyebrow: '02 · Priority Announcement',
        heading: 'Early Prototype Check-In Opens at 09:00 AM IST',
        subheading: 'Main Academic Block Atrium',
        content: 'Bring photo ID at registration desk.',
        landscape_banner_external_url: 'https://cdn.example.com/banner.png',
        display_order: 1,
        is_visible: true,
        layout_config: { tone: 'violet' },
        source_config: {},
        section_data: { ctaLabel: 'View Checklist', ctaUrl: 'https://example.com/checklist' },
      },
      {
        id: detailsId,
        page_id: SAMPLE_PAGE.id,
        section_type: 'event_details',
        eyebrow: '08 · Event Details & Logistics',
        heading: 'Venue, Timing & Participation Facts',
        display_order: 2,
        is_visible: true,
        layout_config: { columns: 3, showCalendarLinks: false },
        source_config: { mode: 'custom' },
        section_data: {
          dateLabel: '24 January 2027',
          venue: 'Christ College of Engineering',
        },
      },
      {
        id: awardsId,
        page_id: SAMPLE_PAGE.id,
        section_type: 'awards',
        eyebrow: '12 · Showcase Categories',
        heading: 'Showcase Citation Categories',
        display_order: 3,
        is_visible: true,
        layout_config: { columns: 2 },
        source_config: { mode: 'custom' },
        section_data: {
          categories: [
            {
              id: 'cat-1',
              name: 'Systems Craft Citation',
              description: 'Clean architecture showcase.',
              awardees: [
                {
                  id: 'aw-1',
                  name: 'Nikhil Thomas',
                  designationOrRole: 'Final Year CSE',
                  organization: 'Team CircuitCraft',
                },
              ],
            },
          ],
        },
      },
      {
        id: cardsId,
        page_id: SAMPLE_PAGE.id,
        section_type: 'card_collection',
        eyebrow: 'Actions',
        heading: 'Jump Links',
        display_order: 4,
        is_visible: true,
        layout_config: { cardLayout: 'compact', columns: 2 },
        source_config: { mode: 'custom' },
        section_data: {},
      },
    ];
    mockTables.datara_event_section_items = [
      {
        id: '99999999-0000-4000-8000-000000000101',
        page_id: SAMPLE_PAGE.id,
        section_id: cardsId,
        card_type: 'standard',
        title: 'Logistics Shortcut',
        action_type: 'section_link',
        action_label: 'Jump to Logistics',
        action_target_section_id: detailsId,
        display_order: 0,
        is_visible: true,
        detail_sections: [],
      },
    ];
    mockTables.datara_event_item_sections = [];
    mockTables.datara_event_page_revisions = [];
    mockTables.datara_builder_custom_media = [];

    render(
      <MemoryRouter initialEntries={[`/datara/admin/events/${SAMPLE_EVENT.id}/builder`]}>
        <div className="datara-admin-shell" data-datara-admin-theme="dark">
          <Routes>
            <Route
              path="/datara/admin/events/:eventId/builder"
              element={<AdminEventBuilderPage role="admin" />}
            />
          </Routes>
        </div>
      </MemoryRouter>
    );

    await screen.findByText(/Event Builder:/i);
    fireEvent.click(screen.getByRole('button', { name: /Draft Preview/i }));

    // 1. Draft Preview canvas isolates public tokens from admin dark theme overrides
    const previewCanvas = await screen.findByTestId('builder-preview-canvas');
    expect(previewCanvas).toHaveClass('datara-root', 'datara-builder-preview-canvas', 'bg-[#F3E8CF]', 'text-[#170C2B]');

    // 2. Section 08 EventDetails cards preserve light surface + dark/purple contrast and are NOT tagged datara-status-card
    const detailsSectionEl = screen.getByRole('region', { name: 'Venue, Timing & Participation Facts' });
    expect(detailsSectionEl).toHaveAttribute('id', `section-${detailsId}`);
    const detailCards = within(detailsSectionEl).getAllByTestId('event-detail-card');
    expect(detailCards[0]).toHaveClass('rounded-2xl', 'bg-white');
    expect(detailCards[0]).not.toHaveClass('datara-status-card');
    expect(within(detailsSectionEl).getByText('Christ College of Engineering')).toHaveClass('text-[#170C2B]');
    expect(within(detailCards[1]).getByText('Venue')).toBeInTheDocument();
    expect(within(detailCards[1])).toBeDefined();
    expect(detailCards[1]).toHaveClass('rounded-2xl', 'bg-white');

    // 3. Section 12 Awards & Honourees boxes keep dark text on light background inside Draft Preview
    const awardsSectionEl = screen.getByRole('region', { name: 'Showcase Citation Categories' });
    expect(awardsSectionEl).toHaveAttribute('id', `section-${awardsId}`);
    const awardArticle = within(awardsSectionEl).getByRole('article', { name: 'Systems Craft Citation' });
    expect(awardArticle).toHaveClass('rounded-2xl', 'bg-white');
    expect(awardArticle).not.toHaveClass('datara-status-card');
    const honoureeBox = within(awardsSectionEl).getByTestId('award-honouree-box');
    expect(honoureeBox).toHaveClass('bg-[#F8EEDA]');
    expect(within(honoureeBox).getByText('Nikhil Thomas')).toHaveClass('text-[#170C2B]');
    expect(within(honoureeBox).getByText('Final Year CSE, Team CircuitCraft')).toHaveClass('text-[#5A4D6B]');

    // 4. BannerSection avoids bare `.datara-card` white-background override behind `text-white`
    const bannerSectionEl = screen.getByRole('region', { name: 'Early Prototype Check-In Opens at 09:00 AM IST' });
    const bannerCard = within(bannerSectionEl).getByTestId('builder-banner-card');
    expect(bannerCard).toHaveClass('datara-card-violet', 'datara-bg-violet', 'bg-[#5E1A93]', 'text-white');
    expect(bannerCard).not.toHaveClass('datara-card');
    expect(within(bannerCard).getByRole('link', { name: /View Checklist/i })).toBeInTheDocument();

    // 5. section_link targets stable section ID even after sections are reordered
    const scrollSpy = jest.fn();
    detailsSectionEl.scrollIntoView = scrollSpy;
    const jumpLink = within(previewCanvas).getByRole('link', { name: /Jump to Logistics/i });
    expect(jumpLink).toHaveAttribute('href', `#section-${detailsId}`);
    fireEvent.click(jumpLink);
    expect(scrollSpy).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });

    // Reorder sections cleanly (move detailsId & awardsId order) and verify standalone BuilderPageRenderer still jumps to stable ID
    cleanup();
    const reorderedSnapshot = {
      eventId: SAMPLE_EVENT.id,
      eventSlug: SAMPLE_EVENT.slug,
      eventTitle: SAMPLE_EVENT.title,
      sections: [
        mockTables.datara_event_sections[0],
        { ...mockTables.datara_event_sections[3], display_order: 1 },
        { ...mockTables.datara_event_sections[1], display_order: 2 },
        { ...mockTables.datara_event_sections[2], display_order: 3 },
        {
          ...mockTables.datara_event_sections[4],
          display_order: 4,
          items: mockTables.datara_event_section_items,
        },
      ],
    };

    render(
      <MemoryRouter>
        <BuilderPageRenderer pageSnapshot={reorderedSnapshot} event={SAMPLE_EVENT} />
      </MemoryRouter>
    );

    const reorderedTarget = screen.getByRole('region', { name: 'Venue, Timing & Participation Facts' });
    expect(reorderedTarget).toHaveAttribute('id', `section-${detailsId}`);
    const reorderedScrollSpy = jest.fn();
    reorderedTarget.scrollIntoView = reorderedScrollSpy;
    fireEvent.click(screen.getByRole('link', { name: /Jump to Logistics/i }));
    expect(reorderedScrollSpy).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
  });
});

describe('Event Builder Page Rendering Mode Switching & Legacy Routing', () => {
  test('identifies flagship custom React pages vs standard detail fallback explicitly', () => {
    expect(getEventLegacyRendererInfo('department-day')).toEqual(
      expect.objectContaining({ type: 'flagship_custom', componentName: 'DepartmentDay' })
    );
    expect(getEventLegacyRendererInfo('women-in-excellence')).toEqual(
      expect.objectContaining({ type: 'flagship_custom', componentName: 'WomenInExcellence' })
    );
    expect(getEventLegacyRendererInfo('proshow')).toEqual(
      expect.objectContaining({ type: 'flagship_custom', componentName: 'ProShow' })
    );
    expect(getEventLegacyRendererInfo('pre-events')).toEqual(
      expect.objectContaining({ type: 'flagship_custom', componentName: 'TechnicalPreEvents' })
    );
    expect(getEventLegacyRendererInfo('datara-general-event-showcase')).toEqual(
      expect.objectContaining({ type: 'standard_detail', componentName: 'DataraEventDetail' })
    );
  });

  test('switches between Builder-Managed and Legacy mode with confirmation, persistence across refresh, error preservation, and no revision loss', async () => {
    render(
      <MemoryRouter initialEntries={[`/datara/admin/events/${SAMPLE_EVENT.id}/builder`]}>
        <Routes>
          <Route
            path="/datara/admin/events/:eventId/builder"
            element={<AdminEventBuilderPage role="admin" />}
          />
        </Routes>
      </MemoryRouter>
    );

    await screen.findByText(/Event Builder:/i);
    fireEvent.click(screen.getByRole('button', { name: /Revisions & Mode/i }));

    const builderRadio = screen.getByRole('radio', { name: /Builder-Managed Page/i });
    const legacyRadio = screen.getByRole('radio', { name: /Legacy Fallback Page/i });
    expect(builderRadio).toBeChecked();
    expect(legacyRadio).not.toBeChecked();

    // Failed DB mode update preserves previous selection and shows clear error without false success
    mockPageUpdateError = { message: 'RLS permission denied on datara_event_pages.' };
    fireEvent.click(legacyRadio);
    expect(screen.getByRole('heading', { name: /Switch Public Page to Legacy Mode\?/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Switch to Legacy Mode' }));

    expect((await screen.findAllByText(/RLS permission denied on datara_event_pages\./i)).length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(builderRadio).toBeChecked();
    expect(legacyRadio).not.toBeChecked();
    expect(mockTables.datara_event_pages[0].page_mode).toBe('builder');

    // Successful mode switch updates persisted page_mode, disables Publish Changes in Legacy mode, and preserves revisions
    mockPageUpdateError = null;
    fireEvent.click(legacyRadio);
    fireEvent.click(screen.getByRole('button', { name: 'Switch to Legacy Mode' }));

    await waitFor(() => {
      expect(mockTables.datara_event_pages[0].page_mode).toBe('legacy_custom');
    });
    expect(await screen.findByText(/Public rendering mode switched to Legacy Mode/i)).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Legacy Fallback Page/i })).toBeChecked();
    expect(screen.getByRole('radio', { name: /Builder-Managed Page/i })).not.toBeChecked();
    expect(screen.getByText(/Legacy Mode Active Live \(Builder Revisions Preserved\)/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Publish Changes/i })).toBeDisabled();
    expect(mockRpcSpy).not.toHaveBeenCalled();
    expect(mockTables.datara_event_page_revisions).toHaveLength(1);
    expect(mockTables.datara_event_pages[0].published_revision_id).toBe(SAMPLE_PAGE.published_revision_id);
    expect(mockTables.datara_events[0].status).toBe('published');

    // Simulate full page refresh / remounting workspace: persisted Legacy mode remains selected
    cleanup();
    render(
      <MemoryRouter initialEntries={[`/datara/admin/events/${SAMPLE_EVENT.id}/builder`]}>
        <Routes>
          <Route
            path="/datara/admin/events/:eventId/builder"
            element={<AdminEventBuilderPage role="admin" />}
          />
        </Routes>
      </MemoryRouter>
    );

    await screen.findByText(/Event Builder:/i);
    fireEvent.click(screen.getByRole('button', { name: /Revisions & Mode/i }));
    expect(screen.getByRole('radio', { name: /Legacy Fallback Page/i })).toBeChecked();
    expect(screen.getByRole('radio', { name: /Builder-Managed Page/i })).not.toBeChecked();

    // Public route while in Legacy mode falls back to Standard Event Detail (does NOT render Builder snapshot)
    cleanup();
    render(
      <MemoryRouter initialEntries={[`/datara/events/${SAMPLE_EVENT.slug}`]}>
        <Routes>
          <Route path="/datara/*" element={<DataraRoutes />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: SAMPLE_EVENT.title })).toBeInTheDocument();
    });
    expect(screen.getByText(/About This Event/i)).toBeInTheDocument();
    expect(screen.queryByText('By the Numbers')).not.toBeInTheDocument();

    // Switch back to Builder-Managed restores the preserved revision on the public route without creating new revisions
    cleanup();
    render(
      <MemoryRouter initialEntries={[`/datara/admin/events/${SAMPLE_EVENT.id}/builder`]}>
        <Routes>
          <Route
            path="/datara/admin/events/:eventId/builder"
            element={<AdminEventBuilderPage role="admin" />}
          />
        </Routes>
      </MemoryRouter>
    );

    await screen.findByText(/Event Builder:/i);
    fireEvent.click(screen.getByRole('button', { name: /Revisions & Mode/i }));
    fireEvent.click(screen.getByRole('radio', { name: /Builder-Managed Page/i }));
    expect(screen.getByRole('heading', { name: /Restore Public Page to Builder-Managed Mode\?/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Restore Builder Mode' }));

    await waitFor(() => {
      expect(mockTables.datara_event_pages[0].page_mode).toBe('builder');
    });
    expect(mockTables.datara_event_page_revisions).toHaveLength(1);
    expect(mockTables.datara_public_event_pages).toHaveLength(1);

    cleanup();
    render(
      <MemoryRouter initialEntries={[`/datara/events/${SAMPLE_EVENT.slug}`]}>
        <Routes>
          <Route path="/datara/*" element={<DataraRoutes />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('By the Numbers')).toBeInTheDocument();
    });
    expect(screen.getByText('6 Hrs')).toBeInTheDocument();
  });

  test('renders dedicated flagship custom page when page_mode is legacy_custom and Builder page when builder', async () => {
    const deptEvent = {
      id: '00000000-0000-4027-8000-000000000101',
      slug: 'department-day',
      title: 'Department Day',
      description: 'Flagship department celebration.',
      venue: 'Main Auditorium',
      status: 'published',
      is_featured: true,
    };
    const deptPageId = '22222222-2222-4222-8222-222222220101';
    const deptSnapshot = {
      schema_version: 1,
      page: { id: deptPageId, event_id: deptEvent.id, page_mode: 'builder', template_key: 'flagship', settings: {} },
      event: { id: deptEvent.id, slug: deptEvent.slug, title: deptEvent.title },
      sections: [
        {
          id: '44444444-4444-4444-8444-444444440101',
          section_type: 'hero',
          heading: 'Department Day Builder Hero Override',
          display_order: 0,
          is_visible: true,
          layout_config: {},
          section_data: {},
          items: [],
        },
      ],
    };

    mockTables.datara_events = [deptEvent];
    mockTables.datara_public_events = [deptEvent];
    mockTables.datara_event_pages = [
      {
        id: deptPageId,
        event_id: deptEvent.id,
        page_mode: 'legacy_custom',
        template_key: 'flagship',
        status: 'published',
        has_unpublished_changes: false,
        published_revision_id: '33333333-3333-4333-8333-333333330101',
      },
    ];
    mockTables.datara_public_event_pages = [];

    render(
      <MemoryRouter initialEntries={['/datara/events/department-day']}>
        <Routes>
          <Route path="/datara/*" element={<DataraRoutes />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Department Day' })).toBeInTheDocument();
    });
    expect(screen.queryByText('Department Day Builder Hero Override')).not.toBeInTheDocument();

    // Flip flagship page to Builder mode with published snapshot -> Builder renders instead of legacy page
    cleanup();
    mockTables.datara_event_pages[0].page_mode = 'builder';
    mockTables.datara_public_event_pages = [
      {
        page_id: deptPageId,
        event_id: deptEvent.id,
        event_slug: deptEvent.slug,
        event_title: deptEvent.title,
        template_key: 'flagship',
        revision_id: '33333333-3333-4333-8333-333333330101',
        revision_number: 1,
        published_at: '2026-12-14T10:00:00Z',
        snapshot: deptSnapshot,
      },
    ];

    render(
      <MemoryRouter initialEntries={['/datara/events/department-day']}>
        <Routes>
          <Route path="/datara/*" element={<DataraRoutes />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 1, name: 'Department Day Builder Hero Override' })
      ).toBeInTheDocument();
    });
  });
});

describe('External Links, Downloads & mobile overflow wrapping regressions', () => {
  test('external_links and downloads wrap long titles without truncate and sanitize URLs via safeExternalUrl', () => {
    const longUnbrokenTitle =
      'SuperLongUnbrokenShowcasePortalIdentifierThatMustWrapCleanlyInsideMobileCardsWithoutClipping';
    const longDesc =
      'https://example.com/very-long-unbroken-reference-portal-path/segment-alpha-beta-gamma-delta-epsilon';

    render(
      <MemoryRouter>
        <BuilderPageRenderer
          pageSnapshot={{
            eventSlug: 'datara-general-event-showcase',
            eventTitle: 'DATARA General Event Showcase',
            sections: [
              {
                id: 'sec-22-links',
                section_type: 'external_links',
                eyebrow: '22 · Resources',
                heading: 'External Links & Reference Portals',
                section_data: {
                  links: [
                    {
                      label: 'Track Starter Templates & Repo',
                      url: 'https://example.com/datara-showcase/starter-templates',
                      description: 'Reference starter kits and linting guidelines.',
                    },
                    {
                      label: longUnbrokenTitle,
                      url: 'https://example.com/datara-showcase/campus-map',
                      description: longDesc,
                    },
                    {
                      label: 'Blocked Unsafe Link',
                      url: `${'java'}script:alert(1)`,
                      description: 'Should be filtered out.',
                    },
                  ],
                },
              },
              {
                id: 'sec-23-downloads',
                section_type: 'downloads',
                eyebrow: '23 · Documents',
                heading: 'DATARA Showcase Official Handbook (PDF)',
                section_data: {
                  downloads: [
                    {
                      label: 'ExtremelyDetailedMobileSafetyHandbookAndTeamRubricDocumentNameWithoutTruncation',
                      url: 'https://example.com/datara-showcase/downloads/handbook.pdf',
                      description: 'Long_unbroken_download_description_token_for_wrapping_verification',
                    },
                  ],
                },
              },
            ],
          }}
        />
      </MemoryRouter>
    );

    const extRegion = screen.getByRole('region', { name: 'External Links & Reference Portals' });
    expect(extRegion).toHaveAttribute('id', 'section-sec-22-links');
    expect(extRegion).toHaveClass('scroll-mt-24', 'datara-builder-section');

    const extLinks = within(extRegion).getAllByRole('link');
    expect(extLinks).toHaveLength(2);
    expect(extLinks[0]).toHaveAttribute(
      'href',
      'https://example.com/datara-showcase/starter-templates'
    );
    expect(extLinks[0]).toHaveAttribute('target', '_blank');
    expect(extLinks[0]).toHaveAttribute('rel', 'noopener noreferrer');
    expect(extLinks[1]).toHaveAttribute('href', 'https://example.com/datara-showcase/campus-map');
    expect(extLinks[1]).toHaveClass('datara-card', 'datara-link-card');
    expect(within(extRegion).queryByText('Blocked Unsafe Link')).not.toBeInTheDocument();

    const longHeading = within(extLinks[1]).getByRole('heading', { level: 3 });
    expect(longHeading).toHaveTextContent(longUnbrokenTitle);
    expect(longHeading).not.toHaveClass('truncate');
    expect(longHeading).toHaveClass('datara-link-card-title');

    const dlRegion = screen.getByRole('region', {
      name: 'DATARA Showcase Official Handbook (PDF)',
    });
    const dlLink = within(dlRegion).getByRole('link');
    expect(dlLink).toHaveAttribute(
      'href',
      'https://example.com/datara-showcase/downloads/handbook.pdf'
    );
    expect(dlLink).toHaveAttribute('rel', 'noopener noreferrer');
    const dlHeading = within(dlLink).getByRole('heading', { level: 3 });
    expect(dlHeading).not.toHaveClass('truncate');
    expect(dlHeading).toHaveClass('datara-link-card-title');
  });

  test('BuilderPageRenderer wraps sections in the centered max-w-5xl container matching legacy flagship pages', () => {
    render(
      <MemoryRouter>
        <BuilderPageRenderer
          pageSnapshot={{
            eventSlug: 'datara-general-event-showcase',
            eventTitle: 'DATARA General Event Showcase',
            sections: [
              {
                id: 'sec-hero',
                section_type: 'hero',
                heading: 'Showcase Hero',
                section_data: {},
              },
              {
                id: 'sec-links',
                section_type: 'external_links',
                eyebrow: '22 · Resources',
                heading: 'External Links & Reference Portals',
                section_data: {
                  links: [
                    {
                      label: 'Starter Templates',
                      url: 'https://example.com/starter',
                    },
                  ],
                },
              },
            ],
          }}
        />
      </MemoryRouter>
    );

    const container = screen.getByTestId('builder-page-container');
    expect(container).toHaveClass('datara-builder-page', 'mx-auto', 'max-w-5xl', 'px-4', 'sm:px-6');
    expect(within(container).getByRole('region', { name: 'Showcase Hero' })).toBeInTheDocument();
    expect(
      within(container).getByRole('region', { name: 'External Links & Reference Portals' })
    ).toBeInTheDocument();
  });

  test('datara.css preserves max-width and margin-inline auto on .datara-builder-page plus mobile shrinking rules', () => {
    const cssPath = path.resolve(__dirname, '../styles/datara.css');
    const css = fs.readFileSync(cssPath, 'utf8');

    const builderPageRule = css.match(/\.datara-root\s+\.datara-builder-page\s*\{([^}]+)\}/);
    expect(builderPageRule).not.toBeNull();
    expect(builderPageRule[1]).toContain('box-sizing: border-box;');
    expect(builderPageRule[1]).toContain('max-width: 64rem;');
    expect(builderPageRule[1]).toContain('margin-inline: auto;');
    expect(builderPageRule[1]).toContain('min-width: 0;');
    expect(builderPageRule[1]).not.toContain('max-width: 100%;');

    expect(css).toContain('grid-template-columns: minmax(0, 1fr);');
    expect(css).toContain('grid-template-columns: repeat(2, minmax(0, 1fr));');
    expect(css).toContain('overflow-wrap: anywhere;');
    expect(css).toContain('word-break: break-word;');
    expect(css).toContain('white-space: normal;');
    expect(css).toContain('.datara-card-violet');
    expect(css).toContain('.datara-card-magenta');
    expect(css).toContain('.datara-card-yellow');
    expect(css).not.toMatch(/overflow-x\s*:\s*hidden/i);
  });
});
