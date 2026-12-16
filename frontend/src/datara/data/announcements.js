// Published announcements mock data.
// Follows Announcements props contract: { items }

export const INITIAL_ANNOUNCEMENTS = [
  {
    id: 'ann-1',
    title: "DATARA '27 Official Dates Announced",
    summary:
      "DATARA '27 runs from 14 December 2026 to 23 January 2027, with Main Day on 16 January 2027.",
    publishedAt: '2026-12-10',
    category: 'Important Notice',
    pinned: true,
  },
  {
    id: 'ann-2',
    title: 'Technical Pre-events Commence 15 December 2026',
    summary:
      'Individual pre-event details, venues, and registration links will be published here as they are confirmed.',
    publishedAt: '2026-12-10',
    category: 'Event Update',
    pinned: false,
  },
];
