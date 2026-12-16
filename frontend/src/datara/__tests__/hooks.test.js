import { act, renderHook, waitFor } from '@testing-library/react';
import { useAnnouncements, useEvents, useGallery, usePartners, useSchedule } from '../hooks/useDataraData';
import { useAsyncResource } from '../hooks/useAsyncResource';
import { useNow } from '../hooks/useNow';

// The services module is replaced so each test controls what "the backend" returns.
jest.mock('../services', () => ({
  getEvents: jest.fn(),
  getSchedules: jest.fn(),
  getAnnouncements: jest.fn(),
  getPartners: jest.fn(),
  getGallery: jest.fn(),
}));
const service = require('../services');

beforeEach(() => {
  Object.values(service).forEach((fn) => fn.mockReset());
});

describe('useAsyncResource', () => {
  test('loading, then ready', async () => {
    const loader = jest.fn().mockResolvedValue([1, 2]);
    const { result } = renderHook(() => useAsyncResource(loader));
    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.data).toEqual([1, 2]);
    expect(result.current.error).toBeNull();
  });

  test('error state, then reload recovers', async () => {
    const loader = jest.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce(['ok']);
    const { result } = renderHook(() => useAsyncResource(loader));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.error.message).toBe('boom');
    expect(result.current.data).toBeNull();

    act(() => { result.current.reload(); });
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.data).toEqual(['ok']);
  });

  test('a synchronous throw in the loader becomes an error state', async () => {
    const loader = () => { throw new Error('sync boom'); };
    const { result } = renderHook(() => useAsyncResource(loader));
    await waitFor(() => expect(result.current.status).toBe('error'));
  });

  test('a slow stale response cannot overwrite a newer one', async () => {
    let resolveFirst;
    const loader = jest
      .fn()
      .mockImplementationOnce(() => new Promise((r) => { resolveFirst = r; }))
      .mockResolvedValueOnce('new');
    const { result } = renderHook(() => useAsyncResource(loader));

    act(() => { result.current.reload(); });
    await waitFor(() => expect(result.current.data).toBe('new'));

    await act(async () => { resolveFirst('stale'); });
    expect(result.current.data).toBe('new');
  });

  test('does not update state after unmount', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    let resolve;
    const loader = jest.fn(() => new Promise((r) => { resolve = r; }));
    const { unmount } = renderHook(() => useAsyncResource(loader));
    // The loader starts one microtask after mount. Wait for it, then unmount
    // while the request is still pending.
    await waitFor(() => expect(resolve).toBeDefined());
    unmount();
    await act(async () => { resolve('late'); });
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe('useNow', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('refreshes on the interval and cleans up', () => {
    jest.setSystemTime(new Date('2027-01-16T00:00:00Z'));
    const { result, unmount } = renderHook(() => useNow(1000));
    const first = result.current.getTime();
    act(() => { jest.advanceTimersByTime(1000); });
    expect(result.current.getTime()).toBe(first + 1000);
    unmount();
    expect(jest.getTimerCount()).toBe(0);
  });
});

describe('data hooks apply visibility rules', () => {
  test('useEvents hides unpublished events and returns computed timing', async () => {
    service.getEvents.mockResolvedValue([
      { id: '1', title: 'Shown', status: 'published', start_date: '2099-01-01', end_date: '2099-01-01' },
      { id: '2', title: 'Hidden', status: 'draft', start_date: '2099-01-01', end_date: '2099-01-01' },
    ]);
    const { result } = renderHook(() => useEvents());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.events.map((e) => e.title)).toEqual(['Shown']);
    expect(result.current.events[0].timingLabel).toBe('Upcoming');
  });

  test('useSchedule exposes the empty state when nothing is published', async () => {
    service.getSchedules.mockResolvedValue([
      { id: 's', event_id: 'e', title: 'Draft only', status: 'draft', start_datetime: '2099-01-01T10:00:00+05:30' },
    ]);
    const { result } = renderHook(() => useSchedule());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.isEmpty).toBe(true);
    expect(result.current.emptyMessage).toBe('Schedule will be announced soon');
  });

  test('useSchedule is empty (not crashing) before data arrives and on error', async () => {
    service.getSchedules.mockRejectedValue(new Error('down'));
    const { result } = renderHook(() => useSchedule());
    expect(result.current.isEmpty).toBe(true);
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.isEmpty).toBe(true);
    expect(result.current.error.message).toBe('down');
  });

  test('useSchedule filters by event id', async () => {
    service.getSchedules.mockResolvedValue([
      { id: 'a', event_id: 'e1', title: 'A', status: 'published', start_datetime: '2099-01-01T10:00:00+05:30' },
      { id: 'b', event_id: 'e2', title: 'B', status: 'published', start_datetime: '2099-01-01T11:00:00+05:30' },
    ]);
    const { result } = renderHook(() => useSchedule({ eventId: 'e2' }));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.groups[0].items.map((i) => i.id)).toEqual(['b']);
  });

  test('useAnnouncements: published only, pinned first', async () => {
    service.getAnnouncements.mockResolvedValue([
      { id: '1', title: 'Normal', status: 'published', pinned: false, published_at: '2020-01-02T00:00:00Z' },
      { id: '2', title: 'Pinned', status: 'published', pinned: true, published_at: '2020-01-01T00:00:00Z' },
      { id: '3', title: 'Draft', status: 'draft', pinned: true, published_at: '2020-01-03T00:00:00Z' },
      { id: '4', title: 'Scheduled', status: 'scheduled', pinned: false, published_at: '2020-01-04T00:00:00Z' },
      { id: '5', title: 'Archived', status: 'archived', pinned: false, published_at: '2020-01-05T00:00:00Z' },
    ]);
    const { result } = renderHook(() => useAnnouncements());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.announcements.map((a) => a.title)).toEqual(['Pinned', 'Normal']);
  });

  test('usePartners: published only, display order', async () => {
    service.getPartners.mockResolvedValue([
      { id: 'b', name: 'B', status: 'published', display_order: 2 },
      { id: 'x', name: 'X', status: 'draft', display_order: 0 },
      { id: 'a', name: 'A', status: 'published', display_order: 1 },
    ]);
    const { result } = renderHook(() => usePartners());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.partners.map((p) => p.name)).toEqual(['A', 'B']);
  });

  test('useGallery: published only, with alt text', async () => {
    service.getGallery.mockResolvedValue([
      { id: 'a', image_url: 'https://example.com/a.jpg', alt_text: 'Alt A', status: 'published', display_order: 1 },
      { id: 'b', image_url: 'https://example.com/b.jpg', alt_text: 'Alt B', status: 'draft', display_order: 0 },
    ]);
    const { result } = renderHook(() => useGallery());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.images.map((i) => i.alt)).toEqual(['Alt A']);
  });

  test('hooks return empty lists when the backend returns nothing usable', async () => {
    service.getPartners.mockResolvedValue(null);
    const { result } = renderHook(() => usePartners());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.partners).toEqual([]);
  });
});
