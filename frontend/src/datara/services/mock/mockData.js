// ============================================================================
// MOCK DATA. NOT REAL BACKEND DATA.
//
// Used until Person 2's API/schema is available. Shapes follow the agreed
// contract (events, schedules). The announcements and partners shapes are
// PROPOSALS awaiting Person 2's confirmation.
//
// Rules for this file:
//  - Schedule and announcement content mirrors Person 1's data files, so the
//    live pages show the same content they were designed with.
//  - Anything unknown is null (the UI shows "TBD").
//  - Never add made-up artists, sponsors, awardees, registration links or
//    contact details. Partners and gallery stay empty until real ones exist.
//  - `category` values are labels chosen by Person 3.
// ============================================================================

export const MOCK_EVENTS = [
  {
    id: 'mock-event-technical-pre-events',
    title: 'Technical Pre-events',
    slug: 'pre-events',
    description: 'Technical pre-events start on 15 December 2026. Details to be announced.',
    category: 'Technical',
    poster_url: null,
    start_date: '2026-12-15',
    end_date: null, // open-ended: "15 Dec 2026 onwards"
    start_time: null,
    end_time: null,
    venue: null,
    registration_url: null,
    status: 'published',
    featured: true,
    show_in_roadmap: true,
  },
  {
    id: 'mock-event-department-day',
    title: 'Department Day',
    slug: 'department-day',
    description: 'Department Day on the Main Day of DATARA \u201927.',
    category: 'Main Day',
    poster_url: null,
    start_date: '2027-01-16',
    end_date: '2027-01-16',
    start_time: '10:00',
    end_time: '13:00',
    venue: null,
    registration_url: null,
    status: 'published',
    featured: true,
    show_in_roadmap: true,
  },
  {
    id: 'mock-event-women-in-excellence',
    title: 'Women in Excellence',
    slug: 'women-in-excellence',
    description: 'Held during Department Day. Five categories, to be announced.',
    category: 'Main Day',
    poster_url: null,
    // Exact slot inside Department Day is not confirmed, so no times are set.
    // It therefore has no "Add to calendar" link and counts as the whole day.
    start_date: '2027-01-16',
    end_date: '2027-01-16',
    start_time: null,
    end_time: null,
    venue: null,
    registration_url: null,
    status: 'published',
    featured: true,
    show_in_roadmap: false,
  },
  {
    id: 'mock-event-pro-show',
    title: 'Pro Show',
    slug: 'proshow',
    description: 'Artist to be announced.',
    category: 'Main Day',
    poster_url: null,
    start_date: '2027-01-16',
    end_date: '2027-01-16',
    start_time: '14:00',
    end_time: '15:30',
    venue: null,
    registration_url: null,
    status: 'published',
    featured: true,
    show_in_roadmap: true,
  },
  {
    id: 'mock-event-hacknsky',
    title: 'HACKnSKY',
    slug: 'hacknsky',
    description:
      'A hackathon with a 50,000 prize pool, held on its own website. Registration happens there, not on DATARA. Link to be announced.',
    category: 'Hackathon',
    poster_url: null,
    start_date: '2027-01-22',
    end_date: '2027-01-23',
    start_time: null,
    end_time: null,
    venue: null,
    registration_url: null, // external HACKnSKY URL is TBD
    status: 'published',
    featured: true,
    show_in_roadmap: true,
  },
];

// Schedule rows. A start_datetime that is only a date ("2026-12-14") means the
// day is known but the time is not; the UI shows the time as TBD.
const CCE = 'Christ College of Engineering (Autonomous), Irinjalakuda';

export const MOCK_SCHEDULES = [
  {
    id: 'mock-schedule-launch',
    event_id: null,
    title: 'DATARA \u201927 Official Launch',
    description: 'Official launch of DATARA \u201927 \u2014 Data Science Department Fest 2027.',
    start_datetime: '2026-12-14',
    end_datetime: null,
    venue: CCE,
    status: 'published',
    display_order: 1,
  },
  {
    id: 'mock-schedule-pre-events',
    event_id: 'mock-event-technical-pre-events',
    title: 'Technical Pre-Events Begin',
    description: 'Technical competitions, collaborative challenges and innovation-driven pre-events.',
    start_datetime: '2026-12-15',
    end_datetime: null,
    venue: null,
    status: 'published',
    display_order: 2,
  },
  {
    id: 'mock-schedule-qualifier',
    event_id: null,
    title: 'Internal Hackathon Qualifier',
    description: 'Internal qualifier round leading into HACKnSKY.',
    start_datetime: '2027-01-09',
    end_datetime: null,
    venue: CCE,
    status: 'published',
    display_order: 3,
  },
  {
    id: 'mock-schedule-curtain-raiser',
    event_id: null,
    title: 'Curtain Raiser',
    description: 'Official Curtain Raiser leading up to DATARA \u201927 Main Day.',
    start_datetime: '2027-01-14',
    end_datetime: null,
    venue: CCE,
    status: 'published',
    display_order: 4,
  },
  {
    id: 'mock-schedule-department-day',
    event_id: 'mock-event-department-day',
    title: 'Department Day & DISHA \u201927 (Women in Excellence)',
    description: 'Celebrating departmental excellence and honouring inspiring women across 5 award categories.',
    start_datetime: '2027-01-16T10:00:00+05:30',
    end_datetime: '2027-01-16T13:00:00+05:30',
    venue: 'Christ College of Engineering',
    status: 'published',
    display_order: 5,
  },
  {
    id: 'mock-schedule-pro-show',
    event_id: 'mock-event-pro-show',
    title: 'Pro Show \u2014 Live Musical Performance',
    description: 'An electrifying live musical experience celebrating creativity, entertainment and the vibrant spirit of DATARA \u201927.',
    start_datetime: '2027-01-16T14:00:00+05:30',
    end_datetime: '2027-01-16T15:30:00+05:30',
    venue: 'Christ College of Engineering',
    status: 'published',
    display_order: 6,
  },
  {
    id: 'mock-schedule-hacknsky',
    event_id: 'mock-event-hacknsky',
    title: 'HACKnSKY \u2014 Innovation Beyond Boundaries',
    description: 'National-level overnight destination hackathon featuring 20 teams across 2 destinations, a 50,000 prize pool, and a signature cable-car final phase.',
    start_datetime: '2027-01-22',
    end_datetime: null,
    venue: 'Riveredge Resort & Sky Storm',
    status: 'published',
    display_order: 7,
  },
];

// Proposed shape: id, title, body, category, status, pinned, published_at, link_url.
export const MOCK_ANNOUNCEMENTS = [
  {
    id: 'mock-announcement-dates',
    title: 'DATARA \u201927 Official Dates Announced',
    body: 'DATARA \u201927 runs from 14 December 2026 to 23 January 2027, with Main Day on 16 January 2027.',
    category: 'Important Notice',
    status: 'published',
    pinned: true,
    published_at: '2026-12-10T00:00:00+05:30',
    link_url: null,
  },
  {
    id: 'mock-announcement-pre-events',
    title: 'Technical Pre-events Commence 15 December 2026',
    body: 'Individual pre-event details, venues, and registration links will be published here as they are confirmed.',
    category: 'Event Update',
    status: 'published',
    pinned: false,
    published_at: '2026-12-10T00:00:00+05:30',
    link_url: null,
  },
];

// Proposed shape: id, name, logo_url, website_url, status, display_order.
// Intentionally empty: no sponsors are confirmed.
export const MOCK_PARTNERS = [];

// Proposed shape: id, image_url, alt_text, caption, status, display_order.
// Intentionally empty: no approved photographs exist yet, and unlicensed or
// placeholder images must not be shown as official DATARA photos.
export const MOCK_GALLERY = [];

// Intentionally empty: award categories are managed in Supabase (`datara_award_categories`).
export const MOCK_AWARD_CATEGORIES = [];

// Intentionally empty: artists are managed in Supabase (`datara_artists`).
export const MOCK_ARTISTS = [];

// Intentionally empty: competitions are managed in Supabase (`datara_technical_pre_events`).
export const MOCK_TECHNICAL_PRE_EVENTS = [];
