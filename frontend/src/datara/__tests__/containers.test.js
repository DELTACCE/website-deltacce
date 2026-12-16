/* eslint-disable no-script-url -- a javascript: URL is used on purpose to prove it is rejected */
import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

// Person 1's buttons use react-router-dom. Jest 27 (Create React App) cannot
// load react-router-dom v7, so it is replaced here. This is only for tests.
jest.mock('react-router-dom', () => {
  const React = require('react');
  return {
    Link: ({ to, children, ...rest }) => React.createElement('a', { href: to, ...rest }, children),
  };
});

jest.mock('../services', () => ({
  getEvents: jest.fn(),
  getSchedules: jest.fn(),
  getAnnouncements: jest.fn(),
  getPartners: jest.fn(),
  getGallery: jest.fn(),
  submitEnquiry: jest.fn(),
}));
const service = require('../services');

const {
  ScheduleContainer,
  AnnouncementsContainer,
  PartnersContainer,
  GalleryContainer,
  CountdownContainer,
  EventStatusBadge,
  AddToCalendar,
  ContactFormContainer,
  SponsorshipFormContainer,
} = require('../integration');
const { selectEvents } = require('../selectors/events');

beforeEach(() => {
  Object.values(service).forEach((fn) => fn.mockReset());
  window.sessionStorage.clear();
});

describe('ScheduleContainer', () => {
  test('shows a loading state, then published sessions in IST', async () => {
    service.getSchedules.mockResolvedValue([
      { id: 'a', event_id: 'e', title: 'Test Session', status: 'published', start_datetime: '2027-01-16T10:00:00+05:30', end_datetime: '2027-01-16T13:00:00+05:30', venue: 'Test Hall' },
      { id: 'b', event_id: 'e', title: 'Hidden Draft', status: 'draft', start_datetime: '2027-01-16T11:00:00+05:30', end_datetime: null },
    ]);
    render(<ScheduleContainer />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading schedule');
    expect(await screen.findByText('Test Session')).toBeInTheDocument();
    expect(screen.getByText(/10:00 AM/)).toBeInTheDocument();
    expect(screen.getByText('Test Hall')).toBeInTheDocument();
    expect(screen.getByText('Saturday, 16 January 2027')).toBeInTheDocument();
    expect(screen.queryByText('Hidden Draft')).toBeNull();
  });

  test('shows the empty message when nothing is published', async () => {
    service.getSchedules.mockResolvedValue([{ id: 'a', title: 'Draft', status: 'draft', start_datetime: '2027-01-16T10:00:00+05:30' }]);
    render(<ScheduleContainer />);
    expect(await screen.findByText('Schedule will be announced soon')).toBeInTheDocument();
  });

  test('shows an error with a working retry', async () => {
    service.getSchedules.mockRejectedValueOnce(new Error('down'));
    render(<ScheduleContainer />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load the schedule');

    service.getSchedules.mockResolvedValueOnce([
      { id: 'a', title: 'Back Online', status: 'published', start_datetime: '2027-01-16T10:00:00+05:30', end_datetime: null },
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await screen.findByText('Back Online')).toBeInTheDocument();
  });

  test('can be limited to one event', async () => {
    service.getSchedules.mockResolvedValue([
      { id: 'a', event_id: 'e1', title: 'Only E1', status: 'published', start_datetime: '2027-01-16T10:00:00+05:30' },
      { id: 'b', event_id: 'e2', title: 'Only E2', status: 'published', start_datetime: '2027-01-16T11:00:00+05:30' },
    ]);
    render(<ScheduleContainer eventId="e2" />);
    expect(await screen.findByText('Only E2')).toBeInTheDocument();
    expect(screen.queryByText('Only E1')).toBeNull();
  });
});

describe('AnnouncementsContainer', () => {
  test('shows only published posts, pinned first, then newest', async () => {
    service.getAnnouncements.mockResolvedValue([
      { id: '1', title: 'Older post', status: 'published', pinned: false, published_at: '2020-01-01T00:00:00Z' },
      { id: '2', title: 'Newer post', status: 'published', pinned: false, published_at: '2020-01-05T00:00:00Z' },
      { id: '3', title: 'Pinned post', status: 'published', pinned: true, published_at: '2019-01-01T00:00:00Z' },
      { id: '4', title: 'Draft post', status: 'draft', pinned: true, published_at: '2020-02-01T00:00:00Z' },
      { id: '5', title: 'Scheduled post', status: 'scheduled', published_at: '2020-02-01T00:00:00Z' },
      { id: '6', title: 'Archived post', status: 'archived', published_at: '2020-02-01T00:00:00Z' },
    ]);
    render(<AnnouncementsContainer />);
    await screen.findByText('Pinned post');
    const titles = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent.trim());
    expect(titles).toEqual(['Pinned post', 'Newer post', 'Older post']);
    ['Draft post', 'Scheduled post', 'Archived post'].forEach((t) => expect(screen.queryByText(t)).toBeNull());
  });

  test('empty state', async () => {
    service.getAnnouncements.mockResolvedValue([]);
    render(<AnnouncementsContainer />);
    expect(await screen.findByText('No Announcements Yet')).toBeInTheDocument();
  });

  test('error state', async () => {
    service.getAnnouncements.mockRejectedValue(new Error('x'));
    render(<AnnouncementsContainer />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load announcements');
  });
});

describe('PartnersContainer', () => {
  test('published partners in display order; logos use object-contain so they are not stretched', async () => {
    service.getPartners.mockResolvedValue([
      { id: 'b', name: 'Second Partner', status: 'published', display_order: 2, logo_url: 'https://example.com/b.png' },
      { id: 'a', name: 'First Partner', status: 'published', display_order: 1, logo_url: 'https://example.com/a.png' },
      { id: 'x', name: 'Hidden Partner', status: 'draft', display_order: 0, logo_url: 'https://example.com/x.png' },
    ]);
    render(<PartnersContainer />);
    await screen.findByAltText('First Partner logo');
    const order = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(order).toEqual(['First Partner', 'Second Partner']);
    expect(screen.queryByText('Hidden Partner')).toBeNull();
    screen.getAllByRole('img').forEach((img) => expect(img.className).toMatch(/object-contain/));
  });

  test('an unsafe website link is not rendered', async () => {
    service.getPartners.mockResolvedValue([
      { id: 'a', name: 'Test Partner', status: 'published', website_url: 'javascript:alert(1)' },
    ]);
    render(<PartnersContainer />);
    await screen.findByRole('heading', { name: 'Test Partner' });
    expect(screen.queryByText('Visit Website')).toBeNull();
  });

  test('empty state offers the sponsorship link', async () => {
    service.getPartners.mockResolvedValue([]);
    render(<PartnersContainer />);
    expect(await screen.findByText('Partners to be Announced')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Become a Partner' })).toHaveAttribute('href', '/datara/contact');
  });
});

describe('GalleryContainer', () => {
  const rows = [
    { id: 'a', image_url: 'https://example.com/a.jpg', alt_text: 'Alt A', caption: 'Cap A', status: 'published', display_order: 1 },
    { id: 'b', image_url: 'https://example.com/b.jpg', alt_text: 'Alt B', status: 'published', display_order: 2 },
    { id: 'x', image_url: 'https://example.com/x.jpg', alt_text: 'Hidden', status: 'draft', display_order: 0 },
  ];

  test('opens the lightbox from a thumbnail, navigates, and closes with Esc', async () => {
    service.getGallery.mockResolvedValue(rows);
    render(<GalleryContainer />);
    const thumb = await screen.findByRole('button', { name: 'Open image: Alt A' });
    expect(screen.queryByAltText('Hidden')).toBeNull();

    thumb.focus();
    fireEvent.click(thumb);
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-label', 'Image viewer: Alt A');

    fireEvent.keyDown(document, { key: 'ArrowRight' });
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-label', 'Image viewer: Alt B');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(thumb).toHaveFocus();
  });

  test('shows the gallery empty state when no approved photos exist', async () => {
    service.getGallery.mockResolvedValue([]);
    render(<GalleryContainer />);
    expect(await screen.findByText('Gallery Coming Soon')).toBeInTheDocument();
  });
});

describe('CountdownContainer', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('before: shows the four units', () => {
    jest.setSystemTime(new Date('2027-01-14T04:30:00Z')); // exactly 2 days before 10:00 IST
    render(<CountdownContainer />);
    const countdown = screen.getByLabelText('Countdown to Main Day');
    expect(countdown).toHaveTextContent('02Days');
    expect(countdown).toHaveTextContent('00Hours');
    expect(countdown).toHaveTextContent('00Minutes');
    expect(countdown).toHaveTextContent('00Seconds');
  });

  test('during: shows the live message', () => {
    jest.setSystemTime(new Date('2027-01-16T05:00:00Z')); // 10:30 IST
    render(<CountdownContainer />);
    expect(screen.getByRole('status')).toHaveTextContent('Main Day is Live Now');
  });

  test('after: shows the concluded message', () => {
    jest.setSystemTime(new Date('2027-01-20T00:00:00Z'));
    render(<CountdownContainer />);
    expect(screen.getByRole('status')).toHaveTextContent('has concluded');
  });

  test('counts down as time passes, then switches to live', () => {
    jest.setSystemTime(new Date('2027-01-16T04:29:58Z'));
    render(<CountdownContainer />);
    const countdown = screen.getByLabelText('Countdown to Main Day');
    expect(countdown).toHaveTextContent('02Seconds');
    act(() => { jest.advanceTimersByTime(1000); });
    expect(countdown).toHaveTextContent('01Seconds');
    act(() => { jest.advanceTimersByTime(1000); });
    expect(screen.getByRole('status')).toHaveTextContent('Live Now');
  });
});

describe('EventStatusBadge', () => {
  const rows = [
    { id: '1', slug: 'timed', title: 'Timed', status: 'published', start_date: '2099-01-01', end_date: '2099-01-01', start_time: '10:00', end_time: '11:00' },
    { id: '2', slug: 'open', title: 'Open ended', status: 'published', start_date: '2020-01-01' },
    { id: '3', slug: 'draft', title: 'Draft', status: 'draft', start_date: '2099-01-01', end_date: '2099-01-01' },
  ];
  const BADGE_TEXT = /^(Upcoming|Live|Completed|TBD)$/;

  test('shows the computed status', async () => {
    service.getEvents.mockResolvedValue(rows);
    render(<EventStatusBadge slug="timed" />);
    expect(await screen.findByText('Upcoming')).toBeInTheDocument();
  });

  test('shows TBD when the status cannot be known (started, no end time)', async () => {
    service.getEvents.mockResolvedValue(rows);
    render(<EventStatusBadge slug="open" />);
    expect(await screen.findByText('TBD')).toBeInTheDocument();
  });

  test.each(['draft', 'missing'])('shows nothing for an unpublished or unknown event (%s)', async (slug) => {
    service.getEvents.mockResolvedValue(rows);
    render(<EventStatusBadge slug={slug} />);
    await waitFor(() => expect(service.getEvents).toHaveBeenCalled());
    await act(async () => { await Promise.resolve(); }); // let the loaded data render
    expect(screen.queryByText(BADGE_TEXT)).toBeNull();
  });
});

describe('EventCardsContainer', () => {
  // Stand-ins for Person 1's built-in cards. Their static status must never be shown as a fallback.
  const CARDS = [
    { id: 'c1', slug: 'department-day', number: '01', title: 'Built-in Department Day', summary: 'Built-in summary one.', date: '16 January 2027', status: 'Upcoming', route: '/datara/events/department-day' },
    { id: 'c2', slug: 'pre-events', number: '02', title: 'Built-in Pre Events', summary: 'Built-in summary two.', date: '15 December 2026 onwards', status: 'Upcoming', route: '/datara/events/pre-events' },
  ];
  const EventCardsContainer = require('../integration/EventCardsContainer').default;
  const eventRows = [
    { id: '1', slug: 'department-day', title: 'DB Department Day', status: 'published', start_date: '2099-01-16', end_date: '2099-01-16', start_time: '10:00', end_time: '13:00' },
    { id: '2', slug: 'pre-events', title: 'DB Pre Events', status: 'published', start_date: '2020-01-01' },
  ];

  test('while loading it shows a loading state and none of the built-in cards or badges', () => {
    service.getEvents.mockReturnValue(new Promise(() => {})); // never settles
    render(<EventCardsContainer cards={CARDS} />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading events');
    expect(screen.queryByText('Built-in Department Day')).toBeNull();
    expect(screen.queryByText('Upcoming')).toBeNull();
  });

  test('when loaded it keeps the built-in design and takes only the status from live data', async () => {
    service.getEvents.mockResolvedValue(eventRows);
    render(<EventCardsContainer cards={CARDS} />);
    expect(await screen.findByText('Built-in Department Day')).toBeInTheDocument();
    expect(screen.getByText('Built-in summary one.')).toBeInTheDocument();
    expect(screen.getByText('Built-in Pre Events')).toBeInTheDocument();
    // Department Day is in 2099 (Upcoming). Pre Events started with no end date (TBD).
    expect(screen.getByText('Upcoming')).toBeInTheDocument();
    expect(screen.getByText('TBD')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  test('when loading fails it shows an error with a retry, and never the built-in cards or fixed badges', async () => {
    service.getEvents.mockRejectedValue(new Error('Supabase client is not configured.'));
    render(<EventCardsContainer cards={CARDS} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load events');
    expect(screen.getByRole('button', { name: 'Try Again' })).toBeInTheDocument();
    expect(screen.queryByText('Built-in Department Day')).toBeNull();
    expect(screen.queryByText('Built-in Pre Events')).toBeNull();
    expect(screen.queryByText('Built-in summary one.')).toBeNull();
    expect(screen.queryByText('Upcoming')).toBeNull();
    expect(screen.queryByRole('link', { name: /View Details/i })).toBeNull();
  });

  test('Try Again reloads and then shows the cards', async () => {
    service.getEvents.mockRejectedValueOnce(new Error('down'));
    render(<EventCardsContainer cards={CARDS} />);
    expect(await screen.findByRole('alert')).toBeInTheDocument();

    service.getEvents.mockResolvedValueOnce(eventRows);
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await screen.findByText('Built-in Department Day')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  test('the loading and error states span the whole card grid', async () => {
    service.getEvents.mockRejectedValue(new Error('down'));
    render(<EventCardsContainer cards={CARDS} />);
    const alert = await screen.findByRole('alert');
    // eslint-disable-next-line testing-library/no-node-access -- checking the wrapper class that spans the grid has no role-based query
    expect(alert.parentElement).toHaveClass('col-span-full');
  });
});

describe('AddToCalendar', () => {
  const base = { id: 'e1', slug: 'test-event', title: 'Test Event', status: 'published', start_date: '2099-01-01', end_date: '2099-01-01' };
  const selected = (over, now = '2098-01-01T00:00:00Z') => selectEvents([{ ...base, ...over }], { now: new Date(now) })[0];

  test('shows both links when date and times are confirmed', () => {
    render(<AddToCalendar event={selected({ start_time: '10:00', end_time: '12:00' })} />);
    expect(screen.getByRole('link', { name: 'Google Calendar' })).toHaveAttribute('href', expect.stringContaining('calendar.google.com'));
    const ics = screen.getByRole('link', { name: 'Download .ics' });
    expect(ics).toHaveAttribute('download', 'test-event.ics');
    expect(ics.getAttribute('href')).toMatch(/^data:text\/calendar/);
  });

  test('shows nothing when the time is not confirmed', () => {
    render(<AddToCalendar event={selected({})} />);
    expect(screen.queryByRole('link')).toBeNull();
  });

  test('shows nothing once the event is over', () => {
    render(<AddToCalendar event={selected({ start_time: '10:00', end_time: '12:00' }, '2100-01-01T00:00:00Z')} />);
    expect(screen.queryByRole('link')).toBeNull();
  });

  test('shows nothing without an event', () => {
    render(<AddToCalendar event={null} />);
    expect(screen.queryByRole('link')).toBeNull();
    render(<AddToCalendar />);
    expect(screen.queryByRole('link')).toBeNull();
  });
});

describe('form containers', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2027-01-10T10:00:00Z'));
  });
  afterEach(() => jest.useRealTimers());

  const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

  // A real person needs more than the minimum fill time, so move the clock first.
  const press = async (buttonName) => {
    act(() => { jest.setSystemTime(new Date(Date.now() + 10000)); });
    fireEvent.click(screen.getByRole('button', { name: buttonName }));
    await act(async () => { await Promise.resolve(); }); // let the async submit finish
  };

  const fillContact = () => {
    type(/Full Name/, 'Test User');
    type(/Email Address/, 'test@example.com');
    type(/Subject/, 'General enquiry');
    type(/Message/, 'This is a long enough message.');
  };

  test('a fresh form shows no "backend pending" notice, because it only appears after a real attempt with no backend', () => {
    render(<ContactFormContainer />);
    expect(screen.queryByText(/Backend Integration Pending/i)).toBeNull();
    expect(screen.queryByText(/not yet connected/i)).toBeNull();
    render(<SponsorshipFormContainer />);
    expect(screen.queryByText(/Backend Integration Pending/i)).toBeNull();
    expect(screen.queryByText(/not yet connected/i)).toBeNull();
  });

  test('contact: invalid input shows field errors and sends nothing', async () => {
    render(<ContactFormContainer />);
    await press('Send Enquiry');
    expect(screen.getByText('Name is required.')).toBeInTheDocument();
    expect(screen.getByText('Email is required.')).toBeInTheDocument();
    expect(screen.getByText('Subject is required.')).toBeInTheDocument();
    expect(service.submitEnquiry).not.toHaveBeenCalled();
  });

  test('contact: with no endpoint it shows "pending", not a success message', async () => {
    service.submitEnquiry.mockResolvedValue({ ok: false, reason: 'not_configured' });
    render(<ContactFormContainer />);
    fillContact();
    await press('Send Enquiry');
    expect(screen.getByText(/Backend integration is pending/)).toBeInTheDocument();
    expect(screen.queryByText(/has been sent/)).toBeNull();
  });

  test('contact: shows success only when the service accepted it', async () => {
    service.submitEnquiry.mockResolvedValue({ ok: true });
    render(<ContactFormContainer />);
    fillContact();
    await press('Send Enquiry');
    expect(screen.getByText('Thank you. Your message has been sent.')).toBeInTheDocument();
    expect(screen.getByLabelText(/Full Name/)).toHaveValue('');
  });

  test('contact: a failure shows an error', async () => {
    service.submitEnquiry.mockResolvedValue({ ok: false, reason: 'server_error' });
    render(<ContactFormContainer />);
    fillContact();
    await press('Send Enquiry');
    expect(screen.getAllByRole('alert').map((a) => a.textContent).join(' ')).toMatch(/Unable to submit|could not send/i);
  });

  test('sponsorship: validates, then reports pending, sending the real field names', async () => {
    service.submitEnquiry.mockResolvedValue({ ok: false, reason: 'not_configured' });
    render(<SponsorshipFormContainer />);
    await press('Submit Sponsorship Enquiry');
    expect(screen.getByText('Organisation is required.')).toBeInTheDocument();

    type(/Contact Name/, 'Test Person');
    type(/Organisation/, 'Test Org');
    type(/Email Address/, 'test@example.com');
    type(/Partnership Interest/, 'We would like to discuss sponsorship.');
    await press('Submit Sponsorship Enquiry');
    expect(service.submitEnquiry).toHaveBeenCalledWith('sponsorship', {
      name: 'Test Person',
      organisation: 'Test Org',
      email: 'test@example.com',
      phone: '',
      message: 'We would like to discuss sponsorship.',
    });
    expect(screen.getByText(/Backend integration is pending/)).toBeInTheDocument();
  });

  test('a bot that fills the hidden "website" field sends nothing', async () => {
    render(<ContactFormContainer />);
    fillContact();
    fireEvent.change(screen.getByLabelText('Website'), { target: { value: 'http://spam.example' } });
    await press('Send Enquiry');
    expect(service.submitEnquiry).not.toHaveBeenCalled();
  });

  test('the hidden honeypot is not reachable by keyboard or screen reader', () => {
    render(<ContactFormContainer />);
    const input = screen.getByLabelText('Website');
    expect(input).toHaveAttribute('tabindex', '-1');
    // eslint-disable-next-line testing-library/no-node-access -- checking an ancestor attribute has no role-based query
    expect(input.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(within(screen.getByRole('button', { name: 'Send Enquiry' }).form).getByRole('textbox', { name: /Full Name/ })).toBeInTheDocument();
  });
});
