export const BUILDER_PAGE_MODES = Object.freeze({
  LEGACY_CUSTOM: 'legacy_custom',
  BUILDER: 'builder',
});

/**
 * Flagship events that have bespoke custom React pages wired in DataraRoutes.jsx.
 * Any other event (such as HACKnSKY or newly created general events) renders the
 * standard DATARA Event Detail layout (DataraEventDetail) when in legacy mode.
 */
export const LEGACY_CUSTOM_PAGE_REGISTRY = Object.freeze({
  'department-day': {
    type: 'flagship_custom',
    label: 'Department Day (Dedicated Custom Page)',
    componentName: 'DepartmentDay',
  },
  'women-in-excellence': {
    type: 'flagship_custom',
    label: "DISHA '27 — Women in Excellence (Dedicated Custom Page)",
    componentName: 'WomenInExcellence',
  },
  proshow: {
    type: 'flagship_custom',
    label: 'Pro Show (Dedicated Custom Page)',
    componentName: 'ProShow',
  },
  'pre-events': {
    type: 'flagship_custom',
    label: 'Technical Pre-Events (Dedicated Custom Page)',
    componentName: 'TechnicalPreEvents',
  },
});

export function getEventLegacyRendererInfo(eventSlug) {
  const slug = typeof eventSlug === 'string' ? eventSlug.trim().toLowerCase() : '';
  if (slug && Object.prototype.hasOwnProperty.call(LEGACY_CUSTOM_PAGE_REGISTRY, slug)) {
    return LEGACY_CUSTOM_PAGE_REGISTRY[slug];
  }
  return {
    type: 'standard_detail',
    label: 'Standard DATARA Event Detail Layout',
    componentName: 'DataraEventDetail',
  };
}

export const CARD_LAYOUT_OPTIONS = Object.freeze([
  { value: 'poster', label: 'Poster Card' },
  { value: 'horizontal', label: 'Horizontal Card' },
  { value: 'featured', label: 'Featured Card' },
  { value: 'compact', label: 'Compact Card' },
]);

export const CARD_COLUMN_OPTIONS = Object.freeze([
  { value: 1, label: '1 Column' },
  { value: 2, label: '2 Columns' },
  { value: 3, label: '3 Columns' },
  { value: 4, label: '4 Columns' },
]);

export const IMAGE_RATIO_OPTIONS = Object.freeze([
  { value: '16/9', label: '16:9 Landscape' },
  { value: '4/3', label: '4:3 Classic' },
  { value: '3/4', label: '3:4 Portrait' },
  { value: '1/1', label: '1:1 Square' },
  { value: 'auto', label: 'Original Ratio' },
]);

export const IMAGE_PLACEMENT_OPTIONS = Object.freeze([
  { value: 'top', label: 'Top' },
  { value: 'left', label: 'Left' },
  { value: 'background', label: 'Hero Background' },
]);

export const CARD_SORT_OPTIONS = Object.freeze([
  { value: 'manual', label: 'Manual Order' },
  { value: 'alphabetical', label: 'Alphabetical (A–Z)' },
  { value: 'date_asc', label: 'Date Ascending' },
  { value: 'date_desc', label: 'Date Descending' },
]);

export const CARD_ALIGNMENT_OPTIONS = Object.freeze([
  { value: 'center', label: 'Center Incomplete Rows' },
  { value: 'start', label: 'Left Align' },
]);

export const CARD_TYPE_OPTIONS = Object.freeze([
  { value: 'standard', label: 'Standard Card' },
  { value: 'competition', label: 'Competition' },
  { value: 'workshop', label: 'Workshop' },
  { value: 'speaker', label: 'Speaker / Guest' },
  { value: 'activity', label: 'Activity' },
  { value: 'award', label: 'Award Category' },
  { value: 'performer', label: 'Performer / Artist' },
  { value: 'custom', label: 'Custom Info' },
]);

export const CARD_ACTION_OPTIONS = Object.freeze([
  { value: 'none', label: 'No Action (Display Only)' },
  { value: 'detail_page', label: 'Open Individual Detail Page' },
  { value: 'external_url', label: 'Open External URL' },
  { value: 'registration_url', label: 'Open Registration Link' },
  { value: 'section_link', label: 'Jump to Page Section' },
]);

export const SOURCE_TYPE_OPTIONS = Object.freeze([
  { value: 'technical_pre_events', label: 'Technical Pre-Events (Existing Module)' },
  { value: 'schedules', label: 'Schedules (Existing Module)' },
  { value: 'artists', label: 'Pro Show Artists (Existing Module)' },
  { value: 'award_categories', label: 'Award Categories & Awardees' },
  { value: 'awardees', label: 'Awardees Directory' },
  { value: 'gallery', label: 'Gallery Media' },
  { value: 'partners', label: 'Partners & Sponsors' },
]);

/**
 * Extensible DATARA section catalog shared between Admin Editor and Public Renderer.
 * Adding a new section type only requires registering its metadata here and in
 * the renderer registry.
 */
export const SECTION_LIBRARY = Object.freeze({
  hero: {
    type: 'hero',
    category: 'Hero',
    label: 'Event Hero Banner',
    description: 'Primary page header with category badge, title, schedule strip, responsive banners, and optional CTAs.',
    singleton: true,
    allowOnDetailPage: true,
    supportsMediaSlots: ['landscape_banner', 'portrait_banner', 'media'],
    defaultSection: {
      eyebrow: '',
      heading: '',
      subheading: '',
      content: '',
      layout_config: { variant: 'default', showBackLink: true, showStatusBadge: true },
      section_data: { primaryCtaLabel: '', primaryCtaUrl: '', secondaryCtaLabel: '', secondaryCtaUrl: '' },
    },
  },
  rich_text: {
    type: 'rich_text',
    category: 'Content',
    label: 'Rich Text / About',
    description: 'Structured overview prose with customizable eyebrow, heading, subheading, and paragraphs.',
    allowOnDetailPage: true,
    supportsMediaSlots: [],
    defaultSection: {
      eyebrow: 'About',
      heading: 'About This Event',
      subheading: '',
      content: '',
      layout_config: { alignment: 'left' },
      section_data: {},
    },
  },
  banner: {
    type: 'banner',
    category: 'Content',
    label: 'Callout Banner',
    description: 'High-contrast spotlight banner with optional background/feature image and action link.',
    allowOnDetailPage: true,
    supportsMediaSlots: ['media', 'landscape_banner'],
    defaultSection: {
      eyebrow: 'Spotlight',
      heading: 'Featured Announcement',
      subheading: '',
      content: '',
      layout_config: { tone: 'violet' },
      section_data: { ctaLabel: '', ctaUrl: '' },
    },
  },
  image_text: {
    type: 'image_text',
    category: 'Content',
    label: 'Image + Text',
    description: 'Media showcase paired on the left with narrative copy on the right.',
    allowOnDetailPage: true,
    supportsMediaSlots: ['media'],
    defaultSection: {
      eyebrow: 'Overview',
      heading: 'Featured Visual & Story',
      subheading: '',
      content: '',
      layout_config: { imageRatio: '4/3' },
      section_data: { ctaLabel: '', ctaUrl: '' },
    },
  },
  text_image: {
    type: 'text_image',
    category: 'Content',
    label: 'Text + Image',
    description: 'Narrative copy on the left with showcase media on the right.',
    allowOnDetailPage: true,
    supportsMediaSlots: ['media'],
    defaultSection: {
      eyebrow: 'Highlights',
      heading: 'What to Expect',
      subheading: '',
      content: '',
      layout_config: { imageRatio: '4/3' },
      section_data: { ctaLabel: '', ctaUrl: '' },
    },
  },
  statistics: {
    type: 'statistics',
    category: 'Content',
    label: 'Key Statistics / Metrics',
    description: 'High-impact numeric cards for participant counts, prize pool, duration, or tracks.',
    allowOnDetailPage: true,
    supportsMediaSlots: [],
    defaultSection: {
      eyebrow: 'At a Glance',
      heading: 'Event Highlights',
      subheading: '',
      content: '',
      layout_config: { columns: 3 },
      section_data: {
        stats: [
          { value: '1 Day', label: 'Format', note: 'In-person showcase' },
        ],
      },
    },
  },
  quote: {
    type: 'quote',
    category: 'Content',
    label: 'Quote / Highlight Callout',
    description: 'Editorial quote or organizer message with optional attribution.',
    allowOnDetailPage: true,
    supportsMediaSlots: [],
    defaultSection: {
      eyebrow: 'Message',
      heading: '',
      subheading: '',
      content: '',
      layout_config: { tone: 'yellow' },
      section_data: { author: '', role: '' },
    },
  },
  custom_info_cards: {
    type: 'custom_info_cards',
    category: 'Content',
    label: 'Custom Information Cards',
    description: 'Quick 2–4 column structured highlights or topic cards inside a section.',
    allowOnDetailPage: true,
    supportsMediaSlots: [],
    defaultSection: {
      eyebrow: 'Highlights',
      heading: 'Key Takeaways',
      subheading: '',
      content: '',
      layout_config: { columns: 3 },
      section_data: {
        cards: [
          { badge: '', title: 'Highlight Title', description: 'Short summary of this point.' },
        ],
      },
    },
  },
  event_details: {
    type: 'event_details',
    category: 'Event Information',
    label: 'Event Details & Logistics',
    description: 'Date, time (IST), venue, eligibility, team size, calendar links, and custom facts.',
    allowOnDetailPage: true,
    supportsMediaSlots: [],
    defaultSection: {
      eyebrow: 'Logistics',
      heading: 'Event Details',
      subheading: '',
      content: '',
      layout_config: { showCalendarLinks: true, columns: 3 },
      source_config: { mode: 'source', sourceType: 'event' },
      section_data: { dateLabel: '', timeLabel: '', venue: '', eligibility: '', teamSize: '', extraFacts: [] },
    },
  },
  schedule: {
    type: 'schedule',
    category: 'Event Information',
    label: 'Schedule / Programme',
    description: 'Display linked DATARA schedule records or custom timeline entries.',
    allowOnDetailPage: true,
    supportsMediaSlots: [],
    defaultSection: {
      eyebrow: 'Programme',
      heading: 'Schedule',
      subheading: '',
      content: '',
      layout_config: {},
      source_config: { mode: 'source', sourceType: 'schedules', filterByEvent: true },
      section_data: { entries: [] },
    },
  },
  speakers_guests: {
    type: 'speakers_guests',
    category: 'Event Information',
    label: 'Speakers & Guests',
    description: 'Showcase guest speakers, panelists, mentors, or linked event guests.',
    allowOnDetailPage: true,
    supportsMediaSlots: [],
    defaultSection: {
      eyebrow: 'Guests',
      heading: 'Speakers & Guests',
      subheading: '',
      content: '',
      layout_config: { columns: 3 },
      source_config: { mode: 'custom' },
      section_data: { speakers: [] },
    },
  },
  artists: {
    type: 'artists',
    category: 'Event Information',
    label: 'Artists & Performers',
    description: 'Connect published Pro Show / stage performers from DATARA Artists or define custom entries.',
    allowOnDetailPage: false,
    supportsMediaSlots: [],
    defaultSection: {
      eyebrow: 'Lineup',
      heading: 'Performing Artists',
      subheading: '',
      content: '',
      layout_config: { columns: 2 },
      source_config: { mode: 'source', sourceType: 'artists', filterByEvent: true },
      section_data: { entries: [] },
    },
  },
  awards: {
    type: 'awards',
    category: 'Event Information',
    label: 'Award Categories & Awardees',
    description: 'Source-backed DISHA award categories and recognized awardees, or custom categories.',
    allowOnDetailPage: false,
    supportsMediaSlots: [],
    defaultSection: {
      eyebrow: 'Categories',
      heading: 'Award Categories',
      subheading: '',
      content: '',
      layout_config: { columns: 3 },
      source_config: { mode: 'source', sourceType: 'award_categories' },
      section_data: {},
    },
  },
  awardees: {
    type: 'awardees',
    category: 'Event Information',
    label: 'Awardees Directory',
    description: 'Highlight published award recipients from DATARA Awardees.',
    allowOnDetailPage: true,
    supportsMediaSlots: [],
    defaultSection: {
      eyebrow: 'Honourees',
      heading: 'Awardees',
      subheading: '',
      content: '',
      layout_config: { columns: 3 },
      source_config: { mode: 'source', sourceType: 'awardees' },
      section_data: {},
    },
  },
  rules_eligibility: {
    type: 'rules_eligibility',
    category: 'Event Information',
    label: 'Rules & Eligibility',
    description: 'Clear bullet rules, eligibility criteria, team size requirements, and judging guidance.',
    allowOnDetailPage: true,
    supportsMediaSlots: [],
    defaultSection: {
      eyebrow: 'Guidelines',
      heading: 'Rules & Eligibility',
      subheading: '',
      content: '',
      layout_config: {},
      section_data: { eligibility: '', teamSize: '', rules: [] },
    },
  },
  prizes: {
    type: 'prizes',
    category: 'Event Information',
    label: 'Prizes & Rewards',
    description: 'Showcase cash prizes, trophies, certificates, and perks.',
    allowOnDetailPage: true,
    supportsMediaSlots: [],
    defaultSection: {
      eyebrow: 'Rewards',
      heading: 'Prizes & Recognition',
      subheading: '',
      content: '',
      layout_config: { columns: 3 },
      section_data: { prizes: [] },
    },
  },
  faqs: {
    type: 'faqs',
    category: 'Event Information',
    label: 'FAQs',
    description: 'Structured Frequently Asked Questions list for participants.',
    allowOnDetailPage: true,
    supportsMediaSlots: [],
    defaultSection: {
      eyebrow: 'Questions',
      heading: 'Frequently Asked Questions',
      subheading: '',
      content: '',
      layout_config: {},
      section_data: { items: [] },
    },
  },
  gallery: {
    type: 'gallery',
    category: 'Media',
    label: 'Gallery Showcase',
    description: 'Displays published DATARA Gallery items (event-linked or full gallery) with lightbox support.',
    allowOnDetailPage: true,
    supportsMediaSlots: [],
    defaultSection: {
      eyebrow: 'Gallery',
      heading: 'Event Gallery',
      subheading: '',
      content: '',
      layout_config: { columns: 3 },
      source_config: { mode: 'source', sourceType: 'gallery', filterByEvent: true },
      section_data: {},
    },
  },
  video: {
    type: 'video',
    category: 'Media',
    label: 'Video Showcase',
    description: 'Play uploaded MP4/WebM media or link an external video presentation.',
    allowOnDetailPage: true,
    supportsMediaSlots: ['media'],
    defaultSection: {
      eyebrow: 'Media',
      heading: 'Featured Video',
      subheading: '',
      content: '',
      layout_config: {},
      section_data: { externalVideoUrl: '', caption: '' },
    },
  },
  image_carousel: {
    type: 'image_carousel',
    category: 'Media',
    label: 'Image Carousel',
    description: 'Interactive slide viewer backed by published DATARA Gallery photos or custom image URLs.',
    allowOnDetailPage: true,
    supportsMediaSlots: ['media'],
    defaultSection: {
      eyebrow: 'Visuals',
      heading: 'Highlights Gallery',
      subheading: '',
      content: '',
      layout_config: {},
      source_config: { mode: 'source', sourceType: 'gallery', filterByEvent: false },
      section_data: { slides: [] },
    },
  },
  partner_grid: {
    type: 'partner_grid',
    category: 'Media',
    label: 'Sponsors & Partners',
    description: 'Display published DATARA Partners & Sponsors with logos and tiers.',
    allowOnDetailPage: true,
    supportsMediaSlots: [],
    defaultSection: {
      eyebrow: 'Supported By',
      heading: 'Partners & Sponsors',
      subheading: '',
      content: '',
      layout_config: { columns: 3 },
      source_config: { mode: 'source', sourceType: 'partners' },
      section_data: {},
    },
  },
  registration: {
    type: 'registration',
    category: 'Participation',
    label: 'Registration & Entry',
    description: 'Registration action banner using event registration URL or custom link + deadline and instructions.',
    allowOnDetailPage: true,
    supportsMediaSlots: [],
    defaultSection: {
      eyebrow: 'Participate',
      heading: 'Registration',
      subheading: '',
      content: '',
      layout_config: {},
      section_data: {
        buttonLabel: 'Register Now',
        registrationUrl: '',
        deadlineLabel: '',
        instructions: '',
        statusLabel: '',
      },
    },
  },
  external_links: {
    type: 'external_links',
    category: 'Participation',
    label: 'External Links & Resources',
    description: 'Curated external portals, rulebooks, problem statements, or submission links.',
    allowOnDetailPage: true,
    supportsMediaSlots: [],
    defaultSection: {
      eyebrow: 'Resources',
      heading: 'Helpful Links',
      subheading: '',
      content: '',
      layout_config: { columns: 2 },
      section_data: { links: [] },
    },
  },
  downloads: {
    type: 'downloads',
    category: 'Participation',
    label: 'Downloads & Documents',
    description: 'Attached PDFs, brochures, templates, or safe download links.',
    allowOnDetailPage: true,
    supportsMediaSlots: ['media'],
    defaultSection: {
      eyebrow: 'Documents',
      heading: 'Downloads',
      subheading: '',
      content: '',
      layout_config: {},
      section_data: { downloads: [] },
    },
  },
  important_instructions: {
    type: 'important_instructions',
    category: 'Participation',
    label: 'Important Instructions',
    description: 'Highlighted check-in, reporting, coordinator email, or safety instructions.',
    allowOnDetailPage: true,
    supportsMediaSlots: [],
    defaultSection: {
      eyebrow: 'Important',
      heading: 'Participation Instructions',
      subheading: '',
      content: '',
      layout_config: {},
      section_data: { instructions: [], coordinatorName: '', coordinatorEmail: '' },
    },
  },
  card_collection: {
    type: 'card_collection',
    category: 'Card Collection',
    label: 'Card Collection Grid',
    description: 'Flexible collection of customizable cards (competitions, workshops, speakers, tracks, activities) OR source-backed DATARA records.',
    allowOnDetailPage: false,
    supportsMediaSlots: [],
    defaultSection: {
      eyebrow: 'Explore',
      heading: 'Featured Cards',
      subheading: '',
      content: '',
      layout_config: {
        cardLayout: 'poster',
        columns: 3,
        imageRatio: '16/9',
        imagePlacement: 'top',
        equalHeight: true,
        cardAlignment: 'center',
        defaultSort: 'manual',
        showBadge: true,
        showAction: true,
      },
      source_config: {
        mode: 'custom',
        sourceType: 'technical_pre_events',
        filterByEvent: true,
      },
      section_data: { emptyMessage: 'Items will be announced soon.' },
    },
  },
});

export const SECTION_LIBRARY_LIST = Object.values(SECTION_LIBRARY);
export const DETAIL_SECTION_LIBRARY_LIST = SECTION_LIBRARY_LIST.filter(
  (item) => item.allowOnDetailPage !== false
);

export function getSectionMeta(sectionType) {
  return (
    SECTION_LIBRARY[sectionType] || {
      type: sectionType,
      category: 'Custom',
      label: sectionType || 'Unknown Section',
      description: 'Custom or unrecognized section configuration.',
      allowOnDetailPage: true,
      supportsMediaSlots: [],
      defaultSection: { layout_config: {}, source_config: {}, section_data: {} },
    }
  );
}

/**
 * Editable starting presets (Part 9). Creating from a template generates standard
 * sections that the administrator can immediately customize, reorder, or delete.
 */
export const PAGE_TEMPLATES = Object.freeze({
  general_event: {
    key: 'general_event',
    label: 'General Event',
    description: 'Hero, About, Event Details, Programme Schedule, and Registration.',
    sections: [
      { type: 'hero', overrides: { eyebrow: 'DATARA Event' } },
      { type: 'rich_text', overrides: { eyebrow: 'Overview', heading: 'About This Event' } },
      { type: 'event_details', overrides: { eyebrow: 'Logistics', heading: 'Event Details' } },
      { type: 'schedule', overrides: { eyebrow: 'Programme', heading: 'Event Schedule' } },
      { type: 'registration', overrides: { eyebrow: 'Join In', heading: 'Registration' } },
    ],
  },
  technical_competition: {
    key: 'technical_competition',
    label: 'Technical Competition',
    description: 'Hero, About, Competition Details, Rules & Eligibility, Prizes, and Registration.',
    sections: [
      { type: 'hero', overrides: { eyebrow: 'Technical Competition' } },
      { type: 'rich_text', overrides: { eyebrow: 'Challenge', heading: 'About the Competition' } },
      { type: 'event_details', overrides: { eyebrow: 'Logistics', heading: 'Competition Info' } },
      { type: 'rules_eligibility', overrides: { eyebrow: 'Guidelines', heading: 'Rules & Eligibility' } },
      { type: 'prizes', overrides: { eyebrow: 'Rewards', heading: 'Prizes' } },
      { type: 'registration', overrides: { eyebrow: 'Compete', heading: 'Registration' } },
    ],
  },
  workshop: {
    key: 'workshop',
    label: 'Workshop',
    description: 'Hero, About, Speakers & Mentors, Schedule, Prerequisites, and Registration.',
    sections: [
      { type: 'hero', overrides: { eyebrow: 'Hands-on Workshop' } },
      { type: 'rich_text', overrides: { eyebrow: 'Overview', heading: 'What You Will Learn' } },
      { type: 'speakers_guests', overrides: { eyebrow: 'Resource Persons', heading: 'Speakers & Mentors' } },
      { type: 'schedule', overrides: { eyebrow: 'Agenda', heading: 'Workshop Schedule' } },
      { type: 'important_instructions', overrides: { eyebrow: 'Requirements', heading: 'Prerequisites & Setup' } },
      { type: 'registration', overrides: { eyebrow: 'Reserve Seat', heading: 'Registration' } },
    ],
  },
  hackathon: {
    key: 'hackathon',
    label: 'Hackathon',
    description: 'Hero, About, Metrics, Problem Tracks Card Collection, Schedule, Prizes, FAQs, Registration.',
    sections: [
      { type: 'hero', overrides: { eyebrow: 'Hackathon' } },
      { type: 'rich_text', overrides: { eyebrow: 'Overview', heading: 'About the Hackathon' } },
      {
        type: 'statistics',
        overrides: {
          eyebrow: 'Format',
          heading: 'Hackathon Snapshot',
          section_data: {
            stats: [
              { value: '24 Hrs', label: 'Build Sprint', note: 'Continuous hacking' },
              { value: '2–4', label: 'Team Size', note: 'Cross-disciplinary' },
              { value: 'Mentors', label: 'Live Support', note: 'Industry & faculty' },
            ],
          },
        },
      },
      {
        type: 'card_collection',
        overrides: {
          eyebrow: 'Tracks',
          heading: 'Problem Tracks & Challenges',
          layout_config: {
            cardLayout: 'featured',
            columns: 3,
            imageRatio: '16/9',
            imagePlacement: 'top',
            equalHeight: true,
            cardAlignment: 'center',
            defaultSort: 'manual',
            showBadge: true,
            showAction: true,
          },
        },
      },
      { type: 'schedule', overrides: { eyebrow: 'Timeline', heading: 'Hackathon Schedule' } },
      { type: 'prizes', overrides: { eyebrow: 'Awards', heading: 'Prizes & Perks' } },
      { type: 'faqs', overrides: { eyebrow: 'Questions', heading: 'FAQs' } },
      { type: 'registration', overrides: { eyebrow: 'Apply', heading: 'Team Registration' } },
    ],
  },
  department_day: {
    key: 'department_day',
    label: 'Department Day',
    description: 'Hero, About, Programme Schedule, Showcase Cards, Gallery, and Sponsors.',
    sections: [
      { type: 'hero', overrides: { eyebrow: "DATARA '27 Flagship" } },
      { type: 'rich_text', overrides: { eyebrow: 'Celebration', heading: 'About Department Day' } },
      { type: 'event_details', overrides: { eyebrow: 'Schedule & Venue', heading: 'Main Day Details' } },
      { type: 'schedule', overrides: { eyebrow: 'Agenda', heading: 'Programme Schedule' } },
      { type: 'card_collection', overrides: { eyebrow: 'Highlights', heading: 'Featured Activities' } },
      { type: 'gallery', overrides: { eyebrow: 'Moments', heading: 'Department Gallery' } },
      { type: 'partner_grid', overrides: { eyebrow: 'Partners', heading: 'Sponsors & Partners' } },
    ],
  },
  pro_show: {
    key: 'pro_show',
    label: 'Pro Show / Entertainment',
    description: 'Hero, About, Performing Artists (source-backed), Venue Details, Instructions, Registration.',
    sections: [
      { type: 'hero', overrides: { eyebrow: 'Live Entertainment' } },
      { type: 'rich_text', overrides: { eyebrow: 'The Experience', heading: 'About Pro Show' } },
      {
        type: 'artists',
        overrides: {
          eyebrow: 'Lineup',
          heading: 'Artists & Performers',
          source_config: { mode: 'source', sourceType: 'artists', filterByEvent: true },
        },
      },
      { type: 'event_details', overrides: { eyebrow: 'Stage Info', heading: 'Venue & Timings' } },
      { type: 'important_instructions', overrides: { eyebrow: 'Entry Guidelines', heading: 'Important Instructions' } },
      { type: 'registration', overrides: { eyebrow: 'Passes', heading: 'Entry & Passes' } },
    ],
  },
  award_ceremony: {
    key: 'award_ceremony',
    label: 'Award Ceremony',
    description: 'Hero, About, Award Categories & Awardees (source-backed), Ceremony Details, Gallery.',
    sections: [
      { type: 'hero', overrides: { eyebrow: 'Honours & Awards' } },
      { type: 'rich_text', overrides: { eyebrow: 'Mission', heading: 'About the Awards' } },
      {
        type: 'awards',
        overrides: {
          eyebrow: 'Categories',
          heading: 'Award Categories & Honourees',
          source_config: { mode: 'source', sourceType: 'award_categories' },
        },
      },
      { type: 'event_details', overrides: { eyebrow: 'Ceremony', heading: 'Ceremony Details' } },
      { type: 'gallery', overrides: { eyebrow: 'Highlights', heading: 'Ceremony Gallery' } },
    ],
  },
  technical_pre_events_hub: {
    key: 'technical_pre_events_hub',
    label: 'Technical Pre-Events Hub',
    description: 'Hero, Intro, Source-backed Competition Cards Grid, and Instructions.',
    sections: [
      { type: 'hero', overrides: { eyebrow: 'Pre-Events' } },
      { type: 'rich_text', overrides: { eyebrow: 'Overview', heading: 'About Technical Pre-Events' } },
      {
        type: 'card_collection',
        overrides: {
          eyebrow: 'Competitions',
          heading: 'Technical Competitions',
          layout_config: {
            cardLayout: 'poster',
            columns: 3,
            imageRatio: '16/9',
            imagePlacement: 'top',
            equalHeight: true,
            cardAlignment: 'center',
            defaultSort: 'manual',
            showBadge: true,
            showAction: true,
          },
          source_config: {
            mode: 'source',
            sourceType: 'technical_pre_events',
            filterByEvent: true,
          },
        },
      },
      { type: 'important_instructions', overrides: { eyebrow: 'Guidelines', heading: 'General Guidelines' } },
    ],
  },
  blank: {
    key: 'blank',
    label: 'Blank Page (Hero Only)',
    description: 'Minimal starting page with only a Hero section.',
    sections: [{ type: 'hero', overrides: { eyebrow: 'Event' } }],
  },
});

export const PAGE_TEMPLATE_LIST = Object.values(PAGE_TEMPLATES);

export function buildTemplateSections(templateKey, eventRow = null) {
  const tpl = PAGE_TEMPLATES[templateKey] || PAGE_TEMPLATES.general_event;
  return tpl.sections.map((entry, index) => {
    const meta = getSectionMeta(entry.type);
    const defaults = meta.defaultSection || {};
    const overrides = entry.overrides || {};
    const isHero = entry.type === 'hero';
    return {
      section_type: entry.type,
      eyebrow: overrides.eyebrow ?? defaults.eyebrow ?? '',
      heading:
        overrides.heading ??
        (isHero ? eventRow?.title || 'Event Title' : defaults.heading ?? meta.label),
      subheading:
        overrides.subheading ??
        (isHero ? eventRow?.subtitle || eventRow?.short_description || '' : defaults.subheading ?? ''),
      content:
        overrides.content ??
        (entry.type === 'rich_text' ? eventRow?.description || eventRow?.short_description || '' : defaults.content ?? ''),
      layout_config: { ...(defaults.layout_config || {}), ...(overrides.layout_config || {}) },
      source_config: { ...(defaults.source_config || {}), ...(overrides.source_config || {}) },
      section_data: { ...(defaults.section_data || {}), ...(overrides.section_data || {}) },
      is_visible: true,
      display_order: index,
      status: 'draft',
    };
  });
}

/**
 * Default sections when enabling an Individual Detail Page on a card.
 */
export function buildDefaultCardDetailSections(card = null) {
  const title = card?.title || 'Detail Page';
  const subtitle = card?.subtitle || card?.short_description || '';
  const description = card?.full_description || card?.short_description || '';
  return [
    {
      section_type: 'hero',
      eyebrow: card?.badge || 'Featured Detail',
      heading: title,
      subheading: subtitle,
      content: '',
      layout_config: { variant: 'detail', showBackLink: true },
      source_config: {},
      section_data: {},
      is_visible: true,
      display_order: 0,
      status: 'draft',
    },
    {
      section_type: 'rich_text',
      eyebrow: 'Overview',
      heading: 'About',
      subheading: '',
      content: description,
      layout_config: { alignment: 'left' },
      source_config: {},
      section_data: {},
      is_visible: true,
      display_order: 1,
      status: 'draft',
    },
    {
      section_type: 'registration',
      eyebrow: 'Participation',
      heading: 'Registration',
      subheading: '',
      content: '',
      layout_config: {},
      source_config: {},
      section_data: {
        buttonLabel: card?.action_label || 'Register Now',
        registrationUrl: card?.action_type === 'registration_url' ? card?.action_url || '' : '',
        deadlineLabel: '',
        instructions: '',
      },
      is_visible: true,
      display_order: 2,
      status: 'draft',
    },
  ];
}

export function slugifyBuilderText(value) {
  if (typeof value !== 'string') return '';
  return value
    .toLowerCase()
    .trim()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}
