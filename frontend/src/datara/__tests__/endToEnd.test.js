/* eslint-disable no-script-url -- a javascript: URL is used on purpose to prove it is not rendered */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { supabase } from '../../lib/supabaseClient';
import DataraRoutes from '../routes/DataraRoutes';
import { SERVICE_SOURCE } from '../services';

// END TO END, WITHOUT A NETWORK.
// Only the Supabase client is faked. Person 2's real dataraApi.js functions run
// on raw database-style rows (the same column names as the views), then my
// adapter, my selectors, the containers and Person 1's real pages.
// Names below are obvious test fixtures, not real DATARA content.

jest.mock('../../lib/supabaseClient', () => ({
  supabase: {
    from: jest.fn(),
    storage: { from: jest.fn() },
    functions: { invoke: jest.fn() },
  },
}));

const ROWS = {
  datara_public_events: [
    {
      id: 'e-dept', slug: 'department-day', title: 'Department Day', category: 'main_event', short_description: 'Department Day summary.',
      description: null, start_at: '2027-01-16T10:00:00+05:30', end_at: '2027-01-16T13:00:00+05:30', date_label: '16 January 2027',
      timezone: 'Asia/Kolkata', venue: 'Test Hall', registration_url: null, is_featured: true, display_order: 1, status: 'published',
      published_at: '2026-12-10T09:00:00+05:30',
    },
    {
      id: 'e-pro', slug: 'proshow', title: 'Pro Show', category: 'main_event', short_description: 'Pro Show summary.', description: null,
      start_at: '2027-01-16T14:00:00+05:30', end_at: '2027-01-16T15:30:00+05:30', date_label: '16 January 2027', timezone: 'Asia/Kolkata',
      venue: 'To Be Announced', registration_url: null, is_featured: false, display_order: 2, status: 'published', published_at: '2026-12-10T09:00:00+05:30',
    },
    {
      id: 'e-pre', slug: 'pre-events', title: 'Technical Pre-Events', category: 'pre_event', short_description: 'Pre-event series.', description: null,
      start_at: '2026-12-15T00:00:00+05:30', end_at: null, date_label: '15 December 2026 onwards', timezone: 'Asia/Kolkata', venue: 'To Be Announced',
      registration_url: null, is_featured: false, display_order: 3, status: 'published', published_at: '2026-12-10T09:00:00+05:30',
    },
  ],
  datara_public_schedules: [
    { id: 's-dept', event_id: null, title: 'Test Department Session', description: null, start_at: '2027-01-16T10:00:00+05:30', end_at: '2027-01-16T13:00:00+05:30', time_label: null, timezone: 'Asia/Kolkata', venue: 'Test Hall', speaker_or_lead: null, display_order: 1 },
    { id: 's-pro', event_id: null, title: 'Test Evening Session', description: null, start_at: '2027-01-16T14:00:00+05:30', end_at: '2027-01-16T15:30:00+05:30', time_label: null, timezone: 'Asia/Kolkata', venue: 'To Be Announced', speaker_or_lead: null, display_order: 2 },
    { id: 's-undated', event_id: null, title: 'Test Undated Session', description: null, start_at: null, end_at: null, time_label: 'To Be Announced', timezone: 'Asia/Kolkata', venue: null, speaker_or_lead: null, display_order: 3 },
  ],
  datara_public_announcements: [
    { id: 'a-old', event_id: null, title: 'Test Older Notice', slug: null, summary: 'Older summary', body: 'Older body', category: 'general', media_bucket: null, media_path: null, media_alt: null, attachment_bucket: null, attachment_path: null, external_link: null, is_pinned: false, published_at: '2026-12-01T10:00:00+05:30', expires_at: null },
    { id: 'a-pin', event_id: null, title: 'Test Pinned Notice', slug: null, summary: 'Pinned summary', body: 'Pinned body', category: 'important', media_bucket: null, media_path: null, media_alt: null, attachment_bucket: null, attachment_path: null, external_link: 'https://example.com/read', is_pinned: true, published_at: '2026-11-01T10:00:00+05:30', expires_at: null },
    { id: 'a-new', event_id: null, title: 'Test Newest Notice', slug: null, summary: 'Newest summary', body: 'Newest body', category: 'general', media_bucket: null, media_path: null, media_alt: null, attachment_bucket: null, attachment_path: null, external_link: null, is_pinned: false, published_at: '2026-12-09T10:00:00+05:30', expires_at: null },
  ],
  datara_public_partners: [
    { id: 'p-2', name: 'Test Partner Two', partner_type: 'partner', tier: null, logo_bucket: null, logo_path: null, logo_external_url: 'https://example.com/two.png', logo_alt: 'Two logo', website_url: 'https://example.com/two', description: null, display_order: 2 },
    { id: 'p-1', name: 'Test Partner One', partner_type: 'sponsor', tier: 'Gold', logo_bucket: null, logo_path: null, logo_external_url: 'https://example.com/one.png', logo_alt: 'One logo', website_url: 'javascript:alert(1)', description: null, display_order: 1 },
  ],
  datara_public_gallery: [
    { id: 'g-1', event_id: null, title: 'Test Photo One', caption: 'First caption', alt_text: 'Alt for photo one', media_type: 'image', album_or_category: null, media_bucket: null, media_path: null, external_media_url: 'https://example.com/one.jpg', thumbnail_bucket: null, thumbnail_path: null, mime_type: 'image/jpeg', file_size_bytes: null, width: null, height: null, duration_seconds: null, is_featured: false, display_order: 1 },
    { id: 'g-v', event_id: null, title: 'Test Video', caption: null, alt_text: 'A video', media_type: 'video', album_or_category: null, media_bucket: null, media_path: null, external_media_url: 'https://example.com/v.mp4', thumbnail_bucket: null, thumbnail_path: null, mime_type: 'video/mp4', file_size_bytes: null, width: null, height: null, duration_seconds: 5, is_featured: false, display_order: 2 },
    { id: 'g-2', event_id: null, title: 'Test Photo Two', caption: null, alt_text: 'Alt for photo two', media_type: 'image', album_or_category: null, media_bucket: null, media_path: null, external_media_url: 'https://example.com/two.jpg', thumbnail_bucket: null, thumbnail_path: null, mime_type: 'image/jpeg', file_size_bytes: null, width: null, height: null, duration_seconds: null, is_featured: false, display_order: 3 },
  ],
};

// A query chain that accepts any builder call and resolves to the rows for the view.
function chainFor(view) {
  const result = { data: ROWS[view] || [], error: null };
  const handler = {
    get(_target, prop) {
      if (prop === 'then') return (ok, bad) => Promise.resolve(result).then(ok, bad);
      return () => new Proxy({}, handler);
    },
  };
  return new Proxy({}, handler);
}

const NOW = new Date('2027-01-01T06:30:00Z'); // 12:00 IST, 15 days before Main Day

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(NOW);
  window.sessionStorage.clear();
  window.scrollTo = jest.fn();
  supabase.from.mockReset();
  supabase.from.mockImplementation((view) => chainFor(view));
  supabase.storage.from.mockReset();
  supabase.functions.invoke.mockReset();
});
afterEach(() => jest.useRealTimers());

async function visit(path) {
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/datara/*" element={<DataraRoutes />} />
      </Routes>
    </MemoryRouter>
  );
  for (let i = 0; i < 12; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await act(async () => { await Promise.resolve(); });
  }
  return view;
}

test('the real service is selected when Supabase is configured', () => {
  expect(SERVICE_SOURCE).toBe('supabase');
});

describe('public pages show database rows', () => {
  test('schedule: grouped by IST date, times in IST, undated session last', async () => {
    await visit('/datara/schedule');
    expect(supabase.from).toHaveBeenCalledWith('datara_public_schedules');
    expect(screen.getByText('Test Department Session')).toBeInTheDocument();
    expect(screen.getByText(/10:00 AM/)).toBeInTheDocument();
    expect(screen.getByText(/2:00 PM/)).toBeInTheDocument();
    const dates = screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'));
    expect(dates).toEqual(['Saturday, 16 January 2027', 'Date to be announced']);
    expect(screen.getByText('Test Undated Session')).toBeInTheDocument();
  });

  test('schedule: "To Be Announced" venues are not shown as real places', async () => {
    await visit('/datara/schedule');
    expect(screen.getByText('Test Hall')).toBeInTheDocument();
    expect(screen.queryByText('To Be Announced')).toBeNull();
  });

  test('announcements: pinned first, then newest first, using the short summary', async () => {
    await visit('/datara/announcements');
    expect(supabase.from).toHaveBeenCalledWith('datara_public_announcements');
    const titles = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent.trim());
    expect(titles.slice(0, 3)).toEqual(['Test Pinned Notice', 'Test Newest Notice', 'Test Older Notice']);
    expect(screen.getByText('Pinned summary')).toBeInTheDocument();
    expect(screen.queryByText('Pinned body')).toBeNull();
  });

  test('partners: in display order, an unsafe website link is not rendered', async () => {
    await visit('/datara/partners');
    expect(supabase.from).toHaveBeenCalledWith('datara_public_partners');
    const names = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent.trim());
    expect(names.slice(0, 2)).toEqual(['Test Partner One', 'Test Partner Two']);
    expect(screen.getAllByText('Visit Website')).toHaveLength(1); // only partner two has a safe link
  });

  test('gallery: images only, and the lightbox opens with the real alt text', async () => {
    await visit('/datara/gallery');
    expect(supabase.from).toHaveBeenCalledWith('datara_public_gallery');
    expect(screen.getAllByRole('button', { name: /Open image/ })).toHaveLength(2); // the video is left out
    expect(screen.queryByAltText('A video')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Open image: Alt for photo one' }));
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-label', 'Image viewer: Alt for photo one');
    fireEvent.keyDown(document, { key: 'ArrowRight' });
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-label', 'Image viewer: Alt for photo two');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('Pro Show: calendar link starts at 2:00 PM IST', async () => {
    await visit('/datara/events/proshow');
    const href = screen.getByRole('link', { name: 'Google Calendar' }).getAttribute('href');
    const url = new URL(href);
    expect(url.searchParams.get('dates')).toBe('20270116T140000/20270116T153000');
    expect(url.searchParams.has('location')).toBe(false); // venue was "To Be Announced"
  });

  test('event cards: computed status, and an open-ended event reads TBD', async () => {
    await visit('/datara/events');
    expect(supabase.from).toHaveBeenCalledWith('datara_public_events');
    expect(screen.getAllByText('Upcoming').length).toBeGreaterThan(0); // Department Day
    expect(screen.getAllByText('TBD').length).toBeGreaterThan(0); // pre-events: started, no end
  });

  test('a failing view shows an error with a retry, not a blank page', async () => {
    supabase.from.mockImplementation((view) => {
      if (view !== 'datara_public_schedules') return chainFor(view);
      const result = { data: null, error: { message: 'permission denied', code: '42501' } };
      const handler = { get: (_t, prop) => (prop === 'then' ? (ok, bad) => Promise.resolve(result).then(ok, bad) : () => new Proxy({}, handler)) };
      return new Proxy({}, handler);
    });
    await visit('/datara/schedule');
    expect(screen.getByRole('alert')).toHaveTextContent('Unable to load the schedule');
    expect(screen.getByRole('button', { name: 'Try Again' })).toBeInTheDocument();
  });
});

describe('enquiry forms reach the Edge Function', () => {
  // The Contact page has two forms with similar labels, so each field is found by its own id.
  // eslint-disable-next-line testing-library/no-node-access -- two forms share label text, so the unique input id is the reliable handle
  const field = (id) => document.getElementById(id);
  const type = (id, value) => fireEvent.change(field(id), { target: { value } });
  const press = async (name) => {
    act(() => { jest.setSystemTime(new Date(Date.now() + 10000)); });
    fireEvent.click(screen.getByRole('button', { name }));
    for (let i = 0; i < 12; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await act(async () => { await Promise.resolve(); });
    }
  };
  const fillContact = () => {
    type('contact-name', 'Test User');
    type('contact-email', 'Test@Example.com');
    type('contact-subject', 'General enquiry');
    type('contact-message', 'This is a long enough message.');
  };

  test('a contact enquiry is sent as the Edge Function expects, and success is shown', async () => {
    supabase.functions.invoke.mockResolvedValue({ data: { accepted: true, message: 'Thanks' }, error: null });
    await visit('/datara/contact');
    fillContact();
    await press('Send Enquiry');
    expect(supabase.functions.invoke).toHaveBeenCalledTimes(1);
    const [fn, options] = supabase.functions.invoke.mock.calls[0];
    expect(fn).toBe('submit-datara-enquiry');
    expect(options.body).toMatchObject({
      enquiry_type: 'contact', name: 'Test User', email: 'test@example.com', subject: 'General enquiry',
      message: 'This is a long enough message.', source_page: '/datara/contact',
    });
    expect(screen.getByText('Thank you. Your message has been sent.')).toBeInTheDocument();
    expect(screen.queryByText(/Backend integration is pending/)).toBeNull();
  });

  test('a sponsorship enquiry maps the organisation field', async () => {
    supabase.functions.invoke.mockResolvedValue({ data: { accepted: true }, error: null });
    await visit('/datara/contact');
    type('sponsor-name', 'Test Person');
    type('sponsor-org', 'Test Org');
    type('sponsor-email', 'test@example.com');
    type('sponsor-message', 'We would like to discuss sponsorship.');
    await press('Submit Sponsorship Enquiry');
    const [, options] = supabase.functions.invoke.mock.calls[0];
    expect(options.body).toMatchObject({
      enquiry_type: 'sponsorship', name: 'Test Person', organization_name: 'Test Org', email: 'test@example.com',
      message: 'We would like to discuss sponsorship.', source_page: '/datara/contact',
    });
    expect(screen.getByText('Thank you. Your enquiry has been sent.')).toBeInTheDocument();
  });

  test('the hidden honeypot value is never sent', async () => {
    supabase.functions.invoke.mockResolvedValue({ data: { accepted: true }, error: null });
    await visit('/datara/contact');
    fillContact();
    await press('Send Enquiry');
    expect(supabase.functions.invoke.mock.calls[0][1].body.website).toBe('');
  });

  test('a rate-limited response (429) shows a clear message and no success', async () => {
    supabase.functions.invoke.mockResolvedValue({
      data: null,
      error: { name: 'FunctionsHttpError', message: 'limited', context: { status: 429, json: async () => ({ code: 'RATE_LIMITED' }) } },
    });
    await visit('/datara/contact');
    fillContact();
    await press('Send Enquiry');
    expect(screen.getByText(/Too many enquiries have been sent recently/)).toBeInTheDocument();
    expect(screen.queryByText('Thank you. Your message has been sent.')).toBeNull();
  });

  test('a server validation error (400) appears on the matching field', async () => {
    supabase.functions.invoke.mockResolvedValue({
      data: null,
      error: {
        name: 'FunctionsHttpError', message: 'bad',
        context: { status: 400, json: async () => ({ code: 'VALIDATION_ERROR', fieldErrors: { email: 'Please provide a valid email address.' } }) },
      },
    });
    await visit('/datara/contact');
    fillContact();
    await press('Send Enquiry');
    expect(screen.getByText('Please provide a valid email address.')).toBeInTheDocument();
    expect(screen.queryByText('Thank you. Your message has been sent.')).toBeNull();
  });

  test('an unreachable service shows an error and never a success message', async () => {
    supabase.functions.invoke.mockResolvedValue({ data: null, error: { name: 'FunctionsFetchError', message: 'Failed to fetch' } });
    await visit('/datara/contact');
    fillContact();
    await press('Send Enquiry');
    expect(screen.queryByText('Thank you. Your message has been sent.')).toBeNull();
    expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
  });
});
