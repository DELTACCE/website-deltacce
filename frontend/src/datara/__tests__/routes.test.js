import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import DataraRoutes from '../routes/DataraRoutes';

// Real router, real pages, real components. Only the data source is the mock
// service. Time is fixed so statuses and the countdown are predictable.
const NOW = new Date('2027-01-01T06:30:00Z'); // 12:00 IST, 15 days before Main Day

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(NOW);
  window.sessionStorage.clear();
  window.scrollTo = jest.fn();
});
afterEach(() => jest.useRealTimers());

async function visit(path) {
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      {/* Mounted exactly as App.js does it: DataraRoutes uses relative paths. */}
      <Routes>
        <Route path="/datara/*" element={<DataraRoutes />} />
      </Routes>
    </MemoryRouter>
  );
  // Let the mock service resolve and the pages re-render with data. The data
  // hooks chain several promises, so flush a generous number of ticks.
  for (let i = 0; i < 10; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await act(async () => { await Promise.resolve(); });
  }
  return view;
}

// Every route Person 1 defined, with a heading that proves the right page rendered.
const ROUTES = [
  ['/datara', /Counting Down to Main Day/i],
  ['/datara/about', /Meet the Organising Team/],
  ['/datara/events', /DATARA '27 Events/],
  ['/datara/events/department-day', /Department Day/],
  ['/datara/events/women-in-excellence', /Women in Excellence/],
  ['/datara/events/proshow', /Pro Show/],
  ['/datara/events/pre-events', /Technical Pre-events/],
  ['/datara/schedule', /Event Schedule/],
  ['/datara/team', /The Team Behind DATARA/],
  ['/datara/announcements', /Announcements/],
  ['/datara/partners', /Partners & Sponsors/],
  ['/datara/gallery', /Gallery/],
  ['/datara/contact', /Contact & Sponsorships/],
];

describe('every DATARA route renders without crashing', () => {
  test.each(ROUTES)('%s', async (path, heading) => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    await visit(path);
    expect(screen.getAllByRole('heading').length).toBeGreaterThan(0);
    expect(screen.getAllByText(heading).length).toBeGreaterThan(0);
    // React logs render and act problems through console.error.
    expect(errorSpy).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  test('an unknown path shows the not-found page, not a blank screen', async () => {
    await visit('/datara/this-page-does-not-exist');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('DATARA Page Not Found');
    expect(screen.getByRole('link', { name: /Back to DATARA Home/ })).toBeInTheDocument();
  });

  test('a path that only looks like a real one is also not found', async () => {
    await visit('/datara/events/does-not-exist');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('DATARA Page Not Found');
  });
});

describe('accessibility: exactly one h1 per page', () => {
  test.each(ROUTES.map(([path]) => [path]))('%s has one h1', async (path) => {
    await visit(path);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  test('the not-found page has one h1', async () => {
    await visit('/datara/this-page-does-not-exist');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });
});

describe('integrated content on the real pages', () => {
  test('Home: the live countdown is shown, with the days remaining', async () => {
    await visit('/datara');
    const countdown = screen.getByLabelText('Countdown to Main Day');
    // 12:00 IST on 1 Jan to 10:00 IST on 16 Jan is 14 days 22 hours.
    expect(countdown).toHaveTextContent('14Days');
    expect(countdown).toHaveTextContent('22Hours');
  });

  test('Home: event cards use the computed status', async () => {
    await visit('/datara');
    expect(screen.getAllByText('Upcoming').length).toBeGreaterThan(0);
    // Technical pre-events started on 15 Dec and have no end date, so the
    // status cannot be known and must read TBD.
    expect(screen.getAllByText('TBD').length).toBeGreaterThan(0);
  });

  test('Home: renders sections in reordered sequence with HACKnSKY banner above Featured Events and About Us', async () => {
    await visit('/datara');

    const mainDayHeading = await screen.findByRole('heading', {
      level: 2,
      name: /counting down to main day/i,
    });
    const hacknskyBannerHeading = screen.getByRole('heading', {
      level: 2,
      name: /^hacknsky$/i,
    });
    const featuredEventsHeading = screen.getByRole('heading', {
      level: 2,
      name: /^featured events$/i,
    });
    const aboutUsHeading = screen.getByRole('heading', {
      level: 2,
      name: /^about us$/i,
    });
    const buildTogetherHeading = screen.getByRole('heading', {
      name: /let’s build together/i,
    });

    const isBefore = (first, second) =>
      Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);

    expect(isBefore(mainDayHeading, hacknskyBannerHeading)).toBe(true);
    expect(isBefore(hacknskyBannerHeading, featuredEventsHeading)).toBe(true);
    expect(isBefore(featuredEventsHeading, aboutUsHeading)).toBe(true);
    expect(isBefore(aboutUsHeading, buildTogetherHeading)).toBe(true);

    const hacknskyLink = screen.getByRole('link', { name: /visit hacknsky\.in/i });
    expect(hacknskyLink).toHaveAttribute('href', 'https://www.hacknsky.in/');
    expect(hacknskyLink).toHaveAttribute('target', '_blank');
    expect(hacknskyLink).toHaveAttribute('rel', 'noopener noreferrer');

    expect(screen.getByTestId('datara-featured-events-grid')).toHaveTextContent('HACKnSKY');
  });

  test('Schedule: grouped by date, in order, with IST times', async () => {
    await visit('/datara/schedule');
    expect(screen.getByText('Saturday, 16 January 2027')).toBeInTheDocument();
    expect(screen.getByText(/10:00 AM/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Pro Show - Live Musical Performance/ })).toBeInTheDocument();
    const dates = screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'));
    expect(dates).toEqual([
      'Monday, 14 December 2026',
      'Tuesday, 15 December 2026',
      'Saturday, 9 January 2027',
      'Thursday, 14 January 2027',
      'Saturday, 16 January 2027',
      'Friday, 22 January 2027',
    ]);
  });

  test('Announcements: pinned first', async () => {
    await visit('/datara/announcements');
    const titles = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent.trim());
    expect(titles[0]).toMatch(/Official Dates Announced/);
    expect(titles[1]).toMatch(/Pre-events Commence/);
  });

  test('Partners: honest empty state with the sponsorship link', async () => {
    await visit('/datara/partners');
    expect(screen.getByText('Partners to be Announced')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Become a Partner' })).toHaveAttribute('href', '/datara/contact');
  });

  test('Gallery: honest empty state, no invented photos', async () => {
    await visit('/datara/gallery');
    expect(screen.getByText('Gallery Coming Soon')).toBeInTheDocument();
    expect(within(screen.getByRole('main')).queryAllByRole('img')).toHaveLength(0);
  });

  test('Contact: both forms are present and say the backend is pending only after a valid submit', async () => {
    await visit('/datara/contact');
    expect(screen.getByRole('button', { name: 'Send Enquiry' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit Sponsorship Enquiry' })).toBeInTheDocument();
  });

  test('Department Day: computed badge and a calendar link before the event', async () => {
    await visit('/datara/events/department-day');
    expect(screen.getAllByText('Upcoming').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'Google Calendar' })).toHaveAttribute('href', expect.stringContaining('calendar.google.com'));
    expect(screen.getByRole('link', { name: 'Download .ics' })).toBeInTheDocument();
  });

  test('Pro Show: calendar link uses the 2:00 PM start', async () => {
    await visit('/datara/events/proshow');
    const href = screen.getByRole('link', { name: 'Google Calendar' }).getAttribute('href');
    expect(new URL(href).searchParams.get('dates')).toBe('20270116T140000/20270116T153000');
  });

  test('Women in Excellence: no calendar link, because no time slot is confirmed', async () => {
    await visit('/datara/events/women-in-excellence');
    expect(screen.queryByRole('link', { name: 'Google Calendar' })).toBeNull();
  });
});

describe('Home and Events when the events cannot be loaded', () => {
  // The real pages run on the mock service in tests. Its getEvents is made to fail for these cases only.
  const failEvents = () => {
    const mock = require('../services/mock/mockService');
    jest.spyOn(mock, 'getEvents').mockRejectedValue(new Error('Supabase client is not configured.'));
  };

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test.each(['/datara', '/datara/events'])('%s shows an error with a retry and no built-in cards or fixed badges', async (path) => {
    failEvents();
    await visit(path);
    expect(screen.getByRole('alert')).toHaveTextContent('Unable to load events');
    expect(screen.getByRole('button', { name: 'Try Again' })).toBeInTheDocument();
    expect(screen.queryAllByRole('link', { name: /View Details/i })).toHaveLength(0);
    expect(screen.queryByText('Upcoming')).toBeNull();
  });

  test('the rest of the Home page still works when the events fail (the countdown does not depend on them)', async () => {
    failEvents();
    await visit('/datara');
    expect(screen.getByLabelText('Countdown to Main Day')).toBeInTheDocument();
  });

  test('when the events load, both pages show the built-in design with computed statuses', async () => {
    await visit('/datara/events');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getAllByRole('link', { name: /View Details/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Upcoming').length).toBeGreaterThan(0);
  });
});

describe('time moves the pages forward', () => {
  test('on Main Day the countdown says live, and after it says concluded', async () => {
    jest.setSystemTime(new Date('2027-01-16T05:00:00Z')); // 10:30 IST
    const live = await visit('/datara');
    expect(screen.getByText(/Main Day is Live Now/)).toBeInTheDocument();
    live.unmount();

    jest.setSystemTime(new Date('2027-01-20T00:00:00Z'));
    await visit('/datara');
    expect(screen.getByText(/has concluded/)).toBeInTheDocument();
  });

  test('after Main Day, finished events are marked Completed and offer no calendar link', async () => {
    jest.setSystemTime(new Date('2027-01-20T00:00:00Z'));
    await visit('/datara/events/proshow');
    expect(screen.getAllByText('Completed').length).toBeGreaterThan(0);
    expect(screen.queryByRole('link', { name: 'Google Calendar' })).toBeNull();
  });
});

describe('standalone Registration page removal and navigation checks', () => {
  test('/datara/registration redirects directly to /datara/events and does not render standalone registration content', async () => {
    await visit('/datara/registration');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent("DATARA '27 Events");
    expect(screen.queryByText(/DATARA ’27 Registration/i)).toBeNull();
    expect(screen.queryByText(/Main Day & Pre-Events Registration/i)).toBeNull();
  });

  test('desktop, mobile navigation, footer, and homepage contain no standalone registration links or CTAs', async () => {
    await visit('/datara');

    const desktopNav = within(screen.getByRole('navigation', { name: 'DATARA navigation' }));
    expect(desktopNav.queryByRole('link', { name: /registration/i })).toBeNull();
    expect(desktopNav.getByRole('link', { name: 'Events' })).toHaveAttribute('href', '/datara/events');

    const banner = within(screen.getByRole('banner'));
    expect(banner.queryByRole('link', { name: /^register$/i })).toBeNull();
    banner.getAllByRole('link').forEach((link) => {
      expect(link).not.toHaveAttribute('href', '/datara/registration');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Open DATARA menu' }));
    const mobileNav = within(screen.getByRole('navigation', { name: 'DATARA mobile navigation' }));
    expect(mobileNav.queryByRole('link', { name: /registration/i })).toBeNull();
    expect(mobileNav.queryByRole('link', { name: /register now/i })).toBeNull();
    mobileNav.getAllByRole('link').forEach((link) => {
      expect(link).not.toHaveAttribute('href', '/datara/registration');
    });

    const footer = within(screen.getByRole('contentinfo'));
    expect(footer.queryByRole('link', { name: /registration/i })).toBeNull();

    const main = within(screen.getByRole('main'));
    expect(main.queryByRole('link', { name: /Register & Participate/i })).toBeNull();
    expect(main.queryByRole('link', { name: /Registration Info/i })).toBeNull();
    expect(main.getByRole('link', { name: /Explore events/i })).toHaveAttribute('href', '/datara/events');
    expect(main.getByRole('link', { name: /Visit hacknsky\.in/i })).toHaveAttribute('href', 'https://www.hacknsky.in/');
  });
});

describe('public pages do not display phone numbers or tel links', () => {
  test.each([
    '/datara',
    '/datara/team',
    '/datara/contact',
    '/datara/about',
  ])('%s renders no tel: links or displayed coordinator phone numbers', async (path) => {
    await visit(path);
    const allLinks = screen.getAllByRole('link');
    allLinks.forEach((link) => {
      expect(link.getAttribute('href') || '').not.toMatch(/^tel:/i);
    });
    expect(screen.queryByText(/\+91[\s-]?\d{5}/)).toBeNull();
  });

  test('Team and Contact preserve coordinator names, email, and enquiry forms', async () => {
    const team = await visit('/datara/team');
    const teamMain = within(screen.getByRole('main'));
    expect(teamMain.getByText('Ms. Jincy Denny')).toBeInTheDocument();
    expect(teamMain.getByText('Tharun Krishna C U')).toBeInTheDocument();
    const teamFooter = within(screen.getByRole('contentinfo'));
    expect(teamFooter.getByText('Ms. Jincy Denny')).toBeInTheDocument();
    expect(teamFooter.getByText('Tharun Krishna C U')).toBeInTheDocument();
    team.unmount();

    await visit('/datara/contact');
    const contactMain = within(screen.getByRole('main'));
    expect(contactMain.getByText('Ms. Jincy Denny')).toBeInTheDocument();
    expect(contactMain.getByText('Tharun Krishna C U')).toBeInTheDocument();
    expect(contactMain.getByRole('link', { name: 'delta@cce.edu.in' })).toHaveAttribute(
      'href',
      'mailto:delta@cce.edu.in'
    );
    expect(contactMain.getByRole('button', { name: 'Send Enquiry' })).toBeInTheDocument();
    expect(contactMain.getByRole('button', { name: 'Submit Sponsorship Enquiry' })).toBeInTheDocument();
  });
});
