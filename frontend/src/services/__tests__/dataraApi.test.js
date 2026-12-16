import { getPublicEventBySlug, getPublicEvents } from '../dataraApi';
import { supabase } from '../../lib/supabaseClient';

jest.mock('../../lib/supabaseClient', () => ({
  supabase: {
    from: jest.fn(),
    storage: {
      from: jest.fn(),
    },
  },
}));

function buildPublicEventsQueryChain(resolvedResult) {
  const chain = {
    select: jest.fn(() => chain),
    order: jest.fn(() => chain),
    eq: jest.fn(() => chain),
    maybeSingle: jest.fn(async () => resolvedResult),
    then: (onFulfilled, onRejected) =>
      Promise.resolve(resolvedResult).then(onFulfilled, onRejected),
  };
  return chain;
}

describe('dataraApi event status normalization', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('preserves raw startAt and null endAt for pre-events without injecting computed Upcoming status', async () => {
    const chain = buildPublicEventsQueryChain({
      data: [
        {
          id: '00000000-0000-4027-8000-000000000104',
          slug: 'pre-events',
          title: 'Technical Pre-Events',
          subtitle: "The Build-Up to DATARA '27.",
          category: 'pre_event',
          short_description: 'Pre-event series.',
          description: null,
          poster_bucket: null,
          poster_path: null,
          poster_external_url: null,
          poster_alt: null,
          start_at: '2026-12-15T00:00:00+05:30',
          end_at: null,
          date_label: '15 December 2026 onwards',
          timezone: 'Asia/Kolkata',
          venue: 'To Be Announced',
          eligibility: null,
          registration_url: null,
          is_featured: true,
          display_order: 4,
          status: 'published',
          published_at: '2026-12-10T09:00:00+05:30',
        },
        {
          id: '00000000-0000-4027-8000-000000000109',
          slug: 'seed-test-event-scheduled-due',
          title: 'SEED TEST EVENT — Scheduled Due',
          subtitle: null,
          category: 'general',
          short_description: null,
          description: null,
          poster_bucket: null,
          poster_path: null,
          poster_external_url: null,
          poster_alt: null,
          start_at: null,
          end_at: null,
          date_label: null,
          timezone: null,
          venue: null,
          eligibility: null,
          registration_url: null,
          is_featured: false,
          display_order: 94,
          status: 'scheduled',
          published_at: '2026-12-12T10:00:00Z',
        },
      ],
      error: null,
    });
    supabase.from.mockReturnValue(chain);

    const { data, error } = await getPublicEvents();

    expect(error).toBeNull();
    expect(supabase.from).toHaveBeenCalledWith('datara_public_events');
    expect(data).toHaveLength(2);

    const preEvents = data[0];
    expect(preEvents.slug).toBe('pre-events');
    expect(preEvents.startAt).toBe('2026-12-15T00:00:00+05:30');
    expect(preEvents.endAt).toBeNull();
    expect(preEvents.date).toBe('15 December 2026 onwards');
    expect(preEvents.timezone).toBe('Asia/Kolkata');
    expect(preEvents.publishStatus).toBe('published');
    expect('status' in preEvents).toBe(false);
    expect(preEvents.status).toBeUndefined();

    const scheduledDue = data[1];
    expect(scheduledDue.publishStatus).toBe('scheduled');
    expect(scheduledDue.publishedAt).toBe('2026-12-12T10:00:00Z');
    expect('status' in scheduledDue).toBe(false);
  });

  test('getPublicEventBySlug returns timed event timestamps without computed status', async () => {
    const chain = buildPublicEventsQueryChain({
      data: {
        id: '00000000-0000-4027-8000-000000000101',
        slug: 'department-day',
        title: 'Department Day',
        category: 'main_event',
        start_at: '2027-01-16T10:00:00+05:30',
        end_at: '2027-01-16T13:00:00+05:30',
        date_label: '16 January 2027',
        timezone: 'Asia/Kolkata',
        status: 'published',
        published_at: '2026-12-10T09:00:00+05:30',
      },
      error: null,
    });
    supabase.from.mockReturnValue(chain);

    const { data, error } = await getPublicEventBySlug('department-day');

    expect(error).toBeNull();
    expect(data.startAt).toBe('2027-01-16T10:00:00+05:30');
    expect(data.endAt).toBe('2027-01-16T13:00:00+05:30');
    expect(data.timezone).toBe('Asia/Kolkata');
    expect(data.publishStatus).toBe('published');
    expect('status' in data).toBe(false);
    expect(data.status).toBeUndefined();
  });
});
