// Single source of truth for DATARA '27 events and confirmed milestones
// derived directly from the official DATARA '27 brochure.
// Unconfirmed fields are marked 'TBD'.

export const DATARA_META = {
  name: "DATARA '27",
  subtitle: 'DATA SCIENCE DEPARTMENT FEST 2027',
  tagline: 'BUILD. RISE. REACH BEYOND.',
  intro: 'A CELEBRATION OF INNOVATION, EXCELLENCE & EXTRAORDINARY EXPERIENCES.',
  period: '14 December 2026 – 23 January 2027',
  mainDayDate: '16 January 2027',
  mainDayIso: '2027-01-16T10:00:00+05:30',
  mainDayEndIso: '2027-01-16T15:30:00+05:30',
  timezone: 'Asia/Kolkata',
  organiser: "DELTA — Data Oriented Thinkers' Association",
  department: 'Department of Computer Science and Engineering (Data Science)',
  college: 'Christ College of Engineering (Autonomous), Irinjalakuda, Thrissur',
  hacknskyUrl: 'https://www.hacknsky.in/',
  deltaUrl: 'https://www.delta.in',
};

export const ABOUT_PILLARS = [
  {
    title: 'BUILD.',
    subtitle: 'TURN IDEAS INTO IMPACT.',
    bg: '#E61C7A',
    text: '#FFFFFF',
  },
  {
    title: 'RISE.',
    subtitle: 'DISCOVER YOUR POTENTIAL.',
    bg: '#9AC21E',
    text: '#14091E',
  },
  {
    title: 'REACH BEYOND.',
    subtitle: 'CHALLENGE BOUNDARIES.',
    bg: '#F26D1F',
    text: '#FFFFFF',
  },
];

export const IMPORTANT_DATES = [
  { shortDate: '14 DEC', date: '14 December 2026', title: 'Official Launch', status: 'Upcoming' },
  { shortDate: '15 DEC', date: '15 December 2026', title: 'Technical Pre-Events Begin', status: 'Upcoming' },
  { shortDate: '09 JAN', date: '09 January 2027', title: 'Internal Hackathon Qualifier', status: 'Upcoming' },
  { shortDate: '14 JAN', date: '14 January 2027', title: 'Curtain Raiser', status: 'Upcoming' },
  { shortDate: '16 JAN', date: '16 January 2027', title: "DATARA '27 Main Day", status: 'Main Day' },
  { shortDate: '22, 23 JAN', date: '22–23 January 2027', title: 'HACKnSKY', status: 'Flagship' },
];

export const FEATURED_EVENTS = [
  {
    id: 'department-day',
    number: '01',
    slug: 'department-day',
    route: '/datara/events/department-day',
    title: 'Department Day',
    subtitle: 'Celebrating Our Journey.',
    category: 'Main Event',
    date: '16 January 2027',
    time: '10:00 AM – 1:00 PM',
    venue: 'Christ College of Engineering',
    highlight: '10 AM – 1 PM · Christ College of Engineering',
    status: 'Upcoming',
    poster: null,
    registrationUrl: null,
    summary:
      'A celebration of departmental excellence, achievements and future aspirations, bringing together students, faculty and distinguished guests.',
  },
  {
    id: 'women-in-excellence',
    number: '02',
    slug: 'women-in-excellence',
    route: '/datara/events/women-in-excellence',
    title: "DISHA '27 — Women in Excellence",
    subtitle: 'Women in Excellence.',
    category: 'Award Ceremony',
    date: '16 January 2027',
    time: 'During Department Day (10:00 AM – 1:00 PM)',
    venue: 'Christ College of Engineering',
    highlight: '5 Award Categories · During Department Day',
    status: 'Upcoming',
    poster: null,
    registrationUrl: null,
    summary:
      'Honouring inspiring women for their remarkable achievements, leadership and contributions across diverse professional fields.',
  },
  {
    id: 'proshow',
    number: '03',
    slug: 'proshow',
    route: '/datara/events/proshow',
    title: 'Pro Show',
    subtitle: 'Feel the Energy.',
    category: 'Entertainment',
    date: '16 January 2027',
    time: '2:00 PM – 3:30 PM',
    venue: 'Christ College of Engineering',
    highlight: '2 PM – 3:30 PM · Live Musical Performance',
    status: 'Upcoming',
    poster: null,
    registrationUrl: null,
    summary:
      'An electrifying live musical experience celebrating creativity, entertainment and the vibrant spirit of DATARA ’27.',
  },
  {
    id: 'pre-events',
    number: '04',
    slug: 'pre-events',
    route: '/datara/events/pre-events',
    title: 'Technical Pre-Events',
    subtitle: "The Build-Up to DATARA '27.",
    category: 'Technical Pre-events',
    date: '15 December 2026 onwards',
    time: 'To Be Announced',
    venue: 'To Be Announced',
    highlight: '15 December 2026 Onwards',
    status: 'Upcoming',
    poster: null,
    registrationUrl: null,
    summary:
      'Technical competitions, collaborative challenges and innovation-driven pre-events leading up to DATARA ’27 Main Day.',
  },
];

export const HACKNSKY_INFO = {
  number: '04',
  title: 'HACKnSKY',
  tagline: 'Innovation Beyond Boundaries.',
  dates: '22–23 January 2027',
  prizePool: '₹50,000 Prize Pool',
  meta: '20 Teams · 2 Destinations',
  destinations: 'Riveredge Resort & Sky Storm',
  description:
    'A national-level overnight destination hackathon featuring a signature cable-car final phase.',
  externalUrl: 'https://www.hacknsky.in/',
};

export const PRE_EVENTS_LIST = [
  // Individual pre-events will be populated once confirmed.
];
