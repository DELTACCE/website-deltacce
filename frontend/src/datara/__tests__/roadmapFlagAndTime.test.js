import fs from 'fs';
import path from 'path';
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { supabase } from '../../lib/supabaseClient';
import { getPublicEvents, getPublicEventBySlug } from '../../services/dataraApi';
import { createAdminEvent, updateAdminEvent, listAdminEvents } from '../../services/dataraAdminApi';
import { getEvents as getApiEvents } from '../services/api/apiService';
import { getEvents as getMockEvents } from '../services/mock/mockService';
import { MOCK_EVENTS } from '../services/mock/mockData';
import { selectEvents } from '../selectors/events';
import AdminContentForm from '../admin/components/AdminContentForm';
import { CONTENT_ENTITIES } from '../admin/config/contentEntities';

jest.mock('../../lib/supabaseClient', () => ({
  supabase: {
    from: jest.fn(),
    auth: {
      getSession: jest.fn(),
      getUser: jest.fn(),
    },
    storage: { from: jest.fn() },
    functions: { invoke: jest.fn() },
  },
}));

function buildSelectChain(result) {
  const handler = {
    get(_target, prop) {
      if (prop === 'then') return (ok, bad) => Promise.resolve(result).then(ok, bad);
      if (prop === 'maybeSingle' && Array.isArray(result?.data)) {
        return () => Promise.resolve({ data: result.data[0] || null, error: result.error });
      }
      return () => new Proxy({}, handler);
    },
  };
  return new Proxy({}, handler);
}

const SAMPLE_DB_ROW = {
  id: '00000000-0000-4027-8000-000000000199',
  slug: 'sample-workshop',
  title: 'Sample Workshop',
  subtitle: null,
  category: 'general',
  short_description: 'Workshop summary',
  description: 'Full workshop description',
  additional_details: null,
  poster_bucket: null,
  poster_path: null,
  poster_external_url: null,
  poster_alt: null,
  landscape_banner_bucket: null,
  landscape_banner_path: null,
  landscape_banner_external_url: null,
  landscape_banner_alt: null,
  portrait_banner_bucket: null,
  portrait_banner_path: null,
  portrait_banner_external_url: null,
  portrait_banner_alt: null,
  start_at: '2027-01-16T09:30:00+05:30',
  end_at: '2027-01-16T17:30:00+05:30',
  date_label: '16 January 2027',
  timezone: 'Asia/Kolkata',
  venue: 'Seminar Hall',
  eligibility: null,
  registration_url: null,
  is_featured: false,
  show_in_roadmap: false,
  display_order: 5,
  status: 'published',
  published_at: '2026-12-10T09:00:00+05:30',
};

describe('AdminContentForm show_in_roadmap checkbox', () => {
  beforeAll(() => {
    if (typeof Element.prototype.scrollTo !== 'function') {
      Element.prototype.scrollTo = jest.fn();
    }
  });

  const buildEventEntity = (apiOverrides = {}) => ({
    ...CONTENT_ENTITIES.events,
    api: {
      ...CONTENT_ENTITIES.events.api,
      ...apiOverrides,
    },
  });

  test('renders checked by default when creating an event and submits show_in_roadmap=true or false', async () => {
    const createMock = jest.fn(async (payload) => ({
      data: { id: 'new-1', ...payload },
      error: null,
    }));
    const onSaved = jest.fn();

    render(
      <AdminContentForm
        entityConfig={buildEventEntity({ create: createMock })}
        role="admin"
        onSaved={onSaved}
      />
    );

    const checkbox = screen.getByLabelText(/Show in Festival Roadmap \(home page\)/i);
    expect(checkbox).toBeChecked();
    expect(checkbox).toBeEnabled();
    expect(
      screen.getByText(/Only shown when the event is published and has a date\./i)
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^Title/i), { target: { value: 'Roadmap Event' } });
    fireEvent.change(screen.getByLabelText(/^URL Slug/i), { target: { value: 'roadmap-event' } });
    fireEvent.click(screen.getByRole('button', { name: /Create Event/i }));

    await waitFor(() => {
      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Roadmap Event',
          slug: 'roadmap-event',
          show_in_roadmap: true,
        })
      );
    });

    fireEvent.click(checkbox);
    expect(checkbox).not.toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: /Create Event/i }));

    await waitFor(() => {
      expect(createMock).toHaveBeenLastCalledWith(
        expect.objectContaining({
          show_in_roadmap: false,
        })
      );
    });
  });

  test('reflects saved show_in_roadmap value when editing and saves toggled value', async () => {
    const updateMock = jest.fn(async (id, payload) => ({
      data: { id, ...payload },
      error: null,
    }));

    render(
      <AdminContentForm
        entityConfig={buildEventEntity({ update: updateMock })}
        record={{
          id: 'evt-edit-1',
          title: 'Existing Event',
          slug: 'existing-event',
          category: 'general',
          timezone: 'Asia/Kolkata',
          status: 'draft',
          is_featured: false,
          show_in_roadmap: false,
        }}
        role="editor"
      />
    );

    const checkbox = screen.getByLabelText(/Show in Festival Roadmap \(home page\)/i);
    expect(checkbox).not.toBeChecked();
    expect(checkbox).toBeEnabled();

    fireEvent.click(checkbox);
    expect(checkbox).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));

    await waitFor(() => {
      expect(updateMock).toHaveBeenCalledWith(
        'evt-edit-1',
        expect.objectContaining({ show_in_roadmap: true })
      );
    });
  });

  test('disables checkbox identically to other fields when editor views a published event', () => {
    render(
      <AdminContentForm
        entityConfig={buildEventEntity()}
        record={{
          id: 'evt-locked-1',
          title: 'Locked Published Event',
          slug: 'locked-published-event',
          category: 'general',
          timezone: 'Asia/Kolkata',
          status: 'published',
          show_in_roadmap: true,
        }}
        role="editor"
      />
    );

    const checkbox = screen.getByLabelText(/Show in Festival Roadmap \(home page\)/i);
    expect(checkbox).toBeChecked();
    expect(checkbox).toBeDisabled();
    expect(screen.getByLabelText(/^Title/i)).toBeDisabled();
  });
});

describe('API and mock show_in_roadmap parity', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    supabase.auth.getSession.mockResolvedValue({
      data: { session: { access_token: 'token-123' } },
      error: null,
    });
    supabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'admin-user-1' } },
      error: null,
    });
  });

  test('dataraApi reads show_in_roadmap in list and detail queries and defaults missing to true', async () => {
    const selectMock = jest.fn(() => buildSelectChain({ data: [SAMPLE_DB_ROW], error: null }));
    supabase.from.mockImplementation(() => ({ select: selectMock }));

    const listRes = await getPublicEvents();
    expect(listRes.error).toBeNull();
    expect(selectMock).toHaveBeenCalledWith(expect.stringContaining('show_in_roadmap'));
    expect(listRes.data[0].showInRoadmap).toBe(false);

    const detailRes = await getPublicEventBySlug('sample-workshop');
    expect(detailRes.error).toBeNull();
    expect(detailRes.data.showInRoadmap).toBe(false);

    const missingColChain = buildSelectChain({
      data: [{ ...SAMPLE_DB_ROW, show_in_roadmap: undefined }],
      error: null,
    });
    supabase.from.mockImplementation(() => missingColChain);
    const missingRes = await getPublicEvents();
    expect(missingRes.data[0].showInRoadmap).toBe(true);
  });

  test('dataraAdminApi reads and writes show_in_roadmap cleanly', async () => {
    const insertedPayloads = [];
    const updatedPayloads = [];

    supabase.from.mockImplementation(() => ({
      select: jest.fn(() => buildSelectChain({ data: [SAMPLE_DB_ROW], error: null })),
      insert: jest.fn((payload) => {
        insertedPayloads.push(payload);
        return buildSelectChain({ data: { id: 'created-1', ...payload }, error: null });
      }),
      update: jest.fn((payload) => {
        updatedPayloads.push(payload);
        return buildSelectChain({ data: { id: 'updated-1', ...payload }, error: null });
      }),
    }));

    const listRes = await listAdminEvents();
    expect(listRes.error).toBeNull();
    expect(listRes.data[0].show_in_roadmap).toBe(false);

    const createRes = await createAdminEvent({
      title: 'Created Event',
      slug: 'created-event',
      showInRoadmap: false,
    });
    expect(createRes.error).toBeNull();
    expect(insertedPayloads[0].show_in_roadmap).toBe(false);

    const updateRes = await updateAdminEvent(
      '00000000-0000-4027-8000-000000000199',
      { show_in_roadmap: true }
    );
    expect(updateRes.error).toBeNull();
    expect(updatedPayloads[0].show_in_roadmap).toBe(true);
  });

  test('apiService and mockService expose show_in_roadmap and selectEvents yields matching camelCase flag', async () => {
    expect(MOCK_EVENTS.some((ev) => ev.show_in_roadmap === false)).toBe(true);
    expect(MOCK_EVENTS.some((ev) => ev.show_in_roadmap === true)).toBe(true);

    supabase.from.mockImplementation(() =>
      buildSelectChain({
        data: [
          SAMPLE_DB_ROW,
          { ...SAMPLE_DB_ROW, id: 'e2', slug: 'roadmap-on', show_in_roadmap: true },
        ],
        error: null,
      })
    );

    const apiEvents = await getApiEvents();
    const mockEvents = await getMockEvents();

    expect(apiEvents.map((e) => e.show_in_roadmap)).toEqual([false, true]);
    expect(mockEvents.every((e) => typeof e.show_in_roadmap === 'boolean')).toBe(true);

    const [selectedApi] = selectEvents(apiEvents);
    const [selectedMock] = selectEvents(mockEvents);
    expect(selectedApi.show_in_roadmap).toBe(false);
    expect(selectedApi.showInRoadmap).toBe(false);
    expect(typeof selectedMock.show_in_roadmap).toBe('boolean');
    expect(typeof selectedMock.showInRoadmap).toBe('boolean');
  });
});

describe('show_in_roadmap database migration safety checks', () => {
  test('new migration is additive, safe, and free of destructive statements', () => {
    const migrationsDir = path.resolve(__dirname, '../../../../supabase/migrations');
    const files = fs.readdirSync(migrationsDir).filter((name) => name.endsWith('.sql')).sort();
    const targetName = '20261216124000_datara_events_show_in_roadmap.sql';

    expect(files).toContain(targetName);
    expect(files[files.length - 1]).toBe(targetName);

    const sql = fs.readFileSync(path.join(migrationsDir, targetName), 'utf8');
    expect(sql).toMatch(/ADD COLUMN IF NOT EXISTS\s+show_in_roadmap\s+BOOLEAN\s+NOT NULL\s+DEFAULT\s+true/i);
    expect(sql).toMatch(/CREATE OR REPLACE VIEW public\.datara_public_events/i);
    expect(sql).toMatch(/WITH\s*\(\s*security_barrier\s*=\s*true\s*\)/i);

    expect(sql).not.toMatch(/\bDROP\b/i);
    expect(sql).not.toMatch(/\bTRUNCATE\b/i);
    expect(sql).not.toMatch(/\bDELETE\b/i);
    expect(sql).not.toMatch(/\bUPDATE\b[\s\S]*\bSET\b/i);
    expect(sql).not.toMatch(/ALTER COLUMN[\s\S]*\bTYPE\b/i);
  });
});
