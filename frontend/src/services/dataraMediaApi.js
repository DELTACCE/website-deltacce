import { supabase } from '../lib/supabaseClient';

export const DATARA_MEDIA_MAX_BYTES = 52428800; // 50 MiB

export const ALLOWED_DATARA_MEDIA_MIME_TYPES = Object.freeze([
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/webm',
  'application/pdf',
]);

const ALLOWED_MIME_SET = new Set(ALLOWED_DATARA_MEDIA_MIME_TYPES);
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ALLOWED_ENTITY_SLOTS = {
  event: new Set(['poster', 'landscape_banner', 'portrait_banner']),
  events: new Set(['poster', 'landscape_banner', 'portrait_banner']),
  announcement: new Set(['media', 'attachment']),
  announcements: new Set(['media', 'attachment']),
  partner: new Set(['logo']),
  partners: new Set(['logo']),
  gallery: new Set(['media', 'thumbnail']),
  award_category: new Set(['badge']),
  award_categories: new Set(['badge']),
  awardee: new Set(['photo']),
  awardees: new Set(['photo']),
  artist: new Set(['photo', 'banner']),
  artists: new Set(['photo', 'banner']),
  technical_pre_event: new Set(['poster', 'landscape_banner', 'portrait_banner']),
  technical_pre_events: new Set(['poster', 'landscape_banner', 'portrait_banner']),
  'technical-pre-events': new Set(['poster', 'landscape_banner', 'portrait_banner']),
  event_section: new Set(['media', 'landscape_banner', 'portrait_banner']),
  event_sections: new Set(['media', 'landscape_banner', 'portrait_banner']),
  'event-sections': new Set(['media', 'landscape_banner', 'portrait_banner']),
  event_section_item: new Set(['image', 'landscape_banner', 'portrait_banner']),
  event_section_items: new Set(['image', 'landscape_banner', 'portrait_banner']),
  'event-section-items': new Set(['image', 'landscape_banner', 'portrait_banner']),
  event_item_section: new Set(['media']),
  event_item_sections: new Set(['media']),
  'event-item-sections': new Set(['media']),
  builder_custom_media: new Set(['photo', 'banner', 'badge', 'image', 'slide', 'logo']),
  'builder-custom-media': new Set(['photo', 'banner', 'badge', 'image', 'slide', 'logo']),
  datara_builder_custom_media: new Set(['photo', 'banner', 'badge', 'image', 'slide', 'logo']),
};

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function createMediaApiError(
  message,
  { code = 'MEDIA_ERROR', status = null, cause = null } = {}
) {
  const err = new Error(message);
  err.code = code;
  if (status !== null) err.status = status;
  if (cause) err.cause = cause;
  return err;
}

function validateEntitySlotArgs(options) {
  if (!isPlainObject(options)) {
    return {
      error: createMediaApiError('Media request options must be an object.', {
        code: 'VALIDATION_ERROR',
      }),
    };
  }

  const { entityType, entityId, slot, bucket, path, storagePath } = options;

  if (bucket !== undefined || path !== undefined || storagePath !== undefined) {
    return {
      error: createMediaApiError(
        'Bucket and storage path cannot be provided directly by clients.',
        { code: 'INVALID_REQUEST' }
      ),
    };
  }

  if (typeof entityType !== 'string' || typeof slot !== 'string') {
    return {
      error: createMediaApiError('entityType and slot are required strings.', {
        code: 'VALIDATION_ERROR',
      }),
    };
  }

  const entityKey = entityType.trim().toLowerCase();
  const slotKey = slot.trim().toLowerCase();
  const allowedSlots = ALLOWED_ENTITY_SLOTS[entityKey];

  if (!allowedSlots || !allowedSlots.has(slotKey)) {
    return {
      error: createMediaApiError('Invalid DATARA entityType or media slot.', {
        code: 'VALIDATION_ERROR',
      }),
    };
  }

  if (typeof entityId !== 'string' || !UUID_REGEX.test(entityId.trim())) {
    return {
      error: createMediaApiError('entityId must be a valid UUID.', {
        code: 'VALIDATION_ERROR',
      }),
    };
  }

  return {
    error: null,
    entityType: entityKey,
    entityId: entityId.trim().toLowerCase(),
    slot: slotKey,
  };
}

async function getVerifiedSessionToken() {
  if (!supabase) {
    return {
      token: null,
      error: createMediaApiError(
        'Supabase client is not configured.',
        { code: 'NOT_CONFIGURED' }
      ),
    };
  }

  const { data: sessionData, error: sessionError } =
    await supabase.auth.getSession();
  if (sessionError) {
    return {
      token: null,
      error: createMediaApiError(
        sessionError.message || 'Unable to retrieve authentication session.',
        { code: 'AUTH_ERROR', status: 401, cause: sessionError }
      ),
    };
  }

  const accessToken = sessionData?.session?.access_token;
  if (!accessToken) {
    return {
      token: null,
      error: createMediaApiError(
        'Authentication required for DATARA media management.',
        { code: 'AUTH_REQUIRED', status: 401 }
      ),
    };
  }

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData?.user?.id) {
    return {
      token: null,
      error: createMediaApiError(
        'Authentication session is invalid or expired.',
        { code: 'INVALID_TOKEN', status: 401, cause: userError }
      ),
    };
  }

  return { token: accessToken, error: null };
}

async function parseMediaFunctionError(error) {
  const status =
    typeof error?.context?.status === 'number' ? error.context.status : null;
  let parsed = null;
  let rawText = '';

  if (error?.context) {
    try {
      const target =
        typeof error.context.clone === 'function'
          ? error.context.clone()
          : error.context;
      if (typeof target?.text === 'function') {
        rawText = await target.text();
        parsed = rawText ? JSON.parse(rawText) : null;
      } else if (typeof target?.json === 'function') {
        parsed = await target.json();
      }
    } catch {
      parsed = null;
    }
  }

  if (error?.name === 'FunctionsFetchError') {
    return createMediaApiError(
      'Unable to reach the media management service. Ensure Supabase and the Edge Runtime are running.',
      { code: 'NETWORK_ERROR', cause: error }
    );
  }

  const parsedMessage =
    parsed?.error || parsed?.message || parsed?.msg || parsed?.error_description || '';

  if (status === 502 || status === 503 || status === 504) {
    const detail = parsedMessage || rawText.trim();
    return createMediaApiError(
      `Media service unavailable (HTTP ${status}${detail ? `: ${detail}` : ''}). Ensure the Supabase Edge Runtime is running.`,
      {
        code: parsed?.code || 'EDGE_RUNTIME_UNAVAILABLE',
        status,
        cause: error,
      }
    );
  }

  return createMediaApiError(
    parsedMessage || rawText.trim() || error?.message || 'Media operation failed.',
    {
      code: parsed?.code || (status === 403 ? 'FORBIDDEN' : 'MEDIA_ERROR'),
      status,
      cause: error,
    }
  );
}

async function invokeManageMedia(body, accessToken) {
  try {
    const { data, error } = await supabase.functions.invoke(
      'manage-datara-media',
      {
        body,
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    if (error) {
      return { data: null, error: await parseMediaFunctionError(error) };
    }

    if (!isPlainObject(data) || data.ok !== true) {
      return {
        data: null,
        error: createMediaApiError(
          'Unexpected response from media management service.',
          { code: 'INVALID_RESPONSE' }
        ),
      };
    }

    return { data, error: null };
  } catch (err) {
    return {
      data: null,
      error: createMediaApiError(
        'Unable to reach the media management service.',
        { code: 'NETWORK_ERROR', cause: err }
      ),
    };
  }
}

/**
 * Uploads a validated media file via `manage-datara-media` into `datara-private-staging`
 * and updates the corresponding database slot metadata. Never writes directly to Storage.
 *
 * @param {Object} params
 * @param {File|Blob} params.file - File object (JPEG, PNG, WebP, MP4, WebM, PDF; max 50 MiB).
 * @param {string} params.entityType - Target entity (`event`, `announcement`, `partner`, `gallery`, `award_category`, `awardee`, `artist`).
 * @param {string} params.entityId - Target record UUID.
 * @param {string} params.slot - Entity media slot (`poster`, `media`, `attachment`, `logo`, `thumbnail`, `badge`, `photo`, `banner`).
 * @returns {Promise<{ data: Object|null, error: Error|null }>}
 */
export async function uploadDataraMedia(params) {
  const validated = validateEntitySlotArgs(params);
  if (validated.error) return { data: null, error: validated.error };

  const { file } = params;
  if (!file || typeof file.arrayBuffer !== 'function' || typeof file.size !== 'number') {
    return {
      data: null,
      error: createMediaApiError('A valid File or Blob is required.', {
        code: 'VALIDATION_ERROR',
      }),
    };
  }

  if (file.size <= 0) {
    return {
      data: null,
      error: createMediaApiError('File must not be empty.', {
        code: 'VALIDATION_ERROR',
      }),
    };
  }

  if (file.size > DATARA_MEDIA_MAX_BYTES) {
    return {
      data: null,
      error: createMediaApiError(
        'File exceeds the 50 MB maximum upload limit.',
        { code: 'FILE_TOO_LARGE', status: 413 }
      ),
    };
  }

  const mime = typeof file.type === 'string' ? file.type.split(';')[0].trim().toLowerCase() : '';
  if (!ALLOWED_MIME_SET.has(mime)) {
    return {
      data: null,
      error: createMediaApiError(
        'Unsupported file type. Allowed types: JPEG, PNG, WebP, MP4, WebM, PDF.',
        { code: 'UNSUPPORTED_MEDIA_TYPE', status: 400 }
      ),
    };
  }

  const { token, error: authError } = await getVerifiedSessionToken();
  if (authError) return { data: null, error: authError };

  const formData = new FormData();
  formData.append('action', 'upload');
  formData.append('entityType', validated.entityType);
  formData.append('entityId', validated.entityId);
  formData.append('slot', validated.slot);
  formData.append('file', file, file.name || `upload.${mime.split('/')[1] || 'bin'}`);

  return invokeManageMedia(formData, token);
}

/**
 * Promotes media for an entity slot from `datara-private-staging` to `datara-public-media`.
 * Requires `admin` or `super_admin`. Does not auto-publish the parent record.
 *
 * @param {Object} params
 * @param {string} params.entityType
 * @param {string} params.entityId
 * @param {string} params.slot
 * @returns {Promise<{ data: Object|null, error: Error|null }>}
 */
export async function promoteStagingMedia(params) {
  const validated = validateEntitySlotArgs(params);
  if (validated.error) return { data: null, error: validated.error };

  const { token, error: authError } = await getVerifiedSessionToken();
  if (authError) return { data: null, error: authError };

  return invokeManageMedia(
    {
      action: 'promote',
      entityType: validated.entityType,
      entityId: validated.entityId,
      slot: validated.slot,
    },
    token
  );
}

/**
 * Deletes media attached to an entity slot safely via `manage-datara-media`.
 * Blocks deletion when referenced by published content and preserves shared objects.
 * Requires `admin` or `super_admin`.
 *
 * @param {Object} params
 * @param {string} params.entityType
 * @param {string} params.entityId
 * @param {string} params.slot
 * @returns {Promise<{ data: Object|null, error: Error|null }>}
 */
export async function deleteDataraMedia(params) {
  const validated = validateEntitySlotArgs(params);
  if (validated.error) return { data: null, error: validated.error };

  const { token, error: authError } = await getVerifiedSessionToken();
  if (authError) return { data: null, error: authError };

  return invokeManageMedia(
    {
      action: 'delete',
      entityType: validated.entityType,
      entityId: validated.entityId,
      slot: validated.slot,
    },
    token
  );
}
