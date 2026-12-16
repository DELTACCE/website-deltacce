import { supabase } from '../lib/supabaseClient';
import { DATARA_ROLES } from './dataraAuth';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SETTING_KEY_REGEX = /^[a-z0-9]+(?:_[a-z0-9]+)*$/;
const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_ONLY_REGEX = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

const VALID_BUCKETS = new Set([
  'datara-public-media',
  'datara-private-staging',
]);
const EVENT_CATEGORIES = new Set([
  'main_event',
  'award_ceremony',
  'entertainment',
  'pre_event',
  'general',
]);
const SCHEDULE_STATUSES = new Set([
  'draft',
  'published',
  'unpublished',
  'archived',
]);
const PUBLISHABLE_WITH_SCHEDULE_STATUSES = new Set([
  'draft',
  'published',
  'unpublished',
  'scheduled',
  'archived',
]);
const ANNOUNCEMENT_CATEGORIES = new Set([
  'general',
  'schedule_update',
  'event_update',
  'registration',
  'important_notice',
]);
const PARTNER_TYPES = new Set([
  'sponsor',
  'partner',
  'institutional',
  'community',
  'media',
]);
const GALLERY_MEDIA_TYPES = new Set(['image', 'video']);
const ENQUIRY_TYPES = new Set(['contact', 'sponsorship']);
const ENQUIRY_STATUSES = new Set(['new', 'in_review', 'handled', 'archived']);
const AUDIT_ACTIONS = new Set(['INSERT', 'UPDATE', 'DELETE']);
const ADMIN_ROLES = new Set(Object.values(DATARA_ROLES));

/**
 * Fields owned by database triggers or Edge Functions that admin clients
 * must never supply directly.
 */
const PROHIBITED_INTERNAL_FIELDS = new Set([
  'id',
  'created_by',
  'createdBy',
  'updated_by',
  'updatedBy',
  'created_at',
  'createdAt',
  'updated_at',
  'updatedAt',
  'scheduler_claim_token',
  'schedulerClaimToken',
  'scheduler_claimed_until',
  'schedulerClaimedUntil',
  'client_ip_hash',
  'clientIpHash',
  'client_email_hash',
  'clientEmailHash',
  'handled_by',
  'handledBy',
]);

const EXPOSED_ENQUIRY_COLUMNS =
  'id, enquiry_type, name, email, phone, organization_name, subject, sponsorship_interest, message, source_page, status, admin_notes, handled_by, handled_at, created_at, updated_at';

function createAdminApiError(message, code = 'ADMIN_API_ERROR', cause = null) {
  const err = new Error(message);
  err.code = code;
  if (cause) {
    err.cause = cause;
    if (cause.code && !err.dbCode) err.dbCode = cause.code;
  }
  return err;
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

function normalizeNullableString(value) {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function validateUuid(value, label = 'ID') {
  if (typeof value !== 'string' || !UUID_REGEX.test(value.trim())) {
    return {
      value: null,
      error: createAdminApiError(`${label} must be a valid UUID.`, 'VALIDATION_ERROR'),
    };
  }
  return { value: value.trim(), error: null };
}

function validatePagination(options = {}) {
  const limit = options.limit ?? 50;
  const offset = options.offset ?? 0;

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    return {
      limit: null,
      offset: null,
      error: createAdminApiError(
        'limit must be an integer between 1 and 100.',
        'VALIDATION_ERROR'
      ),
    };
  }
  if (!Number.isInteger(offset) || offset < 0) {
    return {
      limit: null,
      offset: null,
      error: createAdminApiError(
        'offset must be a non-negative integer.',
        'VALIDATION_ERROR'
      ),
    };
  }
  return { limit, offset, error: null };
}

function classifySupabaseError(error, context) {
  const msg = error?.message || `${context} failed.`;
  const pgCode = error?.code;

  if (pgCode === '42501') {
    return createAdminApiError(
      `${context}: permission denied by database row-level security.`,
      'RLS_FORBIDDEN',
      error
    );
  }
  if (pgCode === '23505') {
    return createAdminApiError(
      `${context}: duplicate value violates unique constraint (${msg}).`,
      'CONFLICT',
      error
    );
  }
  if (pgCode === '23503') {
    return createAdminApiError(
      `${context}: referenced record does not exist or is in use (${msg}).`,
      'FOREIGN_KEY_VIOLATION',
      error
    );
  }
  if (pgCode === '23514' || pgCode === 'P0001') {
    return createAdminApiError(`${context}: ${msg}`, 'CONSTRAINT_VIOLATION', error);
  }
  return createAdminApiError(`${context}: ${msg}`, 'DATABASE_ERROR', error);
}

async function requireAuthenticatedClient() {
  if (!supabase) {
    return {
      client: null,
      user: null,
      error: createAdminApiError(
        'Supabase client is not configured.',
        'NOT_CONFIGURED'
      ),
    };
  }

  const { data: sessionData, error: sessionError } =
    await supabase.auth.getSession();
  if (sessionError) {
    return {
      client: null,
      user: null,
      error: createAdminApiError(
        sessionError.message || 'Unable to read session.',
        'AUTH_ERROR',
        sessionError
      ),
    };
  }

  if (!sessionData?.session) {
    return {
      client: null,
      user: null,
      error: createAdminApiError(
        'Authentication required for DATARA admin operations.',
        'AUTH_UNAUTHENTICATED'
      ),
    };
  }

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData?.user?.id) {
    return {
      client: null,
      user: null,
      error: createAdminApiError(
        'Authentication session is invalid or expired.',
        'AUTH_SESSION_EXPIRED',
        userError
      ),
    };
  }

  return { client: supabase, user: userData.user, error: null };
}

/**
 * Extracts only allowlisted DB fields from an input payload and rejects
 * prohibited internal columns or unknown attributes.
 */
function buildAllowlistedPayload(rawPayload, fieldMap, { isUpdate = false } = {}) {
  if (!isPlainObject(rawPayload)) {
    return {
      payload: null,
      error: createAdminApiError('Payload must be a plain object.', 'VALIDATION_ERROR'),
    };
  }

  for (const key of Object.keys(rawPayload)) {
    if (PROHIBITED_INTERNAL_FIELDS.has(key)) {
      return {
        payload: null,
        error: createAdminApiError(
          `Field "${key}" is system-managed and cannot be set by clients.`,
          'PROHIBITED_FIELD'
        ),
      };
    }
    if (!(key in fieldMap)) {
      return {
        payload: null,
        error: createAdminApiError(
          `Unsupported field "${key}" in payload.`,
          'VALIDATION_ERROR'
        ),
      };
    }
  }

  const dbPayload = {};
  for (const [inputKey, value] of Object.entries(rawPayload)) {
    if (value === undefined) continue;
    const targetCol = fieldMap[inputKey];
    dbPayload[targetCol] = value;
  }

  if (isUpdate && Object.keys(dbPayload).length === 0) {
    return {
      payload: null,
      error: createAdminApiError(
        'Update payload must contain at least one editable field.',
        'VALIDATION_ERROR'
      ),
    };
  }

  return { payload: dbPayload, error: null };
}

function validateBucketPathPairs(dbPayload, pairs, statusValue) {
  for (const [bucketCol, pathCol] of pairs) {
    const hasBucket = bucketCol in dbPayload;
    const hasPath = pathCol in dbPayload;

    if (hasBucket !== hasPath) {
      return createAdminApiError(
        `${bucketCol} and ${pathCol} must be provided together.`,
        'VALIDATION_ERROR'
      );
    }

    if (hasBucket) {
      const bucket = dbPayload[bucketCol];
      const pathVal = normalizeNullableString(dbPayload[pathCol]);
      dbPayload[pathCol] = pathVal;

      if ((bucket === null) !== (pathVal === null)) {
        return createAdminApiError(
          `${bucketCol} and ${pathCol} must either both be null or both be populated.`,
          'VALIDATION_ERROR'
        );
      }
      if (bucket !== null && !VALID_BUCKETS.has(bucket)) {
        return createAdminApiError(
          `Invalid storage bucket "${bucket}" for ${bucketCol}.`,
          'VALIDATION_ERROR'
        );
      }
      if (statusValue === 'published' && bucket === 'datara-private-staging') {
        return createAdminApiError(
          `Published records cannot reference ${bucket} in ${bucketCol}.`,
          'VALIDATION_ERROR'
        );
      }
    }
  }
  return null;
}

function validateOptionalUrlFields(dbPayload, urlCols) {
  for (const col of urlCols) {
    if (!(col in dbPayload)) continue;
    const cleaned = normalizeNullableString(dbPayload[col]);
    dbPayload[col] = cleaned;
    if (cleaned !== null && !isSafeHttpUrl(cleaned)) {
      return createAdminApiError(
        `${col} must be a valid HTTP or HTTPS URL.`,
        'VALIDATION_ERROR'
      );
    }
  }
  return null;
}

function validateEnumField(dbPayload, col, allowedSet) {
  if (!(col in dbPayload) || dbPayload[col] === undefined) return null;
  if (typeof dbPayload[col] !== 'string' || !allowedSet.has(dbPayload[col])) {
    return createAdminApiError(
      `Invalid value for ${col}. Allowed: ${Array.from(allowedSet).join(', ')}.`,
      'VALIDATION_ERROR'
    );
  }
  return null;
}

async function runListQuery({ table, select = '*', filters = {}, applyFilters, defaultOrder, context }) {
  if (!isPlainObject(filters)) {
    return {
      data: null,
      error: createAdminApiError('Filters must be a plain object.', 'VALIDATION_ERROR'),
    };
  }

  const { limit, offset, error: pageError } = validatePagination(filters);
  if (pageError) return { data: null, error: pageError };

  const { client, error: authError } = await requireAuthenticatedClient();
  if (authError) return { data: null, error: authError };

  let query = client.from(table).select(select);
  if (applyFilters) {
    const filterResult = applyFilters(query, filters);
    if (filterResult?.error) return { data: null, error: filterResult.error };
    query = filterResult.query;
  }

  for (const { column, ascending = true, nullsFirst } of defaultOrder) {
    const orderOpts = { ascending };
    if (nullsFirst !== undefined) orderOpts.nullsFirst = nullsFirst;
    query = query.order(column, orderOpts);
  }

  query = query.range(offset, offset + limit - 1);

  const { data, error } = await query;
  if (error) return { data: null, error: classifySupabaseError(error, context) };
  return { data: Array.isArray(data) ? data : [], error: null };
}

async function runCreateMutation({ table, select = '*', rawPayload, fieldMap, validate, context }) {
  const { payload: dbPayload, error: allowError } = buildAllowlistedPayload(
    rawPayload,
    fieldMap,
    { isUpdate: false }
  );
  if (allowError) return { data: null, error: allowError };

  if (validate) {
    const valError = validate(dbPayload, false);
    if (valError) return { data: null, error: valError };
  }

  const { client, error: authError } = await requireAuthenticatedClient();
  if (authError) return { data: null, error: authError };

  const { data, error } = await client
    .from(table)
    .insert(dbPayload)
    .select(select)
    .single();

  if (error) return { data: null, error: classifySupabaseError(error, context) };
  return { data, error: null };
}

async function runUpdateMutation({
  table,
  pkCol = 'id',
  pkValue,
  pkLabel = 'ID',
  select = '*',
  rawPayload,
  fieldMap,
  validate,
  context,
}) {
  const { value: validId, error: idError } = validateUuid(pkValue, pkLabel);
  if (idError) return { data: null, error: idError };

  const { payload: dbPayload, error: allowError } = buildAllowlistedPayload(
    rawPayload,
    fieldMap,
    { isUpdate: true }
  );
  if (allowError) return { data: null, error: allowError };

  if (validate) {
    const valError = validate(dbPayload, true);
    if (valError) return { data: null, error: valError };
  }

  const { client, error: authError } = await requireAuthenticatedClient();
  if (authError) return { data: null, error: authError };

  const { data, error } = await client
    .from(table)
    .update(dbPayload)
    .eq(pkCol, validId)
    .select(select)
    .maybeSingle();

  if (error) return { data: null, error: classifySupabaseError(error, context) };
  if (!data) {
    return {
      data: null,
      error: createAdminApiError(
        `${context}: record not found or blocked by row-level security.`,
        'NOT_FOUND_OR_FORBIDDEN'
      ),
    };
  }
  return { data, error: null };
}

async function runDeleteMutation({ table, pkCol = 'id', pkValue, pkLabel = 'ID', context }) {
  const { value: validId, error: idError } = validateUuid(pkValue, pkLabel);
  if (idError) return { data: null, error: idError };

  const { client, error: authError } = await requireAuthenticatedClient();
  if (authError) return { data: null, error: authError };

  const { data, error } = await client
    .from(table)
    .delete()
    .eq(pkCol, validId)
    .select(pkCol)
    .maybeSingle();

  if (error) return { data: null, error: classifySupabaseError(error, context) };
  if (!data) {
    return {
      data: null,
      error: createAdminApiError(
        `${context}: record not found or deletion blocked by row-level security.`,
        'NOT_FOUND_OR_FORBIDDEN'
      ),
    };
  }
  return { data, error: null };
}

// ----------------------------------------------------------------------------
// 1. EVENTS (`datara_events`)
// ----------------------------------------------------------------------------

const EVENT_FIELD_MAP = {
  slug: 'slug',
  title: 'title',
  subtitle: 'subtitle',
  category: 'category',
  short_description: 'short_description',
  shortDescription: 'short_description',
  description: 'description',
  additional_details: 'additional_details',
  additionalDetails: 'additional_details',
  poster_bucket: 'poster_bucket',
  posterBucket: 'poster_bucket',
  poster_path: 'poster_path',
  posterPath: 'poster_path',
  poster_external_url: 'poster_external_url',
  posterExternalUrl: 'poster_external_url',
  poster_alt: 'poster_alt',
  posterAlt: 'poster_alt',
  landscape_banner_bucket: 'landscape_banner_bucket',
  landscapeBannerBucket: 'landscape_banner_bucket',
  landscape_banner_path: 'landscape_banner_path',
  landscapeBannerPath: 'landscape_banner_path',
  landscape_banner_external_url: 'landscape_banner_external_url',
  landscapeBannerExternalUrl: 'landscape_banner_external_url',
  landscape_banner_alt: 'landscape_banner_alt',
  landscapeBannerAlt: 'landscape_banner_alt',
  portrait_banner_bucket: 'portrait_banner_bucket',
  portraitBannerBucket: 'portrait_banner_bucket',
  portrait_banner_path: 'portrait_banner_path',
  portraitBannerPath: 'portrait_banner_path',
  portrait_banner_external_url: 'portrait_banner_external_url',
  portraitBannerExternalUrl: 'portrait_banner_external_url',
  portrait_banner_alt: 'portrait_banner_alt',
  portraitBannerAlt: 'portrait_banner_alt',
  start_at: 'start_at',
  startAt: 'start_at',
  end_at: 'end_at',
  endAt: 'end_at',
  date_label: 'date_label',
  dateLabel: 'date_label',
  timezone: 'timezone',
  venue: 'venue',
  eligibility: 'eligibility',
  registration_url: 'registration_url',
  registrationUrl: 'registration_url',
  is_featured: 'is_featured',
  isFeatured: 'is_featured',
  show_in_roadmap: 'show_in_roadmap',
  showInRoadmap: 'show_in_roadmap',
  display_order: 'display_order',
  displayOrder: 'display_order',
  status: 'status',
  published_at: 'published_at',
  publishedAt: 'published_at',
};

function validateEventPayload(db, isUpdate) {
  if (!isUpdate) {
    if (typeof db.slug !== 'string' || !SLUG_REGEX.test(db.slug.trim())) {
      return createAdminApiError('A valid lowercase hyphenated slug is required.', 'VALIDATION_ERROR');
    }
    if (typeof db.title !== 'string' || !db.title.trim()) {
      return createAdminApiError('Event title is required.', 'VALIDATION_ERROR');
    }
  } else if ('slug' in db && (typeof db.slug !== 'string' || !SLUG_REGEX.test(db.slug.trim()))) {
    return createAdminApiError('Invalid event slug format.', 'VALIDATION_ERROR');
  }
  if ('slug' in db) db.slug = db.slug.trim();
  if ('title' in db && typeof db.title === 'string') db.title = db.title.trim();
  if ('show_in_roadmap' in db && typeof db.show_in_roadmap !== 'boolean') {
    return createAdminApiError('show_in_roadmap must be a boolean.', 'VALIDATION_ERROR');
  }

  return (
    validateEnumField(db, 'category', EVENT_CATEGORIES) ||
    validateEnumField(db, 'status', PUBLISHABLE_WITH_SCHEDULE_STATUSES) ||
    validateBucketPathPairs(
      db,
      [
        ['poster_bucket', 'poster_path'],
        ['landscape_banner_bucket', 'landscape_banner_path'],
        ['portrait_banner_bucket', 'portrait_banner_path'],
      ],
      db.status
    ) ||
    validateOptionalUrlFields(db, [
      'poster_external_url',
      'landscape_banner_external_url',
      'portrait_banner_external_url',
      'registration_url',
    ])
  );
}

/**
 * Lists DATARA events from `datara_events`.
 *
 * @param {Object} [filters]
 * @param {string} [filters.status]
 * @param {string} [filters.category]
 * @param {boolean} [filters.featuredOnly]
 * @param {number} [filters.limit=50]
 * @param {number} [filters.offset=0]
 * @returns {Promise<{ data: Array<Object>|null, error: Error|null }>}
 */
export function listAdminEvents(filters = {}) {
  return runListQuery({
    table: 'datara_events',
    filters,
    context: 'Failed to list DATARA events',
    defaultOrder: [
      { column: 'display_order', ascending: true },
      { column: 'created_at', ascending: false },
    ],
    applyFilters: (query, f) => {
      if (f.status !== undefined) {
        if (!PUBLISHABLE_WITH_SCHEDULE_STATUSES.has(f.status)) {
          return { error: createAdminApiError('Invalid event status filter.', 'VALIDATION_ERROR') };
        }
        query = query.eq('status', f.status);
      }
      if (f.category !== undefined) {
        if (!EVENT_CATEGORIES.has(f.category)) {
          return { error: createAdminApiError('Invalid event category filter.', 'VALIDATION_ERROR') };
        }
        query = query.eq('category', f.category);
      }
      if (f.featuredOnly === true) query = query.eq('is_featured', true);
      return { query };
    },
  });
}

/**
 * Creates an event in `datara_events`.
 * Editors are restricted by RLS to `draft` or `unpublished` status.
 *
 * @param {Object} payload
 * @returns {Promise<{ data: Object|null, error: Error|null }>}
 */
export function createAdminEvent(payload) {
  return runCreateMutation({
    table: 'datara_events',
    rawPayload: payload,
    fieldMap: EVENT_FIELD_MAP,
    validate: validateEventPayload,
    context: 'Failed to create DATARA event',
  });
}

/**
 * Updates an event in `datara_events`.
 *
 * @param {string} id
 * @param {Object} payload
 * @returns {Promise<{ data: Object|null, error: Error|null }>}
 */
export function updateAdminEvent(id, payload) {
  return runUpdateMutation({
    table: 'datara_events',
    pkValue: id,
    pkLabel: 'Event ID',
    rawPayload: payload,
    fieldMap: EVENT_FIELD_MAP,
    validate: validateEventPayload,
    context: 'Failed to update DATARA event',
  });
}

/**
 * Deletes an event in `datara_events` (admins and super admins only via RLS).
 *
 * @param {string} id
 * @returns {Promise<{ data: { id: string }|null, error: Error|null }>}
 */
export function deleteAdminEvent(id) {
  return runDeleteMutation({
    table: 'datara_events',
    pkValue: id,
    pkLabel: 'Event ID',
    context: 'Failed to delete DATARA event',
  });
}

// ----------------------------------------------------------------------------
// 2. SCHEDULES (`datara_schedules`)
// ----------------------------------------------------------------------------

const SCHEDULE_FIELD_MAP = {
  event_id: 'event_id',
  eventId: 'event_id',
  title: 'title',
  description: 'description',
  start_at: 'start_at',
  startAt: 'start_at',
  end_at: 'end_at',
  endAt: 'end_at',
  time_label: 'time_label',
  timeLabel: 'time_label',
  timezone: 'timezone',
  venue: 'venue',
  speaker_or_lead: 'speaker_or_lead',
  speakerOrLead: 'speaker_or_lead',
  display_order: 'display_order',
  displayOrder: 'display_order',
  status: 'status',
};

function validateSchedulePayload(db, isUpdate) {
  if (!isUpdate && (typeof db.title !== 'string' || !db.title.trim())) {
    return createAdminApiError('Schedule title is required.', 'VALIDATION_ERROR');
  }
  if ('title' in db && typeof db.title === 'string') db.title = db.title.trim();
  if ('event_id' in db && db.event_id !== null) {
    const { error } = validateUuid(db.event_id, 'event_id');
    if (error) return error;
  }
  return validateEnumField(db, 'status', SCHEDULE_STATUSES);
}

/**
 * Lists schedule entries from `datara_schedules`.
 *
 * @param {Object} [filters]
 * @returns {Promise<{ data: Array<Object>|null, error: Error|null }>}
 */
export function listAdminSchedules(filters = {}) {
  return runListQuery({
    table: 'datara_schedules',
    filters,
    context: 'Failed to list DATARA schedules',
    defaultOrder: [
      { column: 'start_at', ascending: true, nullsFirst: false },
      { column: 'display_order', ascending: true },
    ],
    applyFilters: (query, f) => {
      if (f.status !== undefined) {
        if (!SCHEDULE_STATUSES.has(f.status)) {
          return { error: createAdminApiError('Invalid schedule status filter.', 'VALIDATION_ERROR') };
        }
        query = query.eq('status', f.status);
      }
      if (f.eventId !== undefined) {
        const { value, error } = validateUuid(f.eventId, 'eventId');
        if (error) return { error };
        query = query.eq('event_id', value);
      }
      return { query };
    },
  });
}

/** @param {Object} payload */
export function createAdminSchedule(payload) {
  return runCreateMutation({
    table: 'datara_schedules',
    rawPayload: payload,
    fieldMap: SCHEDULE_FIELD_MAP,
    validate: validateSchedulePayload,
    context: 'Failed to create DATARA schedule',
  });
}

/** @param {string} id @param {Object} payload */
export function updateAdminSchedule(id, payload) {
  return runUpdateMutation({
    table: 'datara_schedules',
    pkValue: id,
    pkLabel: 'Schedule ID',
    rawPayload: payload,
    fieldMap: SCHEDULE_FIELD_MAP,
    validate: validateSchedulePayload,
    context: 'Failed to update DATARA schedule',
  });
}

/** @param {string} id */
export function deleteAdminSchedule(id) {
  return runDeleteMutation({
    table: 'datara_schedules',
    pkValue: id,
    pkLabel: 'Schedule ID',
    context: 'Failed to delete DATARA schedule',
  });
}

// ----------------------------------------------------------------------------
// 3. ANNOUNCEMENTS (`datara_announcements`)
// ----------------------------------------------------------------------------

const ANNOUNCEMENT_FIELD_MAP = {
  event_id: 'event_id',
  eventId: 'event_id',
  title: 'title',
  slug: 'slug',
  summary: 'summary',
  body: 'body',
  category: 'category',
  media_bucket: 'media_bucket',
  mediaBucket: 'media_bucket',
  media_path: 'media_path',
  mediaPath: 'media_path',
  media_alt: 'media_alt',
  mediaAlt: 'media_alt',
  attachment_bucket: 'attachment_bucket',
  attachmentBucket: 'attachment_bucket',
  attachment_path: 'attachment_path',
  attachmentPath: 'attachment_path',
  external_link: 'external_link',
  externalLink: 'external_link',
  is_pinned: 'is_pinned',
  isPinned: 'is_pinned',
  status: 'status',
  published_at: 'published_at',
  publishedAt: 'published_at',
  expires_at: 'expires_at',
  expiresAt: 'expires_at',
};

function validateAnnouncementPayload(db, isUpdate) {
  if (!isUpdate) {
    if (typeof db.title !== 'string' || !db.title.trim()) {
      return createAdminApiError('Announcement title is required.', 'VALIDATION_ERROR');
    }
    if (typeof db.body !== 'string' || !db.body.trim()) {
      return createAdminApiError('Announcement body is required.', 'VALIDATION_ERROR');
    }
  }
  if ('title' in db && typeof db.title === 'string') db.title = db.title.trim();
  if ('event_id' in db && db.event_id !== null) {
    const { error } = validateUuid(db.event_id, 'event_id');
    if (error) return error;
  }

  return (
    validateEnumField(db, 'category', ANNOUNCEMENT_CATEGORIES) ||
    validateEnumField(db, 'status', PUBLISHABLE_WITH_SCHEDULE_STATUSES) ||
    validateBucketPathPairs(
      db,
      [
        ['media_bucket', 'media_path'],
        ['attachment_bucket', 'attachment_path'],
      ],
      db.status
    ) ||
    validateOptionalUrlFields(db, ['external_link'])
  );
}

/** @param {Object} [filters] */
export function listAdminAnnouncements(filters = {}) {
  return runListQuery({
    table: 'datara_announcements',
    filters,
    context: 'Failed to list DATARA announcements',
    defaultOrder: [
      { column: 'is_pinned', ascending: false },
      { column: 'published_at', ascending: false, nullsFirst: false },
      { column: 'created_at', ascending: false },
    ],
    applyFilters: (query, f) => {
      if (f.status !== undefined) {
        if (!PUBLISHABLE_WITH_SCHEDULE_STATUSES.has(f.status)) {
          return { error: createAdminApiError('Invalid announcement status filter.', 'VALIDATION_ERROR') };
        }
        query = query.eq('status', f.status);
      }
      if (f.category !== undefined) {
        if (!ANNOUNCEMENT_CATEGORIES.has(f.category)) {
          return { error: createAdminApiError('Invalid announcement category filter.', 'VALIDATION_ERROR') };
        }
        query = query.eq('category', f.category);
      }
      return { query };
    },
  });
}

/** @param {Object} payload */
export function createAdminAnnouncement(payload) {
  return runCreateMutation({
    table: 'datara_announcements',
    rawPayload: payload,
    fieldMap: ANNOUNCEMENT_FIELD_MAP,
    validate: validateAnnouncementPayload,
    context: 'Failed to create DATARA announcement',
  });
}

/** @param {string} id @param {Object} payload */
export function updateAdminAnnouncement(id, payload) {
  return runUpdateMutation({
    table: 'datara_announcements',
    pkValue: id,
    pkLabel: 'Announcement ID',
    rawPayload: payload,
    fieldMap: ANNOUNCEMENT_FIELD_MAP,
    validate: validateAnnouncementPayload,
    context: 'Failed to update DATARA announcement',
  });
}

/** @param {string} id */
export function deleteAdminAnnouncement(id) {
  return runDeleteMutation({
    table: 'datara_announcements',
    pkValue: id,
    pkLabel: 'Announcement ID',
    context: 'Failed to delete DATARA announcement',
  });
}

// ----------------------------------------------------------------------------
// 4. PARTNERS (`datara_partners`)
// ----------------------------------------------------------------------------

const PARTNER_FIELD_MAP = {
  name: 'name',
  partner_type: 'partner_type',
  partnerType: 'partner_type',
  tier: 'tier',
  logo_bucket: 'logo_bucket',
  logoBucket: 'logo_bucket',
  logo_path: 'logo_path',
  logoPath: 'logo_path',
  logo_external_url: 'logo_external_url',
  logoExternalUrl: 'logo_external_url',
  logo_alt: 'logo_alt',
  logoAlt: 'logo_alt',
  website_url: 'website_url',
  websiteUrl: 'website_url',
  description: 'description',
  display_order: 'display_order',
  displayOrder: 'display_order',
  status: 'status',
};

function validatePartnerPayload(db, isUpdate) {
  if (!isUpdate && (typeof db.name !== 'string' || !db.name.trim())) {
    return createAdminApiError('Partner name is required.', 'VALIDATION_ERROR');
  }
  if ('name' in db && typeof db.name === 'string') db.name = db.name.trim();
  return (
    validateEnumField(db, 'partner_type', PARTNER_TYPES) ||
    validateEnumField(db, 'status', SCHEDULE_STATUSES) ||
    validateBucketPathPairs(db, [['logo_bucket', 'logo_path']], db.status) ||
    validateOptionalUrlFields(db, ['logo_external_url', 'website_url'])
  );
}

/** @param {Object} [filters] */
export function listAdminPartners(filters = {}) {
  return runListQuery({
    table: 'datara_partners',
    filters,
    context: 'Failed to list DATARA partners',
    defaultOrder: [
      { column: 'display_order', ascending: true },
      { column: 'name', ascending: true },
    ],
    applyFilters: (query, f) => {
      if (f.status !== undefined) {
        if (!SCHEDULE_STATUSES.has(f.status)) {
          return { error: createAdminApiError('Invalid partner status filter.', 'VALIDATION_ERROR') };
        }
        query = query.eq('status', f.status);
      }
      if (f.partnerType !== undefined) {
        if (!PARTNER_TYPES.has(f.partnerType)) {
          return { error: createAdminApiError('Invalid partnerType filter.', 'VALIDATION_ERROR') };
        }
        query = query.eq('partner_type', f.partnerType);
      }
      return { query };
    },
  });
}

/** @param {Object} payload */
export function createAdminPartner(payload) {
  return runCreateMutation({
    table: 'datara_partners',
    rawPayload: payload,
    fieldMap: PARTNER_FIELD_MAP,
    validate: validatePartnerPayload,
    context: 'Failed to create DATARA partner',
  });
}

/** @param {string} id @param {Object} payload */
export function updateAdminPartner(id, payload) {
  return runUpdateMutation({
    table: 'datara_partners',
    pkValue: id,
    pkLabel: 'Partner ID',
    rawPayload: payload,
    fieldMap: PARTNER_FIELD_MAP,
    validate: validatePartnerPayload,
    context: 'Failed to update DATARA partner',
  });
}

/** @param {string} id */
export function deleteAdminPartner(id) {
  return runDeleteMutation({
    table: 'datara_partners',
    pkValue: id,
    pkLabel: 'Partner ID',
    context: 'Failed to delete DATARA partner',
  });
}

// ----------------------------------------------------------------------------
// 5. GALLERY (`datara_gallery`)
// ----------------------------------------------------------------------------

const GALLERY_FIELD_MAP = {
  event_id: 'event_id',
  eventId: 'event_id',
  title: 'title',
  caption: 'caption',
  alt_text: 'alt_text',
  altText: 'alt_text',
  alt: 'alt_text',
  media_type: 'media_type',
  mediaType: 'media_type',
  album_or_category: 'album_or_category',
  albumOrCategory: 'album_or_category',
  album: 'album_or_category',
  media_bucket: 'media_bucket',
  mediaBucket: 'media_bucket',
  media_path: 'media_path',
  mediaPath: 'media_path',
  external_media_url: 'external_media_url',
  externalMediaUrl: 'external_media_url',
  thumbnail_bucket: 'thumbnail_bucket',
  thumbnailBucket: 'thumbnail_bucket',
  thumbnail_path: 'thumbnail_path',
  thumbnailPath: 'thumbnail_path',
  mime_type: 'mime_type',
  mimeType: 'mime_type',
  file_size_bytes: 'file_size_bytes',
  fileSizeBytes: 'file_size_bytes',
  width: 'width',
  height: 'height',
  duration_seconds: 'duration_seconds',
  durationSeconds: 'duration_seconds',
  permission_confirmed: 'permission_confirmed',
  permissionConfirmed: 'permission_confirmed',
  is_featured: 'is_featured',
  isFeatured: 'is_featured',
  show_in_roadmap: 'show_in_roadmap',
  showInRoadmap: 'show_in_roadmap',
  display_order: 'display_order',
  displayOrder: 'display_order',
  status: 'status',
};

function validateGalleryPayload(db, isUpdate) {
  if (!isUpdate) {
    if (typeof db.title !== 'string' || !db.title.trim()) {
      return createAdminApiError('Gallery title is required.', 'VALIDATION_ERROR');
    }
    if (typeof db.alt_text !== 'string' || !db.alt_text.trim()) {
      return createAdminApiError('Gallery alt_text is required.', 'VALIDATION_ERROR');
    }
    const hasStorageMedia = Boolean(db.media_bucket && db.media_path);
    const hasExternalMedia = Boolean(normalizeNullableString(db.external_media_url));
    if (!hasStorageMedia && !hasExternalMedia) {
      return createAdminApiError(
        'Gallery item requires either media_bucket + media_path or external_media_url.',
        'VALIDATION_ERROR'
      );
    }
  }
  if ('title' in db && typeof db.title === 'string') db.title = db.title.trim();
  if ('alt_text' in db && typeof db.alt_text === 'string') db.alt_text = db.alt_text.trim();
  if ('event_id' in db && db.event_id !== null) {
    const { error } = validateUuid(db.event_id, 'event_id');
    if (error) return error;
  }

  return (
    validateEnumField(db, 'media_type', GALLERY_MEDIA_TYPES) ||
    validateEnumField(db, 'status', SCHEDULE_STATUSES) ||
    validateBucketPathPairs(
      db,
      [
        ['media_bucket', 'media_path'],
        ['thumbnail_bucket', 'thumbnail_path'],
      ],
      db.status
    ) ||
    validateOptionalUrlFields(db, ['external_media_url'])
  );
}

/** @param {Object} [filters] */
export function listAdminGallery(filters = {}) {
  return runListQuery({
    table: 'datara_gallery',
    filters,
    context: 'Failed to list DATARA gallery items',
    defaultOrder: [
      { column: 'display_order', ascending: true },
      { column: 'created_at', ascending: false },
    ],
    applyFilters: (query, f) => {
      if (f.status !== undefined) {
        if (!SCHEDULE_STATUSES.has(f.status)) {
          return { error: createAdminApiError('Invalid gallery status filter.', 'VALIDATION_ERROR') };
        }
        query = query.eq('status', f.status);
      }
      if (f.mediaType !== undefined) {
        if (!GALLERY_MEDIA_TYPES.has(f.mediaType)) {
          return { error: createAdminApiError('Invalid mediaType filter.', 'VALIDATION_ERROR') };
        }
        query = query.eq('media_type', f.mediaType);
      }
      if (typeof f.album === 'string' && f.album.trim()) {
        query = query.eq('album_or_category', f.album.trim());
      }
      return { query };
    },
  });
}

/** @param {Object} payload */
export function createAdminGalleryItem(payload) {
  return runCreateMutation({
    table: 'datara_gallery',
    rawPayload: payload,
    fieldMap: GALLERY_FIELD_MAP,
    validate: validateGalleryPayload,
    context: 'Failed to create DATARA gallery item',
  });
}

/** @param {string} id @param {Object} payload */
export function updateAdminGalleryItem(id, payload) {
  return runUpdateMutation({
    table: 'datara_gallery',
    pkValue: id,
    pkLabel: 'Gallery ID',
    rawPayload: payload,
    fieldMap: GALLERY_FIELD_MAP,
    validate: validateGalleryPayload,
    context: 'Failed to update DATARA gallery item',
  });
}

/** @param {string} id */
export function deleteAdminGalleryItem(id) {
  return runDeleteMutation({
    table: 'datara_gallery',
    pkValue: id,
    pkLabel: 'Gallery ID',
    context: 'Failed to delete DATARA gallery item',
  });
}

// ----------------------------------------------------------------------------
// 6. AWARD CATEGORIES (`datara_award_categories`)
// ----------------------------------------------------------------------------

const AWARD_CATEGORY_FIELD_MAP = {
  name: 'name',
  slug: 'slug',
  description: 'description',
  badge_bucket: 'badge_bucket',
  badgeBucket: 'badge_bucket',
  badge_path: 'badge_path',
  badgePath: 'badge_path',
  display_order: 'display_order',
  displayOrder: 'display_order',
  status: 'status',
};

function validateAwardCategoryPayload(db, isUpdate) {
  if (!isUpdate) {
    if (typeof db.name !== 'string' || !db.name.trim()) {
      return createAdminApiError('Award category name is required.', 'VALIDATION_ERROR');
    }
    if (typeof db.slug !== 'string' || !SLUG_REGEX.test(db.slug.trim())) {
      return createAdminApiError('Valid lowercase hyphenated category slug is required.', 'VALIDATION_ERROR');
    }
  } else if ('slug' in db && (typeof db.slug !== 'string' || !SLUG_REGEX.test(db.slug.trim()))) {
    return createAdminApiError('Invalid award category slug format.', 'VALIDATION_ERROR');
  }
  if ('slug' in db) db.slug = db.slug.trim();
  if ('name' in db && typeof db.name === 'string') db.name = db.name.trim();

  return (
    validateEnumField(db, 'status', SCHEDULE_STATUSES) ||
    validateBucketPathPairs(db, [['badge_bucket', 'badge_path']], db.status)
  );
}

/** @param {Object} [filters] */
export function listAdminAwardCategories(filters = {}) {
  return runListQuery({
    table: 'datara_award_categories',
    filters,
    context: 'Failed to list DATARA award categories',
    defaultOrder: [
      { column: 'display_order', ascending: true },
      { column: 'name', ascending: true },
    ],
    applyFilters: (query, f) => {
      if (f.status !== undefined) {
        if (!SCHEDULE_STATUSES.has(f.status)) {
          return { error: createAdminApiError('Invalid status filter.', 'VALIDATION_ERROR') };
        }
        query = query.eq('status', f.status);
      }
      return { query };
    },
  });
}

/** @param {Object} payload */
export function createAdminAwardCategory(payload) {
  return runCreateMutation({
    table: 'datara_award_categories',
    rawPayload: payload,
    fieldMap: AWARD_CATEGORY_FIELD_MAP,
    validate: validateAwardCategoryPayload,
    context: 'Failed to create DATARA award category',
  });
}

/** @param {string} id @param {Object} payload */
export function updateAdminAwardCategory(id, payload) {
  return runUpdateMutation({
    table: 'datara_award_categories',
    pkValue: id,
    pkLabel: 'Award Category ID',
    rawPayload: payload,
    fieldMap: AWARD_CATEGORY_FIELD_MAP,
    validate: validateAwardCategoryPayload,
    context: 'Failed to update DATARA award category',
  });
}

/** @param {string} id */
export function deleteAdminAwardCategory(id) {
  return runDeleteMutation({
    table: 'datara_award_categories',
    pkValue: id,
    pkLabel: 'Award Category ID',
    context: 'Failed to delete DATARA award category',
  });
}

// ----------------------------------------------------------------------------
// 7. AWARDEES (`datara_awardees`)
// ----------------------------------------------------------------------------

const AWARDEE_FIELD_MAP = {
  category_id: 'category_id',
  categoryId: 'category_id',
  name: 'name',
  designation_or_role: 'designation_or_role',
  designationOrRole: 'designation_or_role',
  organization: 'organization',
  organisation: 'organization',
  bio: 'bio',
  achievement_summary: 'achievement_summary',
  achievementSummary: 'achievement_summary',
  photo_bucket: 'photo_bucket',
  photoBucket: 'photo_bucket',
  photo_path: 'photo_path',
  photoPath: 'photo_path',
  photo_alt: 'photo_alt',
  photoAlt: 'photo_alt',
  edition_year: 'edition_year',
  editionYear: 'edition_year',
  display_order: 'display_order',
  displayOrder: 'display_order',
  status: 'status',
};

function validateAwardeePayload(db, isUpdate) {
  if (!isUpdate) {
    const { error: catErr } = validateUuid(db.category_id, 'category_id');
    if (catErr) return catErr;
    if (typeof db.name !== 'string' || !db.name.trim()) {
      return createAdminApiError('Awardee name is required.', 'VALIDATION_ERROR');
    }
  } else if ('category_id' in db) {
    const { error: catErr } = validateUuid(db.category_id, 'category_id');
    if (catErr) return catErr;
  }
  if ('name' in db && typeof db.name === 'string') db.name = db.name.trim();

  return (
    validateEnumField(db, 'status', SCHEDULE_STATUSES) ||
    validateBucketPathPairs(db, [['photo_bucket', 'photo_path']], db.status)
  );
}

/** @param {Object} [filters] */
export function listAdminAwardees(filters = {}) {
  return runListQuery({
    table: 'datara_awardees',
    filters,
    context: 'Failed to list DATARA awardees',
    defaultOrder: [
      { column: 'display_order', ascending: true },
      { column: 'name', ascending: true },
    ],
    applyFilters: (query, f) => {
      if (f.status !== undefined) {
        if (!SCHEDULE_STATUSES.has(f.status)) {
          return { error: createAdminApiError('Invalid awardee status filter.', 'VALIDATION_ERROR') };
        }
        query = query.eq('status', f.status);
      }
      if (f.categoryId !== undefined) {
        const { value, error } = validateUuid(f.categoryId, 'categoryId');
        if (error) return { error };
        query = query.eq('category_id', value);
      }
      return { query };
    },
  });
}

/** @param {Object} payload */
export function createAdminAwardee(payload) {
  return runCreateMutation({
    table: 'datara_awardees',
    rawPayload: payload,
    fieldMap: AWARDEE_FIELD_MAP,
    validate: validateAwardeePayload,
    context: 'Failed to create DATARA awardee',
  });
}

/** @param {string} id @param {Object} payload */
export function updateAdminAwardee(id, payload) {
  return runUpdateMutation({
    table: 'datara_awardees',
    pkValue: id,
    pkLabel: 'Awardee ID',
    rawPayload: payload,
    fieldMap: AWARDEE_FIELD_MAP,
    validate: validateAwardeePayload,
    context: 'Failed to update DATARA awardee',
  });
}

/** @param {string} id */
export function deleteAdminAwardee(id) {
  return runDeleteMutation({
    table: 'datara_awardees',
    pkValue: id,
    pkLabel: 'Awardee ID',
    context: 'Failed to delete DATARA awardee',
  });
}

// ----------------------------------------------------------------------------
// 8. ARTISTS (`datara_artists`)
// ----------------------------------------------------------------------------

const ARTIST_FIELD_MAP = {
  event_id: 'event_id',
  eventId: 'event_id',
  name: 'name',
  stage_name: 'stage_name',
  stageName: 'stage_name',
  genre_or_role: 'genre_or_role',
  genreOrRole: 'genre_or_role',
  bio: 'bio',
  photo_bucket: 'photo_bucket',
  photoBucket: 'photo_bucket',
  photo_path: 'photo_path',
  photoPath: 'photo_path',
  photo_alt: 'photo_alt',
  photoAlt: 'photo_alt',
  banner_bucket: 'banner_bucket',
  bannerBucket: 'banner_bucket',
  banner_path: 'banner_path',
  bannerPath: 'banner_path',
  performance_start_at: 'performance_start_at',
  performanceStartAt: 'performance_start_at',
  performance_end_at: 'performance_end_at',
  performanceEndAt: 'performance_end_at',
  venue: 'venue',
  access_notes: 'access_notes',
  accessNotes: 'access_notes',
  social_links: 'social_links',
  socialLinks: 'social_links',
  is_headliner: 'is_headliner',
  isHeadliner: 'is_headliner',
  display_order: 'display_order',
  displayOrder: 'display_order',
  status: 'status',
};

function validateArtistPayload(db, isUpdate) {
  if (!isUpdate && (typeof db.name !== 'string' || !db.name.trim())) {
    return createAdminApiError('Artist name is required.', 'VALIDATION_ERROR');
  }
  if ('name' in db && typeof db.name === 'string') db.name = db.name.trim();
  if ('event_id' in db && db.event_id !== null) {
    const { error } = validateUuid(db.event_id, 'event_id');
    if (error) return error;
  }
  if ('social_links' in db && !isPlainObject(db.social_links)) {
    return createAdminApiError('social_links must be a JSON object.', 'VALIDATION_ERROR');
  }

  return (
    validateEnumField(db, 'status', SCHEDULE_STATUSES) ||
    validateBucketPathPairs(
      db,
      [
        ['photo_bucket', 'photo_path'],
        ['banner_bucket', 'banner_path'],
      ],
      db.status
    )
  );
}

/** @param {Object} [filters] */
export function listAdminArtists(filters = {}) {
  return runListQuery({
    table: 'datara_artists',
    filters,
    context: 'Failed to list DATARA artists',
    defaultOrder: [
      { column: 'is_headliner', ascending: false },
      { column: 'display_order', ascending: true },
      { column: 'name', ascending: true },
    ],
    applyFilters: (query, f) => {
      if (f.status !== undefined) {
        if (!SCHEDULE_STATUSES.has(f.status)) {
          return { error: createAdminApiError('Invalid artist status filter.', 'VALIDATION_ERROR') };
        }
        query = query.eq('status', f.status);
      }
      if (f.eventId !== undefined) {
        const { value, error } = validateUuid(f.eventId, 'eventId');
        if (error) return { error };
        query = query.eq('event_id', value);
      }
      return { query };
    },
  });
}

/** @param {Object} payload */
export function createAdminArtist(payload) {
  return runCreateMutation({
    table: 'datara_artists',
    rawPayload: payload,
    fieldMap: ARTIST_FIELD_MAP,
    validate: validateArtistPayload,
    context: 'Failed to create DATARA artist',
  });
}

/** @param {string} id @param {Object} payload */
export function updateAdminArtist(id, payload) {
  return runUpdateMutation({
    table: 'datara_artists',
    pkValue: id,
    pkLabel: 'Artist ID',
    rawPayload: payload,
    fieldMap: ARTIST_FIELD_MAP,
    validate: validateArtistPayload,
    context: 'Failed to update DATARA artist',
  });
}

/** @param {string} id */
export function deleteAdminArtist(id) {
  return runDeleteMutation({
    table: 'datara_artists',
    pkValue: id,
    pkLabel: 'Artist ID',
    context: 'Failed to delete DATARA artist',
  });
}

// ----------------------------------------------------------------------------
// 9. SITE SETTINGS (`datara_site_settings`)
// ----------------------------------------------------------------------------

const SITE_SETTING_FIELD_MAP = {
  setting_key: 'setting_key',
  settingKey: 'setting_key',
  setting_value: 'setting_value',
  settingValue: 'setting_value',
  description: 'description',
  is_public: 'is_public',
  isPublic: 'is_public',
};

function validateSiteSettingPayload(db, isUpdate) {
  if (!isUpdate) {
    if (typeof db.setting_key !== 'string' || !SETTING_KEY_REGEX.test(db.setting_key.trim())) {
      return createAdminApiError(
        'setting_key must be lowercase alphanumeric with underscores.',
        'VALIDATION_ERROR'
      );
    }
    if (db.setting_value === undefined || db.setting_value === null) {
      return createAdminApiError('setting_value is required.', 'VALIDATION_ERROR');
    }
  } else if (
    'setting_key' in db &&
    (typeof db.setting_key !== 'string' || !SETTING_KEY_REGEX.test(db.setting_key.trim()))
  ) {
    return createAdminApiError('Invalid setting_key format.', 'VALIDATION_ERROR');
  }
  if ('setting_key' in db) db.setting_key = db.setting_key.trim();
  return null;
}

/** @param {Object} [filters] */
export function listAdminSiteSettings(filters = {}) {
  return runListQuery({
    table: 'datara_site_settings',
    filters,
    context: 'Failed to list DATARA site settings',
    defaultOrder: [{ column: 'setting_key', ascending: true }],
    applyFilters: (query, f) => {
      if (typeof f.isPublic === 'boolean') {
        query = query.eq('is_public', f.isPublic);
      }
      return { query };
    },
  });
}

/** @param {Object} payload */
export function createAdminSiteSetting(payload) {
  return runCreateMutation({
    table: 'datara_site_settings',
    rawPayload: payload,
    fieldMap: SITE_SETTING_FIELD_MAP,
    validate: validateSiteSettingPayload,
    context: 'Failed to create DATARA site setting',
  });
}

/** @param {string} id @param {Object} payload */
export function updateAdminSiteSetting(id, payload) {
  return runUpdateMutation({
    table: 'datara_site_settings',
    pkValue: id,
    pkLabel: 'Site Setting ID',
    rawPayload: payload,
    fieldMap: SITE_SETTING_FIELD_MAP,
    validate: validateSiteSettingPayload,
    context: 'Failed to update DATARA site setting',
  });
}

/** @param {string} id */
export function deleteAdminSiteSetting(id) {
  return runDeleteMutation({
    table: 'datara_site_settings',
    pkValue: id,
    pkLabel: 'Site Setting ID',
    context: 'Failed to delete DATARA site setting',
  });
}

// ----------------------------------------------------------------------------
// 10. ENQUIRY MANAGEMENT (`datara_enquiries`)
// Excludes client_ip_hash and client_email_hash from responses.
// ----------------------------------------------------------------------------

function normalizeEnquiryRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    enquiryType: row.enquiry_type,
    name: row.name,
    email: row.email,
    phone: row.phone || null,
    organisation: row.organization_name || null,
    organization_name: row.organization_name || null,
    subject: row.subject || null,
    sponsorshipInterest: row.sponsorship_interest || null,
    message: row.message,
    sourcePage: row.source_page || null,
    status: row.status,
    adminNotes: row.admin_notes || null,
    handledBy: row.handled_by || null,
    handledAt: row.handled_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Lists submitted contact and sponsorship enquiries (without IP/email hashes).
 *
 * @param {Object} [options]
 * @param {'contact'|'sponsorship'} [options.type]
 * @param {'new'|'in_review'|'handled'|'archived'} [options.status]
 * @param {number} [options.limit=50]
 * @param {number} [options.offset=0]
 * @returns {Promise<{ data: Array<Object>|null, error: Error|null }>}
 */
export async function listEnquiries(options = {}) {
  const result = await runListQuery({
    table: 'datara_enquiries',
    select: EXPOSED_ENQUIRY_COLUMNS,
    filters: options,
    context: 'Failed to list DATARA enquiries',
    defaultOrder: [{ column: 'created_at', ascending: false }],
    applyFilters: (query, f) => {
      if (f.type !== undefined) {
        if (!ENQUIRY_TYPES.has(f.type)) {
          return { error: createAdminApiError('Invalid enquiry type filter.', 'VALIDATION_ERROR') };
        }
        query = query.eq('enquiry_type', f.type);
      }
      if (f.status !== undefined) {
        if (!ENQUIRY_STATUSES.has(f.status)) {
          return { error: createAdminApiError('Invalid enquiry status filter.', 'VALIDATION_ERROR') };
        }
        query = query.eq('status', f.status);
      }
      return { query };
    },
  });

  if (result.error) return result;
  return { data: result.data.map(normalizeEnquiryRow), error: null };
}

/**
 * Retrieves a single enquiry by UUID (without IP/email hashes).
 *
 * @param {string} id
 * @returns {Promise<{ data: Object|null, error: Error|null }>}
 */
export async function getEnquiryById(id) {
  const { value: validId, error: idError } = validateUuid(id, 'Enquiry ID');
  if (idError) return { data: null, error: idError };

  const { client, error: authError } = await requireAuthenticatedClient();
  if (authError) return { data: null, error: authError };

  const { data, error } = await client
    .from('datara_enquiries')
    .select(EXPOSED_ENQUIRY_COLUMNS)
    .eq('id', validId)
    .maybeSingle();

  if (error) {
    return {
      data: null,
      error: classifySupabaseError(error, 'Failed to fetch DATARA enquiry'),
    };
  }
  return { data: normalizeEnquiryRow(data), error: null };
}

const ENQUIRY_UPDATE_FIELD_MAP = {
  status: 'status',
  admin_notes: 'admin_notes',
  adminNotes: 'admin_notes',
  handled_at: 'handled_at',
  handledAt: 'handled_at',
};

/**
 * Updates enquiry workflow status, `admin_notes`, and `handled_at`.
 * Sets `handled_by` strictly from the verified Auth user when marking in-review or handled.
 *
 * @param {string} id
 * @param {Object} payload
 * @returns {Promise<{ data: Object|null, error: Error|null }>}
 */
export async function updateEnquiryStatus(id, payload) {
  const { value: validId, error: idError } = validateUuid(id, 'Enquiry ID');
  if (idError) return { data: null, error: idError };

  const { payload: dbPayload, error: allowError } = buildAllowlistedPayload(
    payload,
    ENQUIRY_UPDATE_FIELD_MAP,
    { isUpdate: true }
  );
  if (allowError) return { data: null, error: allowError };

  const statusErr = validateEnumField(dbPayload, 'status', ENQUIRY_STATUSES);
  if (statusErr) return { data: null, error: statusErr };

  const { client, user, error: authError } = await requireAuthenticatedClient();
  if (authError) return { data: null, error: authError };

  if (dbPayload.status === 'handled' && !('handled_at' in dbPayload)) {
    dbPayload.handled_at = new Date().toISOString();
  }
  if (dbPayload.status === 'in_review' || dbPayload.status === 'handled') {
    dbPayload.handled_by = user.id;
  }

  const { data, error } = await client
    .from('datara_enquiries')
    .update(dbPayload)
    .eq('id', validId)
    .select(EXPOSED_ENQUIRY_COLUMNS)
    .maybeSingle();

  if (error) {
    return {
      data: null,
      error: classifySupabaseError(error, 'Failed to update DATARA enquiry'),
    };
  }
  if (!data) {
    return {
      data: null,
      error: createAdminApiError(
        'Enquiry not found or update blocked by row-level security.',
        'NOT_FOUND_OR_FORBIDDEN'
      ),
    };
  }
  return { data: normalizeEnquiryRow(data), error: null };
}

/**
 * Deletes an enquiry record (admins and super admins only via RLS).
 *
 * @param {string} id
 * @returns {Promise<{ data: { id: string }|null, error: Error|null }>}
 */
export function deleteEnquiry(id) {
  return runDeleteMutation({
    table: 'datara_enquiries',
    pkValue: id,
    pkLabel: 'Enquiry ID',
    context: 'Failed to delete DATARA enquiry',
  });
}

// ----------------------------------------------------------------------------
// 11. AUDIT LOGS (`datara_audit_logs` — READ-ONLY)
// ----------------------------------------------------------------------------

/**
 * Reads DATARA audit logs (newest first). Strictly read-only.
 *
 * @param {Object} [options]
 * @param {number} [options.limit=50]
 * @param {number} [options.offset=0]
 * @param {string} [options.tableName]
 * @param {'INSERT'|'UPDATE'|'DELETE'} [options.action]
 * @returns {Promise<{ data: Array<Object>|null, error: Error|null }>}
 */
export function listAuditLogs(options = {}) {
  return runListQuery({
    table: 'datara_audit_logs',
    select:
      'id, actor_user_id, actor_role, action, table_name, record_id, changed_fields, created_at',
    filters: options,
    context: 'Failed to list DATARA audit logs',
    defaultOrder: [{ column: 'created_at', ascending: false }],
    applyFilters: (query, f) => {
      if (f.action !== undefined) {
        if (!AUDIT_ACTIONS.has(f.action)) {
          return { error: createAdminApiError('Invalid audit action filter.', 'VALIDATION_ERROR') };
        }
        query = query.eq('action', f.action);
      }
      if (typeof f.tableName === 'string' && f.tableName.trim()) {
        query = query.eq('table_name', f.tableName.trim());
      }
      return { query };
    },
  });
}

// ----------------------------------------------------------------------------
// 12. ADMIN ALLOWLIST MANAGEMENT (`datara_admins` — PK: `user_id`)
// ----------------------------------------------------------------------------

/**
 * Lists DATARA administrator allowlist records (`datara_admins`).
 *
 * @returns {Promise<{ data: Array<Object>|null, error: Error|null }>}
 */
export async function listDataraAdmins() {
  const { client, error: authError } = await requireAuthenticatedClient();
  if (authError) return { data: null, error: authError };

  const { data, error } = await client
    .from('datara_admins')
    .select(
      'user_id, email, full_name, role, is_active, created_by, updated_by, created_at, updated_at'
    )
    .order('created_at', { ascending: true });

  if (error) {
    return {
      data: null,
      error: classifySupabaseError(error, 'Failed to list DATARA administrators'),
    };
  }
  return { data: Array.isArray(data) ? data : [], error: null };
}

/**
 * Grants DATARA admin access to an existing Supabase Auth user (`super_admin` only via RLS).
 * Does not create Auth users or permit public self-registration.
 *
 * @param {Object} input
 * @param {string} input.userId - Existing `auth.users.id` UUID.
 * @param {string} input.email
 * @param {string} input.fullName
 * @param {'super_admin'|'admin'|'editor'} [input.role='editor']
 * @returns {Promise<{ data: Object|null, error: Error|null }>}
 */
export async function createDataraAdmin(input = {}) {
  if (!isPlainObject(input)) {
    return {
      data: null,
      error: createAdminApiError('Admin payload must be a plain object.', 'VALIDATION_ERROR'),
    };
  }

  const { userId, email, fullName, role = DATARA_ROLES.EDITOR } = input;
  const { value: validUserId, error: uidErr } = validateUuid(userId, 'userId');
  if (uidErr) return { data: null, error: uidErr };

  if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    return {
      data: null,
      error: createAdminApiError('A valid email address is required.', 'VALIDATION_ERROR'),
    };
  }

  if (typeof fullName !== 'string' || !fullName.trim() || fullName.trim().length > 150) {
    return {
      data: null,
      error: createAdminApiError(
        'fullName is required and must be at most 150 characters.',
        'VALIDATION_ERROR'
      ),
    };
  }

  if (!ADMIN_ROLES.has(role)) {
    return {
      data: null,
      error: createAdminApiError(
        'role must be super_admin, admin, or editor.',
        'VALIDATION_ERROR'
      ),
    };
  }

  const { client, error: authError } = await requireAuthenticatedClient();
  if (authError) return { data: null, error: authError };

  const { data, error } = await client
    .from('datara_admins')
    .insert({
      user_id: validUserId,
      email: email.trim().toLowerCase(),
      full_name: fullName.trim(),
      role,
    })
    .select(
      'user_id, email, full_name, role, is_active, created_by, updated_by, created_at, updated_at'
    )
    .single();

  if (error) {
    return {
      data: null,
      error: classifySupabaseError(error, 'Failed to create DATARA administrator'),
    };
  }
  return { data, error: null };
}

const ADMIN_UPDATE_FIELD_MAP = {
  email: 'email',
  full_name: 'full_name',
  fullName: 'full_name',
  role: 'role',
  is_active: 'is_active',
  isActive: 'is_active',
};

/**
 * Updates an existing DATARA admin allowlist entry keyed by `user_id` (`super_admin` only via RLS).
 * Explicitly forbids modifying `user_id`.
 *
 * @param {string} userId
 * @param {Object} payload
 * @returns {Promise<{ data: Object|null, error: Error|null }>}
 */
export async function updateDataraAdmin(userId, payload) {
  if (isPlainObject(payload) && ('user_id' in payload || 'userId' in payload)) {
    return {
      data: null,
      error: createAdminApiError(
        'datara_admins.user_id cannot be changed after creation.',
        'PROHIBITED_FIELD'
      ),
    };
  }

  return runUpdateMutation({
    table: 'datara_admins',
    pkCol: 'user_id',
    pkValue: userId,
    pkLabel: 'Admin user_id',
    select:
      'user_id, email, full_name, role, is_active, created_by, updated_by, created_at, updated_at',
    rawPayload: payload,
    fieldMap: ADMIN_UPDATE_FIELD_MAP,
    context: 'Failed to update DATARA administrator',
    validate: (db) => {
      if ('email' in db) {
        if (typeof db.email !== 'string' || !EMAIL_REGEX.test(db.email.trim())) {
          return createAdminApiError('A valid email address is required.', 'VALIDATION_ERROR');
        }
        db.email = db.email.trim().toLowerCase();
      }
      if ('full_name' in db) {
        if (typeof db.full_name !== 'string' || !db.full_name.trim() || db.full_name.trim().length > 150) {
          return createAdminApiError('fullName must be 1–150 characters.', 'VALIDATION_ERROR');
        }
        db.full_name = db.full_name.trim();
      }
      if ('is_active' in db && typeof db.is_active !== 'boolean') {
        return createAdminApiError('isActive must be a boolean.', 'VALIDATION_ERROR');
      }
      return validateEnumField(db, 'role', ADMIN_ROLES);
    },
  });
}

/**
 * Removes a DATARA admin allowlist entry by `user_id` (`super_admin` only via RLS).
 * Database trigger prevents removing the last active `super_admin`.
 *
 * @param {string} userId
 * @returns {Promise<{ data: { user_id: string }|null, error: Error|null }>}
 */
export function deleteDataraAdmin(userId) {
  return runDeleteMutation({
    table: 'datara_admins',
    pkCol: 'user_id',
    pkValue: userId,
    pkLabel: 'Admin user_id',
    context: 'Failed to delete DATARA administrator',
  });
}

// ----------------------------------------------------------------------------
// 13. TECHNICAL PRE-EVENTS (`datara_technical_pre_events`)
// ----------------------------------------------------------------------------

const TECHNICAL_PRE_EVENT_FIELD_MAP = {
  parent_event_id: 'parent_event_id',
  parentEventId: 'parent_event_id',
  title: 'title',
  name: 'title',
  slug: 'slug',
  competition_type: 'competition_type',
  competitionType: 'competition_type',
  short_description: 'short_description',
  shortDescription: 'short_description',
  description: 'description',
  poster_bucket: 'poster_bucket',
  posterBucket: 'poster_bucket',
  poster_path: 'poster_path',
  posterPath: 'poster_path',
  poster_external_url: 'poster_external_url',
  posterExternalUrl: 'poster_external_url',
  poster_alt: 'poster_alt',
  posterAlt: 'poster_alt',
  landscape_banner_bucket: 'landscape_banner_bucket',
  landscapeBannerBucket: 'landscape_banner_bucket',
  landscape_banner_path: 'landscape_banner_path',
  landscapeBannerPath: 'landscape_banner_path',
  landscape_banner_external_url: 'landscape_banner_external_url',
  landscapeBannerExternalUrl: 'landscape_banner_external_url',
  landscape_banner_alt: 'landscape_banner_alt',
  landscapeBannerAlt: 'landscape_banner_alt',
  portrait_banner_bucket: 'portrait_banner_bucket',
  portraitBannerBucket: 'portrait_banner_bucket',
  portrait_banner_path: 'portrait_banner_path',
  portraitBannerPath: 'portrait_banner_path',
  portrait_banner_external_url: 'portrait_banner_external_url',
  portraitBannerExternalUrl: 'portrait_banner_external_url',
  portrait_banner_alt: 'portrait_banner_alt',
  portraitBannerAlt: 'portrait_banner_alt',
  competition_date: 'competition_date',
  competitionDate: 'competition_date',
  start_time: 'start_time',
  startTime: 'start_time',
  end_time: 'end_time',
  endTime: 'end_time',
  timezone: 'timezone',
  venue: 'venue',
  eligibility: 'eligibility',
  max_team_size: 'max_team_size',
  maxTeamSize: 'max_team_size',
  rules_and_guidelines: 'rules_and_guidelines',
  rulesAndGuidelines: 'rules_and_guidelines',
  participation_instructions: 'participation_instructions',
  participationInstructions: 'participation_instructions',
  highlights: 'highlights',
  prize_info: 'prize_info',
  prizeInfo: 'prize_info',
  additional_details: 'additional_details',
  additionalDetails: 'additional_details',
  registration_enabled: 'registration_enabled',
  registrationEnabled: 'registration_enabled',
  registration_url: 'registration_url',
  registrationUrl: 'registration_url',
  registration_deadline: 'registration_deadline',
  registrationDeadline: 'registration_deadline',
  registration_instructions: 'registration_instructions',
  registrationInstructions: 'registration_instructions',
  coordinator_name: 'coordinator_name',
  coordinatorName: 'coordinator_name',
  coordinator_email: 'coordinator_email',
  coordinatorEmail: 'coordinator_email',
  coordinator_phone: 'coordinator_phone',
  coordinatorPhone: 'coordinator_phone',
  display_order: 'display_order',
  displayOrder: 'display_order',
  status: 'status',
};

function validateTechnicalPreEventPayload(db, isUpdate) {
  if (!isUpdate) {
    if (typeof db.parent_event_id !== 'string' || !db.parent_event_id.trim()) {
      return createAdminApiError('parent_event_id is required.', 'VALIDATION_ERROR');
    }
    if (typeof db.title !== 'string' || db.title.trim().length < 2) {
      return createAdminApiError('Competition Name must be at least 2 characters.', 'VALIDATION_ERROR');
    }
    if (typeof db.slug !== 'string' || !SLUG_REGEX.test(db.slug.trim().toLowerCase())) {
      return createAdminApiError('Valid URL slug is required.', 'VALIDATION_ERROR');
    }
  }

  if ('parent_event_id' in db) {
    const { value, error } = validateUuid(db.parent_event_id, 'Parent Event ID');
    if (error) return error;
    db.parent_event_id = value;
  }
  if ('title' in db) {
    if (typeof db.title !== 'string' || db.title.trim().length < 2) {
      return createAdminApiError('Competition Name must be at least 2 characters.', 'VALIDATION_ERROR');
    }
    db.title = db.title.trim();
  }
  if ('slug' in db) {
    if (typeof db.slug !== 'string' || !SLUG_REGEX.test(db.slug.trim().toLowerCase())) {
      return createAdminApiError('Slug must contain only lowercase letters, numbers, and hyphens.', 'VALIDATION_ERROR');
    }
    db.slug = db.slug.trim().toLowerCase();
  }

  for (const field of [
    'competition_type',
    'short_description',
    'description',
    'poster_alt',
    'landscape_banner_alt',
    'portrait_banner_alt',
    'venue',
    'eligibility',
    'rules_and_guidelines',
    'participation_instructions',
    'highlights',
    'prize_info',
    'additional_details',
    'registration_instructions',
    'coordinator_name',
    'coordinator_email',
    'coordinator_phone',
  ]) {
    if (field in db) {
      db[field] = normalizeNullableString(db[field]);
    }
  }

  if ('competition_date' in db) {
    db.competition_date = normalizeNullableString(db.competition_date);
    if (db.competition_date !== null && !DATE_ONLY_REGEX.test(db.competition_date)) {
      return createAdminApiError('Competition Date must be YYYY-MM-DD.', 'VALIDATION_ERROR');
    }
  }

  for (const timeField of ['start_time', 'end_time']) {
    if (timeField in db) {
      const cleaned = normalizeNullableString(db[timeField]);
      if (cleaned !== null && !TIME_ONLY_REGEX.test(cleaned)) {
        return createAdminApiError(`${timeField} must be HH:MM or HH:MM:SS.`, 'VALIDATION_ERROR');
      }
      db[timeField] = cleaned;
    }
  }
  if (db.start_time && db.end_time && db.end_time < db.start_time) {
    return createAdminApiError('End Time must be equal to or after Start Time.', 'VALIDATION_ERROR');
  }

  if ('max_team_size' in db && db.max_team_size !== null) {
    if (!Number.isInteger(db.max_team_size) || db.max_team_size < 1 || db.max_team_size > 50) {
      return createAdminApiError('Maximum Team Size must be an integer between 1 and 50.', 'VALIDATION_ERROR');
    }
  }

  if ('coordinator_email' in db && db.coordinator_email !== null) {
    if (!EMAIL_REGEX.test(db.coordinator_email)) {
      return createAdminApiError('Coordinator Email format is invalid.', 'VALIDATION_ERROR');
    }
  }

  if ('coordinator_phone' in db && db.coordinator_phone !== null) {
    if (db.coordinator_phone.length < 7 || db.coordinator_phone.length > 30) {
      return createAdminApiError('Coordinator Phone must be 7 to 30 characters.', 'VALIDATION_ERROR');
    }
  }

  if ('registration_enabled' in db && typeof db.registration_enabled !== 'boolean') {
    return createAdminApiError('registration_enabled must be a boolean.', 'VALIDATION_ERROR');
  }

  if ('display_order' in db && db.display_order !== null && !Number.isInteger(db.display_order)) {
    return createAdminApiError('display_order must be an integer.', 'VALIDATION_ERROR');
  }

  return (
    validateEnumField(db, 'status', SCHEDULE_STATUSES) ||
    validateOptionalUrlFields(db, [
      'poster_external_url',
      'landscape_banner_external_url',
      'portrait_banner_external_url',
      'registration_url',
    ]) ||
    validateBucketPathPairs(
      db,
      [
        ['poster_bucket', 'poster_path'],
        ['landscape_banner_bucket', 'landscape_banner_path'],
        ['portrait_banner_bucket', 'portrait_banner_path'],
      ],
      db.status
    )
  );
}

/** @param {Object} [filters] */
export function listAdminTechnicalPreEvents(filters = {}) {
  return runListQuery({
    table: 'datara_technical_pre_events',
    filters,
    context: 'Failed to list DATARA technical pre-events',
    defaultOrder: [
      { column: 'display_order', ascending: true },
      { column: 'competition_date', ascending: true },
      { column: 'created_at', ascending: false },
    ],
    applyFilters: (query, f) => {
      if (f.status !== undefined) {
        if (!SCHEDULE_STATUSES.has(f.status)) {
          return {
            error: createAdminApiError('Invalid competition status filter.', 'VALIDATION_ERROR'),
          };
        }
        query = query.eq('status', f.status);
      }
      if (f.parentEventId !== undefined) {
        const { value, error } = validateUuid(f.parentEventId, 'parentEventId');
        if (error) return { error };
        query = query.eq('parent_event_id', value);
      }
      return { query };
    },
  });
}

/** @param {Object} payload */
export function createAdminTechnicalPreEvent(payload) {
  return runCreateMutation({
    table: 'datara_technical_pre_events',
    rawPayload: payload,
    fieldMap: TECHNICAL_PRE_EVENT_FIELD_MAP,
    validate: validateTechnicalPreEventPayload,
    context: 'Failed to create DATARA technical competition',
  });
}

/** @param {string} id @param {Object} payload */
export function updateAdminTechnicalPreEvent(id, payload) {
  return runUpdateMutation({
    table: 'datara_technical_pre_events',
    pkValue: id,
    pkLabel: 'Competition ID',
    rawPayload: payload,
    fieldMap: TECHNICAL_PRE_EVENT_FIELD_MAP,
    validate: validateTechnicalPreEventPayload,
    context: 'Failed to update DATARA technical competition',
  });
}

/** @param {string} id */
export function deleteAdminTechnicalPreEvent(id) {
  return runDeleteMutation({
    table: 'datara_technical_pre_events',
    pkValue: id,
    pkLabel: 'Competition ID',
    context: 'Failed to delete DATARA technical competition',
  });
}
