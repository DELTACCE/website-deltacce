// Schedule data for DATARA '27 (Asia/Kolkata) derived from the official brochure.
// Follows Schedule props contract: { groups: [{ dateLabel, items }], isEmpty }

export const INITIAL_SCHEDULE = {
  isEmpty: false,
  groups: [
    {
      dateLabel: '14 December 2026',
      items: [
        {
          id: 'sched-launch',
          title: "DATARA '27 Official Launch",
          startTime: 'To Be Announced',
          endTime: 'To Be Announced',
          venue: 'Christ College of Engineering (Autonomous), Irinjalakuda',
          description: 'Official launch of DATARA ’27 — Data Science Department Fest 2027.',
        },
      ],
    },
    {
      dateLabel: '15 December 2026 onwards',
      items: [
        {
          id: 'sched-preevents',
          title: 'Technical Pre-Events Begin',
          startTime: 'To Be Announced',
          endTime: 'To Be Announced',
          venue: 'To Be Announced',
          description: 'Technical competitions, collaborative challenges and innovation-driven pre-events.',
        },
      ],
    },
    {
      dateLabel: '09 January 2027',
      items: [
        {
          id: 'sched-qualifier',
          title: 'Internal Hackathon Qualifier',
          startTime: 'To Be Announced',
          endTime: 'To Be Announced',
          venue: 'Christ College of Engineering (Autonomous), Irinjalakuda',
          description: 'Internal qualifier round leading into HACKnSKY.',
        },
      ],
    },
    {
      dateLabel: '14 January 2027',
      items: [
        {
          id: 'sched-curtain-raiser',
          title: 'Curtain Raiser',
          startTime: 'To Be Announced',
          endTime: 'To Be Announced',
          venue: 'Christ College of Engineering (Autonomous), Irinjalakuda',
          description: "Official Curtain Raiser leading up to DATARA '27 Main Day.",
        },
      ],
    },
    {
      dateLabel: '16 January 2027 — Main Day',
      items: [
        {
          id: 'sched-dept-day',
          title: "Department Day & DISHA '27 (Women in Excellence)",
          startTime: '10:00 AM',
          endTime: '1:00 PM',
          venue: 'Christ College of Engineering',
          description:
            'Celebrating departmental excellence and honouring inspiring women across 5 award categories.',
        },
        {
          id: 'sched-proshow',
          title: 'Pro Show — Live Musical Performance',
          startTime: '2:00 PM',
          endTime: '3:30 PM',
          venue: 'Christ College of Engineering',
          description:
            'An electrifying live musical experience celebrating creativity, entertainment and the vibrant spirit of DATARA ’27.',
        },
      ],
    },
    {
      dateLabel: '22–23 January 2027 — Destination Hackathon',
      items: [
        {
          id: 'sched-hacknsky',
          title: 'HACKnSKY — Innovation Beyond Boundaries',
          startTime: 'Overnight',
          endTime: '23 Jan 2027',
          venue: 'Riveredge Resort & Sky Storm',
          description:
            'National-level overnight destination hackathon featuring 20 teams across 2 destinations, ₹50,000 prize pool, and a signature cable-car final phase.',
        },
      ],
    },
  ],
};
