import { supabase } from '../lib/supabaseClient';

export const DATARA_TIMEZONE = 'Asia/Kolkata';
export const DATARA_PUBLIC_MEDIA_BUCKET = 'datara-public-media';
export const DATARA_PRIVATE_STAGING_BUCKET = 'datara-private-staging';

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_STORAGE_PATH_REGEX = /^[^\s\0<>:"\\|?*]+$/;

const EVENT_CATEGORY_LABELS = {
  main_event: 'Main Event',
  award_ceremony: 'Award Ceremony',
  entertainment: 'Entertainment',
  pre_event: 'Technical Pre-events',
  general: 'General',
};

const ANNOUNCEMENT_CATEGORY_LABELS = {
  general: 'General',
  schedule_update: 'Schedule Update',
  event_update: 'Event Update',
  registration: 'Registration',
  important_notice: 'Important Notice',
};

const PARTNER_TYPE_LABELS = {
  sponsor: 'Sponsor',
  partner: 'Partner',
  institutional: 'Institutional Partner',
  community: 'Community Partner',
  media: 'Media Partner',
};

const GALLERY_MEDIA_TYPES = new Set(['image', 'video']);
const ALLOWED_EVENT_CATEGORIES = new Set(Object.keys(EVENT_CATEGORY_LABELS));
const ALLOWED_ANNOUNCEMENT_CATEGORIES = new Set(
  Object.keys(ANNOUNCEMENT_CATEGORY_LABELS)
);
const ALLOWED_PARTNER_TYPES = new Set(Object.keys(PARTNER_TYPE_LABELS));

function createClientError(message, cause = null) {
  const err = new Error(message);
  if (cause) {
    err.cause = cause;
    if (cause.code) err.code = cause.code;
  }
  return err;
}

function getConfiguredClient() {
  if (!supabase) {
    return {
      client: null,
      error: createClientError(
        'Supabase client is not configured. Ensure REACT_APP_SUPABASE_URL and REACT_APP_SUPABASE_ANON_KEY are set.'
      ),
    };
  }
  return { client: supabase, error: null };
}

function normalizeQueryError(error, context) {
  return createClientError(
    error?.message ? `${context}: ${error.message}` : `${context} failed.`,
    error
  );
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isSafeHttpUrl(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function sanitizeSafeUrl(value) {
  return isSafeHttpUrl(value) ? value.trim() : null;
}

function sanitizeString(value, maxLength = 500) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLength);
}

function sanitizeUrlRecord(rawRecord, allowedKeys) {
  if (!isPlainObject(rawRecord)) return {};
  const result = {};
  for (const key of allowedKeys) {
    const safe = sanitizeSafeUrl(rawRecord[key]);
    if (safe) {
      result[key] = safe;
    }
  }
  return result;
}

function formatIstDateKey(isoString) {
  if (!isoString) return 'unscheduled';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'unscheduled';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: DATARA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function formatIstDateLabel(isoString) {
  if (!isoString) return 'Date To Be Announced';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Date To Be Announced';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: DATARA_TIMEZONE,
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function formatIstTime(isoString) {
  if (!isoString) return null;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('en-US', {
    timeZone: DATARA_TIMEZONE,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

function formatEventTimeRange(startAt, endAt) {
  const start = formatIstTime(startAt);
  const end = formatIstTime(endAt);
  if (start && end) return `${start} – ${end}`;
  if (start) return start;
  return null;
}

function normalizeEvent(row, index) {
  const slug = row.slug;
  const categoryKey = row.category || 'general';
  const posterUrl = resolvePublicMediaUrl(
    row.poster_bucket,
    row.poster_path,
    row.poster_external_url
  );
  const landscapeBannerUrl = resolvePublicMediaUrl(
    row.landscape_banner_bucket,
    row.landscape_banner_path,
    row.landscape_banner_external_url
  );
  const portraitBannerUrl = resolvePublicMediaUrl(
    row.portrait_banner_bucket,
    row.portrait_banner_path,
    row.portrait_banner_external_url
  );
  const formattedTime = formatEventTimeRange(row.start_at, row.end_at);

  return {
    id: row.id,
    number:
      typeof row.display_order === 'number' && row.display_order > 0
        ? String(row.display_order).padStart(2, '0')
        : String(index + 1).padStart(2, '0'),
    slug,
    route: `/datara/events/${slug}`,
    title: row.title,
    subtitle: row.subtitle || null,
    category: EVENT_CATEGORY_LABELS[categoryKey] || categoryKey,
    categoryKey,
    shortDescription: row.short_description || '',
    summary: row.short_description || '',
    description: row.description || row.short_description || '',
    additionalDetails: row.additional_details || null,
    poster: posterUrl,
    posterAlt: row.poster_alt || (row.title ? `${row.title} poster` : null),
    landscapeBanner: landscapeBannerUrl,
    landscapeBannerAlt:
      row.landscape_banner_alt || (row.title ? `${row.title} landscape banner` : null),
    portraitBanner: portraitBannerUrl,
    portraitBannerAlt:
      row.portrait_banner_alt || (row.title ? `${row.title} portrait banner` : null),
    startAt: row.start_at || null,
    endAt: row.end_at || null,
    date: row.date_label || (row.start_at ? formatIstDateLabel(row.start_at) : 'TBD'),
    time: formattedTime,
    timezone: row.timezone || DATARA_TIMEZONE,
    venue: row.venue || 'TBD',
    eligibility: row.eligibility || 'TBD',
    registrationUrl: sanitizeSafeUrl(row.registration_url),
    isFeatured: Boolean(row.is_featured),
    showInRoadmap: row.show_in_roadmap !== false,
    displayOrder: row.display_order ?? index,
    publishStatus: row.status || 'published',
    publishedAt: row.published_at || null,
  };
}

function normalizeScheduleItem(row) {
  const startTime = row.start_at
    ? formatIstTime(row.start_at)
    : row.time_label || 'To Be Announced';
  const endTime = row.end_at ? formatIstTime(row.end_at) : null;

  return {
    id: row.id,
    eventId: row.event_id || null,
    title: row.title,
    description: row.description || null,
    startAt: row.start_at || null,
    endAt: row.end_at || null,
    startTime: startTime || 'To Be Announced',
    endTime,
    timeLabel: row.time_label || null,
    timezone: DATARA_TIMEZONE,
    venue: row.venue || 'To Be Announced',
    speakerOrLead: row.speaker_or_lead || null,
    displayOrder: row.display_order ?? 0,
  };
}

function normalizeAnnouncement(row) {
  const categoryKey = row.category || 'general';
  return {
    id: row.id,
    eventId: row.event_id || null,
    title: row.title,
    slug: row.slug || null,
    summary: row.summary || '',
    body: row.body || '',
    category: ANNOUNCEMENT_CATEGORY_LABELS[categoryKey] || categoryKey,
    categoryKey,
    mediaUrl: resolvePublicMediaUrl(row.media_bucket, row.media_path, null),
    mediaAlt: row.media_alt || null,
    attachmentUrl: resolvePublicMediaUrl(
      row.attachment_bucket,
      row.attachment_path,
      null
    ),
    externalLink: sanitizeSafeUrl(row.external_link),
    pinned: Boolean(row.is_pinned),
    publishedAt: row.published_at || null,
    expiresAt: row.expires_at || null,
  };
}

function normalizePartner(row) {
  const partnerType = row.partner_type || 'partner';
  return {
    id: row.id,
    name: row.name,
    partnerType,
    tier: row.tier || null,
    category: row.tier || PARTNER_TYPE_LABELS[partnerType] || partnerType,
    logoUrl: resolvePublicMediaUrl(
      row.logo_bucket,
      row.logo_path,
      row.logo_external_url
    ),
    logoAlt: row.logo_alt || `${row.name} logo`,
    websiteUrl: sanitizeSafeUrl(row.website_url),
    description: row.description || null,
    displayOrder: row.display_order ?? 0,
  };
}

function normalizeGalleryItem(row) {
  return {
    id: row.id,
    eventId: row.event_id || null,
    title: row.title,
    caption: row.caption || null,
    alt: row.alt_text || row.title,
    mediaType: row.media_type,
    album: row.album_or_category || null,
    url: resolvePublicMediaUrl(
      row.media_bucket,
      row.media_path,
      row.external_media_url
    ),
    thumbnailUrl: resolvePublicMediaUrl(
      row.thumbnail_bucket,
      row.thumbnail_path,
      null
    ),
    mimeType: row.mime_type || null,
    fileSizeBytes: row.file_size_bytes ?? null,
    width: row.width ?? null,
    height: row.height ?? null,
    durationSeconds: row.duration_seconds ?? null,
    isFeatured: Boolean(row.is_featured),
    displayOrder: row.display_order ?? 0,
  };
}

function normalizeAwardee(row) {
  return {
    id: row.id,
    categoryId: row.category_id,
    name: row.name,
    designation: row.designation_or_role || null,
    organisation: row.organization || null,
    bio: row.bio || null,
    achievementSummary: row.achievement_summary || null,
    photoUrl: resolvePublicMediaUrl(row.photo_bucket, row.photo_path, null),
    photoAlt: row.photo_alt || `${row.name} portrait`,
    editionYear: row.edition_year || null,
    displayOrder: row.display_order ?? 0,
  };
}

function normalizeArtist(row) {
  return {
    id: row.id,
    eventId: row.event_id || null,
    name: row.name,
    stageName: row.stage_name || null,
    genreOrRole: row.genre_or_role || null,
    bio: row.bio || null,
    photoUrl: resolvePublicMediaUrl(row.photo_bucket, row.photo_path, null),
    photoAlt: row.photo_alt || `${row.stage_name || row.name} photo`,
    bannerUrl: resolvePublicMediaUrl(row.banner_bucket, row.banner_path, null),
    performanceStartAt: row.performance_start_at || null,
    performanceEndAt: row.performance_end_at || null,
    performanceTime: formatEventTimeRange(
      row.performance_start_at,
      row.performance_end_at
    ),
    venue: row.venue || 'TBD',
    socialLinks: sanitizeUrlRecord(row.social_links, [
      'instagram',
      'youtube',
      'spotify',
      'website',
      'x',
    ]),
    isHeadliner: Boolean(row.is_headliner),
    displayOrder: row.display_order ?? 0,
  };
}

function extractUrlSetting(raw) {
  if (typeof raw === 'string') return sanitizeSafeUrl(raw);
  if (isPlainObject(raw)) return sanitizeSafeUrl(raw.url);
  return null;
}

function extractCoordinatorList(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter(isPlainObject)
    .map((entry) => ({
      name: sanitizeString(entry.name, 120),
      role: sanitizeString(entry.role, 80),
      phone: sanitizeString(entry.phone, 30),
    }))
    .filter((entry) => entry.name);
}

/**
 * Explicit allowlist of public site-settings keys and field extractors.
 * Prevents unexpected or sensitive nested JSONB attributes from reaching the UI.
 */
const PUBLIC_SITE_SETTINGS_EXTRACTORS = {
  hacknsky_url: extractUrlSetting,
  delta_url: extractUrlSetting,
  contact_email: (raw) => {
    const email = isPlainObject(raw) ? raw.email : raw;
    if (typeof email !== 'string') return null;
    const trimmed = email.trim();
    return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed) ? trimmed : null;
  },
  official_links: (raw) =>
    sanitizeUrlRecord(raw, [
      'hacknsky',
      'delta',
      'website',
      'instagram',
      'linkedin',
      'youtube',
    ]),
  social_links: (raw) =>
    sanitizeUrlRecord(raw, [
      'instagram',
      'linkedin',
      'youtube',
      'github',
      'x',
      'website',
    ]),
  event_dates: (raw) => {
    if (!isPlainObject(raw)) return null;
    return {
      period: sanitizeString(raw.period, 120),
      mainDay: sanitizeString(raw.main_day ?? raw.mainDay, 120),
      mainDayIso: sanitizeString(raw.main_day_iso ?? raw.mainDayIso, 40),
      mainDayEndIso: sanitizeString(
        raw.main_day_end_iso ?? raw.mainDayEndIso,
        40
      ),
      timezone: DATARA_TIMEZONE,
    };
  },
  venue_info: (raw) => {
    if (!isPlainObject(raw)) return null;
    return {
      organiser: sanitizeString(raw.organiser ?? raw.organizer, 200),
      department: sanitizeString(raw.department, 200),
      institution: sanitizeString(raw.institution ?? raw.college, 200),
      location: sanitizeString(raw.location, 200),
    };
  },
  coordinators: (raw) => {
    if (!isPlainObject(raw)) return null;
    return {
      faculty: extractCoordinatorList(raw.faculty),
      student: extractCoordinatorList(raw.student),
    };
  },
  registration_status: (raw) => {
    if (!isPlainObject(raw)) return null;
    return {
      isOpen: Boolean(raw.is_open ?? raw.isOpen),
      label: sanitizeString(raw.label, 80),
      externalUrl: sanitizeSafeUrl(raw.external_url ?? raw.externalUrl),
    };
  },
};

export const ALLOWED_PUBLIC_SITE_SETTING_KEYS = Object.freeze(
  Object.keys(PUBLIC_SITE_SETTINGS_EXTRACTORS)
);

/**
 * Resolves a safe public media URL.
 * Only resolves Storage paths inside `datara-public-media` or valid HTTP/HTTPS external URLs.
 * Never resolves `datara-private-staging` or non-HTTP(S) schemes.
 *
 * @param {string|null|undefined} bucket - Storage bucket identifier.
 * @param {string|null|undefined} path - Object key within the bucket.
 * @param {string|null|undefined} [externalUrl] - Optional fallback HTTP/HTTPS URL.
 * @returns {string|null} Public URL or `null` when unavailable/unsafe.
 */
export function resolvePublicMediaUrl(bucket, path, externalUrl = null) {
  if (bucket === DATARA_PRIVATE_STAGING_BUCKET) {
    return null;
  }

  if (bucket) {
    if (bucket !== DATARA_PUBLIC_MEDIA_BUCKET) {
      return null;
    }

    if (typeof path !== 'string') {
      return null;
    }

    const cleanPath = path.trim().replace(/^\/+/, '');
    if (
      !cleanPath ||
      cleanPath.includes('..') ||
      !SAFE_STORAGE_PATH_REGEX.test(cleanPath) ||
      !supabase
    ) {
      return null;
    }

    const { data } = supabase.storage
      .from(DATARA_PUBLIC_MEDIA_BUCKET)
      .getPublicUrl(cleanPath);

    return sanitizeSafeUrl(data?.publicUrl);
  }

  return sanitizeSafeUrl(externalUrl);
}

/**
 * Fetches publicly visible DATARA events from `datara_public_events`.
 *
 * @param {Object} [options]
 * @param {'main_event'|'award_ceremony'|'entertainment'|'pre_event'|'general'} [options.category]
 * @param {boolean} [options.featuredOnly=false]
 * @returns {Promise<{ data: Array<Object>|null, error: Error|null }>}
 */
export async function getPublicEvents(options = {}) {
  if (!isPlainObject(options)) {
    return {
      data: null,
      error: createClientError('Options must be a plain object.'),
    };
  }

  const { category, featuredOnly = false } = options;

  if (category !== undefined && category !== null) {
    if (typeof category !== 'string' || !ALLOWED_EVENT_CATEGORIES.has(category)) {
      return {
        data: null,
        error: createClientError('Invalid event category filter.'),
      };
    }
  }

  if (typeof featuredOnly !== 'boolean') {
    return {
      data: null,
      error: createClientError('featuredOnly must be a boolean.'),
    };
  }

  const { client, error: clientError } = getConfiguredClient();
  if (clientError) return { data: null, error: clientError };

  let query = client
    .from('datara_public_events')
    .select(
      'id, slug, title, subtitle, category, short_description, description, additional_details, poster_bucket, poster_path, poster_external_url, poster_alt, landscape_banner_bucket, landscape_banner_path, landscape_banner_external_url, landscape_banner_alt, portrait_banner_bucket, portrait_banner_path, portrait_banner_external_url, portrait_banner_alt, start_at, end_at, date_label, timezone, venue, eligibility, registration_url, is_featured, show_in_roadmap, display_order, status, published_at'
    )
    .order('is_featured', { ascending: false })
    .order('display_order', { ascending: true })
    .order('start_at', { ascending: true, nullsFirst: false });

  if (category) {
    query = query.eq('category', category);
  }
  if (featuredOnly) {
    query = query.eq('is_featured', true);
  }

  const { data, error } = await query;
  if (error) {
    return {
      data: null,
      error: normalizeQueryError(error, 'Failed to load DATARA events'),
    };
  }

  const rows = Array.isArray(data) ? data : [];
  return {
    data: rows.map((row, idx) => normalizeEvent(row, idx)),
    error: null,
  };
}

/**
 * Fetches a single publicly visible DATARA event by slug from `datara_public_events`.
 *
 * @param {string} slug - Lowercase hyphenated event slug.
 * @returns {Promise<{ data: Object|null, error: Error|null }>}
 */
export async function getPublicEventBySlug(slug) {
  if (typeof slug !== 'string' || !SLUG_REGEX.test(slug.trim())) {
    return {
      data: null,
      error: createClientError('A valid event slug is required.'),
    };
  }

  const { client, error: clientError } = getConfiguredClient();
  if (clientError) return { data: null, error: clientError };

  const { data, error } = await client
    .from('datara_public_events')
    .select(
      'id, slug, title, subtitle, category, short_description, description, additional_details, poster_bucket, poster_path, poster_external_url, poster_alt, landscape_banner_bucket, landscape_banner_path, landscape_banner_external_url, landscape_banner_alt, portrait_banner_bucket, portrait_banner_path, portrait_banner_external_url, portrait_banner_alt, start_at, end_at, date_label, timezone, venue, eligibility, registration_url, is_featured, show_in_roadmap, display_order, status, published_at'
    )
    .eq('slug', slug.trim())
    .maybeSingle();

  if (error) {
    return {
      data: null,
      error: normalizeQueryError(error, 'Failed to load DATARA event'),
    };
  }

  return {
    data: data ? normalizeEvent(data, 0) : null,
    error: null,
  };
}

/**
 * Fetches published schedules from `datara_public_schedules` and groups them
 * chronologically by `Asia/Kolkata` date to match `ScheduleList`.
 *
 * @param {Object} [options]
 * @param {string} [options.eventId] - Optional parent event UUID filter.
 * @returns {Promise<{ data: { groups: Array<Object>, isEmpty: boolean }|null, error: Error|null }>}
 */
export async function getPublicSchedules(options = {}) {
  if (!isPlainObject(options)) {
    return {
      data: null,
      error: createClientError('Options must be a plain object.'),
    };
  }

  const { eventId } = options;
  if (eventId !== undefined && eventId !== null) {
    if (typeof eventId !== 'string' || !UUID_REGEX.test(eventId.trim())) {
      return {
        data: null,
        error: createClientError('eventId must be a valid UUID.'),
      };
    }
  }

  const { client, error: clientError } = getConfiguredClient();
  if (clientError) return { data: null, error: clientError };

  let query = client
    .from('datara_public_schedules')
    .select(
      'id, event_id, title, description, start_at, end_at, time_label, timezone, venue, speaker_or_lead, display_order'
    )
    .order('start_at', { ascending: true, nullsFirst: false })
    .order('display_order', { ascending: true });

  if (eventId) {
    query = query.eq('event_id', eventId.trim());
  }

  const { data, error } = await query;
  if (error) {
    return {
      data: null,
      error: normalizeQueryError(error, 'Failed to load DATARA schedule'),
    };
  }

  const rows = Array.isArray(data) ? data : [];
  const groupsMap = new Map();

  for (const row of rows) {
    const dateKey = formatIstDateKey(row.start_at);
    const dateLabel = row.start_at
      ? formatIstDateLabel(row.start_at)
      : 'Schedule Details To Be Announced';

    if (!groupsMap.has(dateKey)) {
      groupsMap.set(dateKey, {
        dateKey,
        dateLabel,
        items: [],
      });
    }
    groupsMap.get(dateKey).items.push(normalizeScheduleItem(row));
  }

  const groups = Array.from(groupsMap.values());
  return {
    data: {
      groups,
      isEmpty: rows.length === 0,
    },
    error: null,
  };
}

/**
 * Fetches publicly visible announcements from `datara_public_announcements`.
 * Ordered by pinned status first, then `published_at` descending.
 *
 * @param {Object} [options]
 * @param {'general'|'schedule_update'|'event_update'|'registration'|'important_notice'} [options.category]
 * @param {number} [options.limit] - Optional max records (1–100).
 * @returns {Promise<{ data: Array<Object>|null, error: Error|null }>}
 */
export async function getPublicAnnouncements(options = {}) {
  if (!isPlainObject(options)) {
    return {
      data: null,
      error: createClientError('Options must be a plain object.'),
    };
  }

  const { category, limit } = options;

  if (category !== undefined && category !== null) {
    if (
      typeof category !== 'string' ||
      !ALLOWED_ANNOUNCEMENT_CATEGORIES.has(category)
    ) {
      return {
        data: null,
        error: createClientError('Invalid announcement category filter.'),
      };
    }
  }

  if (limit !== undefined && limit !== null) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      return {
        data: null,
        error: createClientError(
          'limit must be an integer between 1 and 100.'
        ),
      };
    }
  }

  const { client, error: clientError } = getConfiguredClient();
  if (clientError) return { data: null, error: clientError };

  let query = client
    .from('datara_public_announcements')
    .select(
      'id, event_id, title, slug, summary, body, category, media_bucket, media_path, media_alt, attachment_bucket, attachment_path, external_link, is_pinned, published_at, expires_at'
    )
    .order('is_pinned', { ascending: false })
    .order('published_at', { ascending: false, nullsFirst: false });

  if (category) {
    query = query.eq('category', category);
  }
  if (limit) {
    query = query.limit(limit);
  }

  const { data, error } = await query;
  if (error) {
    return {
      data: null,
      error: normalizeQueryError(error, 'Failed to load DATARA announcements'),
    };
  }

  const rows = Array.isArray(data) ? data : [];
  return {
    data: rows.map(normalizeAnnouncement),
    error: null,
  };
}

/**
 * Fetches approved partners and sponsors from `datara_public_partners`.
 *
 * @param {Object} [options]
 * @param {'sponsor'|'partner'|'institutional'|'community'|'media'} [options.partnerType]
 * @returns {Promise<{ data: Array<Object>|null, error: Error|null }>}
 */
export async function getPublicPartners(options = {}) {
  if (!isPlainObject(options)) {
    return {
      data: null,
      error: createClientError('Options must be a plain object.'),
    };
  }

  const { partnerType } = options;
  if (partnerType !== undefined && partnerType !== null) {
    if (
      typeof partnerType !== 'string' ||
      !ALLOWED_PARTNER_TYPES.has(partnerType)
    ) {
      return {
        data: null,
        error: createClientError('Invalid partnerType filter.'),
      };
    }
  }

  const { client, error: clientError } = getConfiguredClient();
  if (clientError) return { data: null, error: clientError };

  let query = client
    .from('datara_public_partners')
    .select(
      'id, name, partner_type, tier, logo_bucket, logo_path, logo_external_url, logo_alt, website_url, description, display_order'
    )
    .order('display_order', { ascending: true })
    .order('name', { ascending: true });

  if (partnerType) {
    query = query.eq('partner_type', partnerType);
  }

  const { data, error } = await query;
  if (error) {
    return {
      data: null,
      error: normalizeQueryError(error, 'Failed to load DATARA partners'),
    };
  }

  const rows = Array.isArray(data) ? data : [];
  return {
    data: rows.map(normalizePartner),
    error: null,
  };
}

/**
 * Fetches approved, permission-confirmed gallery items from `datara_public_gallery`.
 *
 * @param {Object} [options]
 * @param {string} [options.album]
 * @param {'image'|'video'} [options.mediaType]
 * @param {boolean} [options.featuredOnly=false]
 * @returns {Promise<{ data: Array<Object>|null, error: Error|null }>}
 */
export async function getPublicGallery(options = {}) {
  if (!isPlainObject(options)) {
    return {
      data: null,
      error: createClientError('Options must be a plain object.'),
    };
  }

  const { album, mediaType, featuredOnly = false } = options;

  if (album !== undefined && album !== null && typeof album !== 'string') {
    return {
      data: null,
      error: createClientError('album must be a string.'),
    };
  }

  if (mediaType !== undefined && mediaType !== null) {
    if (typeof mediaType !== 'string' || !GALLERY_MEDIA_TYPES.has(mediaType)) {
      return {
        data: null,
        error: createClientError("mediaType must be 'image' or 'video'."),
      };
    }
  }

  if (typeof featuredOnly !== 'boolean') {
    return {
      data: null,
      error: createClientError('featuredOnly must be a boolean.'),
    };
  }

  const { client, error: clientError } = getConfiguredClient();
  if (clientError) return { data: null, error: clientError };

  let query = client
    .from('datara_public_gallery')
    .select(
      'id, event_id, title, caption, alt_text, media_type, album_or_category, media_bucket, media_path, external_media_url, thumbnail_bucket, thumbnail_path, mime_type, file_size_bytes, width, height, duration_seconds, is_featured, display_order'
    )
    .order('is_featured', { ascending: false })
    .order('display_order', { ascending: true })
    .order('title', { ascending: true });

  if (album && album.trim()) {
    query = query.eq('album_or_category', album.trim());
  }
  if (mediaType) {
    query = query.eq('media_type', mediaType);
  }
  if (featuredOnly) {
    query = query.eq('is_featured', true);
  }

  const { data, error } = await query;
  if (error) {
    return {
      data: null,
      error: normalizeQueryError(error, 'Failed to load DATARA gallery'),
    };
  }

  const rows = Array.isArray(data) ? data : [];
  return {
    data: rows.map(normalizeGalleryItem),
    error: null,
  };
}

/**
 * Fetches published Women in Excellence award categories and awardees from
 * `datara_public_award_categories` and `datara_public_awardees`.
 *
 * @returns {Promise<{ data: { categories: Array<Object>, awardees: Array<Object> }|null, error: Error|null }>}
 */
export async function getPublicAwards() {
  const { client, error: clientError } = getConfiguredClient();
  if (clientError) return { data: null, error: clientError };

  const [categoriesResult, awardeesResult] = await Promise.all([
    client
      .from('datara_public_award_categories')
      .select(
        'id, name, slug, description, badge_bucket, badge_path, display_order'
      )
      .order('display_order', { ascending: true })
      .order('name', { ascending: true }),
    client
      .from('datara_public_awardees')
      .select(
        'id, category_id, name, designation_or_role, organization, bio, achievement_summary, photo_bucket, photo_path, photo_alt, edition_year, display_order'
      )
      .order('display_order', { ascending: true })
      .order('name', { ascending: true }),
  ]);

  if (categoriesResult.error) {
    return {
      data: null,
      error: normalizeQueryError(
        categoriesResult.error,
        'Failed to load DATARA award categories'
      ),
    };
  }

  if (awardeesResult.error) {
    return {
      data: null,
      error: normalizeQueryError(
        awardeesResult.error,
        'Failed to load DATARA awardees'
      ),
    };
  }

  const categoryRows = Array.isArray(categoriesResult.data)
    ? categoriesResult.data
    : [];
  const awardeeRows = Array.isArray(awardeesResult.data)
    ? awardeesResult.data
    : [];

  const normalizedAwardees = awardeeRows.map(normalizeAwardee);
  const awardeesByCategory = new Map();

  for (const awardee of normalizedAwardees) {
    if (!awardeesByCategory.has(awardee.categoryId)) {
      awardeesByCategory.set(awardee.categoryId, []);
    }
    awardeesByCategory.get(awardee.categoryId).push(awardee);
  }

  const categories = categoryRows.map((cat) => ({
    id: cat.id,
    name: cat.name,
    slug: cat.slug,
    description: cat.description || null,
    badgeUrl: resolvePublicMediaUrl(cat.badge_bucket, cat.badge_path, null),
    displayOrder: cat.display_order ?? 0,
    awardees: awardeesByCategory.get(cat.id) || [],
  }));

  return {
    data: {
      categories,
      awardees: normalizedAwardees,
    },
    error: null,
  };
}

/**
 * Fetches published Pro Show artists from `datara_public_artists`.
 *
 * @param {Object} [options]
 * @param {string} [options.eventId] - Optional parent event UUID filter.
 * @returns {Promise<{ data: Array<Object>|null, error: Error|null }>}
 */
export async function getPublicArtists(options = {}) {
  if (!isPlainObject(options)) {
    return {
      data: null,
      error: createClientError('Options must be a plain object.'),
    };
  }

  const { eventId } = options;
  if (eventId !== undefined && eventId !== null) {
    if (typeof eventId !== 'string' || !UUID_REGEX.test(eventId.trim())) {
      return {
        data: null,
        error: createClientError('eventId must be a valid UUID.'),
      };
    }
  }

  const { client, error: clientError } = getConfiguredClient();
  if (clientError) return { data: null, error: clientError };

  let query = client
    .from('datara_public_artists')
    .select(
      'id, event_id, name, stage_name, genre_or_role, bio, photo_bucket, photo_path, photo_alt, banner_bucket, banner_path, performance_start_at, performance_end_at, venue, social_links, is_headliner, display_order'
    )
    .order('is_headliner', { ascending: false })
    .order('display_order', { ascending: true })
    .order('name', { ascending: true });

  if (eventId) {
    query = query.eq('event_id', eventId.trim());
  }

  const { data, error } = await query;
  if (error) {
    return {
      data: null,
      error: normalizeQueryError(error, 'Failed to load DATARA artists'),
    };
  }

  const rows = Array.isArray(data) ? data : [];
  return {
    data: rows.map(normalizeArtist),
    error: null,
  };
}

function normalizeTechnicalPreEvent(row, index) {
  const posterUrl = resolvePublicMediaUrl(
    row.poster_bucket,
    row.poster_path,
    row.poster_external_url
  );
  const landscapeBannerUrl = resolvePublicMediaUrl(
    row.landscape_banner_bucket,
    row.landscape_banner_path,
    row.landscape_banner_external_url
  );
  const portraitBannerUrl = resolvePublicMediaUrl(
    row.portrait_banner_bucket,
    row.portrait_banner_path,
    row.portrait_banner_external_url
  );

  return {
    id: row.id,
    parentEventId: row.parent_event_id || null,
    title: row.title,
    slug: row.slug,
    route: `/datara/events/technical-pre-events/${row.slug}`,
    competitionType: row.competition_type || null,
    shortDescription: row.short_description || null,
    description: row.description || null,
    poster: posterUrl,
    posterAlt: row.poster_alt || (row.title ? `${row.title} poster` : null),
    landscapeBanner: landscapeBannerUrl,
    landscapeBannerAlt:
      row.landscape_banner_alt || (row.title ? `${row.title} landscape banner` : null),
    portraitBanner: portraitBannerUrl,
    portraitBannerAlt:
      row.portrait_banner_alt || (row.title ? `${row.title} portrait banner` : null),
    competitionDate: row.competition_date || null,
    startTime: row.start_time || null,
    endTime: row.end_time || null,
    timezone: row.timezone || DATARA_TIMEZONE,
    venue: row.venue || null,
    eligibility: row.eligibility || null,
    maxTeamSize: typeof row.max_team_size === 'number' ? row.max_team_size : null,
    rulesAndGuidelines: row.rules_and_guidelines || null,
    participationInstructions: row.participation_instructions || null,
    highlights: row.highlights || null,
    prizeInfo: row.prize_info || null,
    additionalDetails: row.additional_details || null,
    registrationEnabled: Boolean(row.registration_enabled),
    registrationUrl: sanitizeSafeUrl(row.registration_url),
    registrationDeadline: row.registration_deadline || null,
    registrationInstructions: row.registration_instructions || null,
    coordinatorName: row.coordinator_name || null,
    coordinatorEmail: row.coordinator_email || null,
    coordinatorPhone: row.coordinator_phone || null,
    displayOrder: row.display_order ?? index,
  };
}

const PUBLIC_TECHNICAL_PRE_EVENT_COLUMNS =
  'id, parent_event_id, title, slug, competition_type, short_description, description, poster_bucket, poster_path, poster_external_url, poster_alt, landscape_banner_bucket, landscape_banner_path, landscape_banner_external_url, landscape_banner_alt, portrait_banner_bucket, portrait_banner_path, portrait_banner_external_url, portrait_banner_alt, competition_date, start_time, end_time, timezone, venue, eligibility, max_team_size, rules_and_guidelines, participation_instructions, highlights, prize_info, additional_details, registration_enabled, registration_url, registration_deadline, registration_instructions, coordinator_name, coordinator_email, coordinator_phone, display_order';

/**
 * Fetches published technical pre-event competitions from `datara_public_technical_pre_events`.
 *
 * @param {Object} [options]
 * @param {string} [options.parentEventId]
 * @returns {Promise<{ data: Array<Object>|null, error: Error|null }>}
 */
export async function getPublicTechnicalPreEvents(options = {}) {
  if (!isPlainObject(options)) {
    return {
      data: null,
      error: createClientError('Options must be a plain object.'),
    };
  }

  const { parentEventId } = options;
  if (parentEventId !== undefined && parentEventId !== null) {
    if (typeof parentEventId !== 'string' || !UUID_REGEX.test(parentEventId.trim())) {
      return {
        data: null,
        error: createClientError('parentEventId must be a valid UUID.'),
      };
    }
  }

  const { client, error: clientError } = getConfiguredClient();
  if (clientError) return { data: null, error: clientError };

  let query = client
    .from('datara_public_technical_pre_events')
    .select(PUBLIC_TECHNICAL_PRE_EVENT_COLUMNS)
    .order('display_order', { ascending: true })
    .order('competition_date', { ascending: true })
    .order('start_time', { ascending: true })
    .order('title', { ascending: true });

  if (parentEventId) {
    query = query.eq('parent_event_id', parentEventId.trim());
  }

  const { data, error } = await query;
  if (error) {
    return {
      data: null,
      error: normalizeQueryError(error, 'Failed to load DATARA technical pre-events'),
    };
  }

  const rows = Array.isArray(data) ? data : [];
  return {
    data: rows.map((row, idx) => normalizeTechnicalPreEvent(row, idx)),
    error: null,
  };
}

/**
 * Fetches one published technical pre-event competition by slug from `datara_public_technical_pre_events`.
 *
 * @param {string} slug
 * @returns {Promise<{ data: Object|null, error: Error|null }>}
 */
export async function getPublicTechnicalPreEventBySlug(slug) {
  if (typeof slug !== 'string' || !SLUG_REGEX.test(slug.trim())) {
    return {
      data: null,
      error: createClientError('Invalid competition slug.'),
    };
  }

  const { client, error: clientError } = getConfiguredClient();
  if (clientError) return { data: null, error: clientError };

  const { data, error } = await client
    .from('datara_public_technical_pre_events')
    .select(PUBLIC_TECHNICAL_PRE_EVENT_COLUMNS)
    .eq('slug', slug.trim())
    .maybeSingle();

  if (error) {
    return {
      data: null,
      error: normalizeQueryError(error, 'Failed to load DATARA technical competition'),
    };
  }

  return {
    data: data ? normalizeTechnicalPreEvent(data, 0) : null,
    error: null,
  };
}

/**
 * Fetches allowlisted public site settings from `datara_public_site_settings`.
 * Drops unapproved keys and strips unexpected JSONB attributes.
 *
 * @returns {Promise<{ data: Record<string, any>|null, error: Error|null }>}
 */
export async function getPublicSiteSettings() {
  const { client, error: clientError } = getConfiguredClient();
  if (clientError) return { data: null, error: clientError };

  const { data, error } = await client
    .from('datara_public_site_settings')
    .select('setting_key, setting_value')
    .in('setting_key', ALLOWED_PUBLIC_SITE_SETTING_KEYS);

  if (error) {
    return {
      data: null,
      error: normalizeQueryError(error, 'Failed to load DATARA site settings'),
    };
  }

  const rows = Array.isArray(data) ? data : [];
  const filteredSettings = {};

  for (const row of rows) {
    const extractor = PUBLIC_SITE_SETTINGS_EXTRACTORS[row.setting_key];
    if (!extractor) continue;
    const extracted = extractor(row.setting_value);
    if (extracted !== null && extracted !== undefined) {
      filteredSettings[row.setting_key] = extracted;
    }
  }

  return {
    data: filteredSettings,
    error: null,
  };
}

const ENQUIRY_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function createEnquiryError(message, { code = 'ENQUIRY_ERROR', status = null, fieldErrors = null, cause = null } = {}) {
  const err = createClientError(message, cause);
  err.code = code;
  if (status !== null) err.status = status;
  if (fieldErrors) err.fieldErrors = fieldErrors;
  return err;
}

function normalizeOptionalFormText(value) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

async function parseFunctionsError(error) {
  const status = typeof error?.context?.status === 'number' ? error.context.status : null;
  let parsedBody = null;

  if (error?.context && typeof error.context.json === 'function') {
    try {
      parsedBody = await error.context.json();
    } catch {
      parsedBody = null;
    }
  }

  const serverCode = parsedBody?.code;
  const serverFieldErrors = isPlainObject(parsedBody?.fieldErrors) ? parsedBody.fieldErrors : null;

  if (status === 429 || serverCode === 'RATE_LIMITED') {
    return createEnquiryError(
      parsedBody?.error || 'Too many submissions received recently. Please wait and try again later.',
      { code: 'RATE_LIMITED', status: 429, cause: error }
    );
  }

  if (status === 400 || serverCode === 'VALIDATION_ERROR') {
    return createEnquiryError(
      parsedBody?.error || 'Please check your enquiry details and try again.',
      {
        code: serverCode || 'VALIDATION_ERROR',
        status: status || 400,
        fieldErrors: serverFieldErrors,
        cause: error,
      }
    );
  }

  if (status !== null && status >= 500) {
    return createEnquiryError(
      parsedBody?.error || 'Enquiry service is temporarily unavailable. Please try again later.',
      { code: serverCode || 'SERVER_ERROR', status, cause: error }
    );
  }

  if (error?.name === 'FunctionsFetchError') {
    return createEnquiryError(
      'Unable to reach the enquiry service. Please check your connection and try again.',
      { code: 'NETWORK_ERROR', cause: error }
    );
  }

  return createEnquiryError(
    parsedBody?.error || error?.message || 'Unable to submit enquiry right now.',
    { code: serverCode || 'ENQUIRY_ERROR', status, fieldErrors: serverFieldErrors, cause: error }
  );
}

async function invokeEnquirySubmission(body) {
  const { client, error: clientError } = getConfiguredClient();
  if (clientError) return { data: null, error: clientError };

  try {
    const { data, error } = await client.functions.invoke(
      'submit-datara-enquiry',
      { body }
    );

    if (error) {
      return { data: null, error: await parseFunctionsError(error) };
    }

    if (!isPlainObject(data) || data.accepted !== true) {
      return {
        data: null,
        error: createEnquiryError('Enquiry submission was not accepted.', {
          code: 'UNACCEPTED_RESPONSE',
        }),
      };
    }

    return {
      data: {
        accepted: true,
        message:
          typeof data.message === 'string' && data.message.trim()
            ? data.message
            : 'Thank you. Your enquiry has been received.',
      },
      error: null,
    };
  } catch (err) {
    return {
      data: null,
      error: createEnquiryError(
        'Unable to reach the enquiry service. Please try again.',
        { code: 'NETWORK_ERROR', cause: err }
      ),
    };
  }
}

/**
 * Submits a general contact enquiry through the `submit-datara-enquiry` Edge Function.
 *
 * @param {Object} payload
 * @param {string} payload.name - Sender name (2–120 characters).
 * @param {string} payload.email - Valid email address (max 255 characters).
 * @param {string} [payload.subject] - Subject line (max 200 characters).
 * @param {string} payload.message - Message body (10–4000 characters).
 * @param {string} [payload.website] - Honeypot field passed through for server detection.
 * @param {string} [payload.sourcePage='/datara/contact']
 * @returns {Promise<{ data: { accepted: boolean, message: string }|null, error: Error|null }>}
 */
export async function submitContactEnquiry(payload) {
  if (!isPlainObject(payload)) {
    return {
      data: null,
      error: createEnquiryError('Contact enquiry payload must be an object.', {
        code: 'VALIDATION_ERROR',
      }),
    };
  }

  const fieldErrors = {};
  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  const email =
    typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const subject = normalizeOptionalFormText(payload.subject);
  const message =
    typeof payload.message === 'string' ? payload.message.trim() : '';
  const website = typeof payload.website === 'string' ? payload.website : '';
  const sourcePage =
    normalizeOptionalFormText(payload.sourcePage ?? payload.source_page) ||
    '/datara/contact';

  if (name.length < 2 || name.length > 120) {
    fieldErrors.name = 'Name must be between 2 and 120 characters.';
  }
  if (!email || email.length > 255 || !ENQUIRY_EMAIL_REGEX.test(email)) {
    fieldErrors.email = 'Please provide a valid email address.';
  }
  if (subject && subject.length > 200) {
    fieldErrors.subject = 'Subject must not exceed 200 characters.';
  }
  if (message.length < 10 || message.length > 4000) {
    fieldErrors.message = 'Message must be between 10 and 4000 characters.';
  }

  if (Object.keys(fieldErrors).length > 0 && !website.trim()) {
    return {
      data: null,
      error: createEnquiryError('Please review your contact enquiry fields.', {
        code: 'VALIDATION_ERROR',
        status: 400,
        fieldErrors,
      }),
    };
  }

  return invokeEnquirySubmission({
    enquiry_type: 'contact',
    name,
    email,
    subject,
    message,
    website,
    source_page: sourcePage,
  });
}

/**
 * Submits a sponsorship/partnership enquiry through the `submit-datara-enquiry`
 * Edge Function, mapping `organisation` to `organization_name`.
 *
 * @param {Object} payload
 * @param {string} payload.name - Contact name (2–120 characters).
 * @param {string} payload.organisation - Organisation/company name (2–200 characters).
 * @param {string} payload.email - Valid email address (max 255 characters).
 * @param {string} [payload.phone] - Optional phone number (7–30 characters).
 * @param {string} [payload.sponsorshipInterest] - Optional sponsorship tier/interest (max 150 chars).
 * @param {string} payload.message - Partnership details (10–4000 characters).
 * @param {string} [payload.website] - Honeypot field passed through for server detection.
 * @param {string} [payload.sourcePage='/datara/contact']
 * @returns {Promise<{ data: { accepted: boolean, message: string }|null, error: Error|null }>}
 */
export async function submitSponsorshipEnquiry(payload) {
  if (!isPlainObject(payload)) {
    return {
      data: null,
      error: createEnquiryError('Sponsorship enquiry payload must be an object.', {
        code: 'VALIDATION_ERROR',
      }),
    };
  }

  const fieldErrors = {};
  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  const organisation = normalizeOptionalFormText(
    payload.organisation ?? payload.organization_name ?? payload.organization
  );
  const email =
    typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const phone = normalizeOptionalFormText(payload.phone);
  const sponsorshipInterest = normalizeOptionalFormText(
    payload.sponsorshipInterest ?? payload.sponsorship_interest
  );
  const message =
    typeof payload.message === 'string' ? payload.message.trim() : '';
  const website = typeof payload.website === 'string' ? payload.website : '';
  const sourcePage =
    normalizeOptionalFormText(payload.sourcePage ?? payload.source_page) ||
    '/datara/contact';

  if (name.length < 2 || name.length > 120) {
    fieldErrors.name = 'Contact name must be between 2 and 120 characters.';
  }
  if (!organisation || organisation.length < 2 || organisation.length > 200) {
    fieldErrors.organisation =
      'Organisation name must be between 2 and 200 characters.';
  }
  if (!email || email.length > 255 || !ENQUIRY_EMAIL_REGEX.test(email)) {
    fieldErrors.email = 'Please provide a valid email address.';
  }
  if (phone && (phone.length < 7 || phone.length > 30)) {
    fieldErrors.phone = 'Phone number must be between 7 and 30 characters.';
  }
  if (sponsorshipInterest && sponsorshipInterest.length > 150) {
    fieldErrors.sponsorship_interest =
      'Sponsorship interest must not exceed 150 characters.';
  }
  if (message.length < 10 || message.length > 4000) {
    fieldErrors.message = 'Message must be between 10 and 4000 characters.';
  }

  if (Object.keys(fieldErrors).length > 0 && !website.trim()) {
    return {
      data: null,
      error: createEnquiryError(
        'Please review your sponsorship enquiry fields.',
        {
          code: 'VALIDATION_ERROR',
          status: 400,
          fieldErrors,
        }
      ),
    };
  }

  return invokeEnquirySubmission({
    enquiry_type: 'sponsorship',
    name,
    email,
    phone,
    organization_name: organisation,
    sponsorship_interest: sponsorshipInterest,
    message,
    website,
    source_page: sourcePage,
  });
}
