import { supabase } from '../lib/supabaseClient';
import { resolvePublicMediaUrl } from './dataraApi';
import {
  buildDefaultCardDetailSections,
  buildTemplateSections,
  PAGE_TEMPLATES,
} from '../datara/builder/builderSchema';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const VALID_BUCKETS = new Set(['datara-public-media', 'datara-private-staging']);

function createBuilderError(message, code = 'EVENT_BUILDER_ERROR', cause = null) {
  const err = new Error(message);
  err.code = code;
  if (cause) {
    err.cause = cause;
    if (cause.code) err.dbCode = cause.code;
  }
  return err;
}

function getClient() {
  if (!supabase || typeof supabase.from !== 'function') {
    return {
      client: null,
      error: createBuilderError(
        'Supabase client is not configured.',
        'NOT_CONFIGURED'
      ),
    };
  }
  return { client: supabase, error: null };
}

function validateUuid(value, label = 'ID') {
  if (typeof value !== 'string' || !UUID_REGEX.test(value.trim())) {
    return {
      value: null,
      error: createBuilderError(`${label} must be a valid UUID.`, 'VALIDATION_ERROR'),
    };
  }
  return { value: value.trim().toLowerCase(), error: null };
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function sanitizeNullableString(value) {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') return String(value);
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function sanitizeSafeUrl(value) {
  const trimmed = sanitizeNullableString(value);
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function assertValidExternalUrl(value, label) {
  const trimmed = sanitizeNullableString(value);
  if (!trimmed) return null;
  const safe = sanitizeSafeUrl(trimmed);
  if (!safe) {
    throw createBuilderError(
      `${label} must start with http:// or https://.`,
      'VALIDATION_ERROR'
    );
  }
  return safe;
}

function assertCleanPayload(payload, prohibitedKeys) {
  for (const key of prohibitedKeys) {
    if (Object.prototype.hasOwnProperty.call(payload, key)) {
      throw createBuilderError(
        `Field "${key}" is managed automatically and cannot be set directly.`,
        'INVALID_REQUEST'
      );
    }
  }
}

function assertNoPrivateStagingRef(record, label) {
  const bucketFields = [
    'media_bucket',
    'image_bucket',
    'landscape_banner_bucket',
    'portrait_banner_bucket',
  ];
  for (const field of bucketFields) {
    if (record?.[field] === 'datara-private-staging') {
      throw createBuilderError(
        `${label} references private staging media (${field}). Promote or clear staging media first.`,
        'STAGING_MEDIA_NOT_ALLOWED'
      );
    }
  }
}

/**
 * Resolves safe public media URLs inside a published snapshot or draft preview payload.
 * Private staging objects never resolve to public URLs.
 */
export function resolveBuilderMediaSlot(bucket, path, externalUrl) {
  if (bucket === 'datara-private-staging') {
    return {
      url: null,
      isStaged: true,
      bucket,
      path: path || null,
    };
  }
  const url = resolvePublicMediaUrl(bucket, path, externalUrl);
  return {
    url,
    isStaged: false,
    bucket: bucket || null,
    path: path || null,
  };
}

export const CUSTOM_MEDIA_ARRAY_BY_TYPE = Object.freeze({
  artists: {
    arrayKey: 'artists',
    slots: [
      {
        slot: 'photo',
        label: 'Artist Portrait',
        bucketKey: 'photoBucket',
        pathKey: 'photoPath',
        urlKey: 'photoUrl',
        altKey: 'photoAlt',
      },
      {
        slot: 'banner',
        label: 'Stage Banner (16:9)',
        bucketKey: 'bannerBucket',
        pathKey: 'bannerPath',
        urlKey: 'bannerUrl',
        altKey: 'bannerAlt',
      },
    ],
  },
  awards: {
    arrayKey: 'categories',
    slots: [
      {
        slot: 'badge',
        label: 'Category Badge',
        bucketKey: 'badgeBucket',
        pathKey: 'badgePath',
        urlKey: 'badgeUrl',
        altKey: 'badgeAlt',
      },
    ],
  },
  awardees: {
    arrayKey: 'awardees',
    slots: [
      {
        slot: 'photo',
        label: 'Awardee Portrait (3:4)',
        bucketKey: 'photoBucket',
        pathKey: 'photoPath',
        urlKey: 'photoUrl',
        altKey: 'photoAlt',
      },
    ],
  },
  gallery: {
    arrayKey: 'images',
    slots: [
      {
        slot: 'image',
        label: 'Gallery Image',
        bucketKey: 'mediaBucket',
        pathKey: 'mediaPath',
        legacyBucketKey: 'stagingBucket',
        legacyPathKey: 'stagingPath',
        urlKey: 'url',
        altKey: 'alt',
      },
    ],
  },
  image_carousel: {
    arrayKey: 'slides',
    slots: [
      {
        slot: 'slide',
        label: 'Carousel Slide',
        bucketKey: 'mediaBucket',
        pathKey: 'mediaPath',
        legacyBucketKey: 'stagingBucket',
        legacyPathKey: 'stagingPath',
        urlKey: 'url',
        altKey: 'alt',
      },
    ],
  },
  partner_grid: {
    arrayKey: 'partners',
    slots: [
      {
        slot: 'logo',
        label: 'Partner Logo',
        bucketKey: 'logoBucket',
        pathKey: 'logoPath',
        urlKey: 'logoUrl',
        altKey: null,
      },
    ],
  },
});

function resolveCustomSectionMediaData(sectionType, sectionData, isDraftPreview) {
  if (!isPlainObject(sectionData)) return sectionData || {};
  const spec = CUSTOM_MEDIA_ARRAY_BY_TYPE[sectionType];
  if (!spec || !Array.isArray(sectionData[spec.arrayKey])) {
    return sectionData;
  }

  const nextArr = sectionData[spec.arrayKey].map((entry) => {
    if (!isPlainObject(entry)) return entry;
    const updated = { ...entry };
    for (const s of spec.slots) {
      const bucket =
        entry[s.bucketKey] ||
        (s.legacyBucketKey ? entry[s.legacyBucketKey] : null) ||
        null;
      const path =
        entry[s.pathKey] ||
        (s.legacyPathKey ? entry[s.legacyPathKey] : null) ||
        null;
      const fallbackUrl = entry[s.urlKey] || null;
      const resolved = resolveBuilderMediaSlot(bucket, path, fallbackUrl);
      updated[s.urlKey] = resolved.url;
      updated[`${s.slot}IsStaged`] = resolved.isStaged;
      if (isDraftPreview && resolved.isStaged) {
        updated[`${s.slot}StagingBucket`] = resolved.bucket;
        updated[`${s.slot}StagingPath`] = resolved.path;
      }
      if (!isDraftPreview && resolved.isStaged) {
        // Ensure public normalization never retains private staging references
        delete updated[s.bucketKey];
        delete updated[s.pathKey];
        if (s.legacyBucketKey) delete updated[s.legacyBucketKey];
        if (s.legacyPathKey) delete updated[s.legacyPathKey];
      }
    }
    return updated;
  });

  return {
    ...sectionData,
    [spec.arrayKey]: nextArr,
  };
}

export function normalizeSnapshotForRender(rawPageRow, { isDraftPreview = false } = {}) {
  if (!rawPageRow || !isPlainObject(rawPageRow.snapshot)) return null;
  const snapshot = rawPageRow.snapshot;
  const rawSections = Array.isArray(snapshot.sections) ? snapshot.sections : [];

  const sections = rawSections
    .slice()
    .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))
    .map((section) => {
      const media = resolveBuilderMediaSlot(
        section.media_bucket,
        section.media_path,
        section.media_external_url
      );
      const landscape = resolveBuilderMediaSlot(
        section.landscape_banner_bucket,
        section.landscape_banner_path,
        section.landscape_banner_external_url
      );
      const portrait = resolveBuilderMediaSlot(
        section.portrait_banner_bucket,
        section.portrait_banner_path,
        section.portrait_banner_external_url
      );

      const rawItems = Array.isArray(section.items) ? section.items : [];
      const items = rawItems
        .slice()
        .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))
        .map((item) => {
          const itemImage = resolveBuilderMediaSlot(
            item.image_bucket,
            item.image_path,
            item.image_external_url
          );
          const itemLandscape = resolveBuilderMediaSlot(
            item.landscape_banner_bucket,
            item.landscape_banner_path,
            item.landscape_banner_external_url
          );
          const itemPortrait = resolveBuilderMediaSlot(
            item.portrait_banner_bucket,
            item.portrait_banner_path,
            item.portrait_banner_external_url
          );

          const rawDetailSections = Array.isArray(item.detail_sections)
            ? item.detail_sections
            : [];
          const detailSections = rawDetailSections
            .slice()
            .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))
            .map((ds) => {
              const dsMedia = resolveBuilderMediaSlot(
                ds.media_bucket,
                ds.media_path,
                ds.media_external_url
              );
              return {
                ...ds,
                section_data: resolveCustomSectionMediaData(
                  ds.section_type,
                  ds.section_data,
                  isDraftPreview
                ),
                mediaUrl: dsMedia.url,
                mediaIsStaged: dsMedia.isStaged,
              };
            });

          return {
            ...item,
            imageUrl: itemImage.url,
            imageIsStaged: itemImage.isStaged,
            landscapeBannerUrl: itemLandscape.url,
            landscapeBannerIsStaged: itemLandscape.isStaged,
            portraitBannerUrl: itemPortrait.url,
            portraitBannerIsStaged: itemPortrait.isStaged,
            detailSections,
          };
        });

      return {
        ...section,
        section_data: resolveCustomSectionMediaData(
          section.section_type,
          section.section_data,
          isDraftPreview
        ),
        mediaUrl: media.url,
        mediaIsStaged: media.isStaged,
        landscapeBannerUrl: landscape.url,
        landscapeBannerIsStaged: landscape.isStaged,
        portraitBannerUrl: portrait.url,
        portraitBannerIsStaged: portrait.isStaged,
        items,
      };
    });

  return {
    pageId: rawPageRow.page_id || snapshot.page?.id || null,
    eventId: rawPageRow.event_id || snapshot.event?.id || null,
    eventSlug: rawPageRow.event_slug || snapshot.event?.slug || null,
    eventTitle: rawPageRow.event_title || snapshot.event?.title || null,
    templateKey: rawPageRow.template_key || snapshot.page?.template_key || null,
    revisionId: rawPageRow.revision_id || null,
    revisionNumber: rawPageRow.revision_number ?? null,
    publishedAt: rawPageRow.published_at || null,
    isDraftPreview: Boolean(isDraftPreview),
    pageSettings: isPlainObject(snapshot.page?.settings) ? snapshot.page.settings : {},
    sections,
  };
}

// ============================================================================
// PUBLIC READ METHODS (Published Revisions Only via datara_public_event_pages)
// ============================================================================

export async function getPublicBuilderPageByEventSlug(eventSlug) {
  const { client, error } = getClient();
  if (error) return { data: null, error };

  const slug = sanitizeNullableString(eventSlug)?.toLowerCase() || '';
  if (!slug || !SLUG_REGEX.test(slug)) {
    return { data: null, error: null };
  }

  const { data, error: queryError } = await client
    .from('datara_public_event_pages')
    .select(
      'page_id, event_id, event_slug, event_title, template_key, revision_id, revision_number, published_at, snapshot'
    )
    .eq('event_slug', slug)
    .maybeSingle();

  if (queryError) {
    return {
      data: null,
      error: createBuilderError(
        queryError.message || 'Unable to load published event page.',
        'QUERY_ERROR',
        queryError
      ),
    };
  }

  if (!data) return { data: null, error: null };

  return {
    data: normalizeSnapshotForRender(data, { isDraftPreview: false }),
    error: null,
  };
}

export async function getPublicBuilderPagesSummary() {
  const { client, error } = getClient();
  if (error) return { data: [], error };

  const { data, error: queryError } = await client
    .from('datara_public_event_pages')
    .select('page_id, event_id, event_slug, event_title, template_key, revision_number, published_at');

  if (queryError) {
    return {
      data: [],
      error: createBuilderError(
        queryError.message || 'Unable to load published event pages.',
        'QUERY_ERROR',
        queryError
      ),
    };
  }

  return { data: data || [], error: null };
}

export async function getPublicBuilderCardDetail(eventSlug, itemSlug) {
  const normalizedItemSlug = sanitizeNullableString(itemSlug)?.toLowerCase() || '';
  if (!normalizedItemSlug || !SLUG_REGEX.test(normalizedItemSlug)) {
    return { data: null, error: null };
  }

  const pageRes = await getPublicBuilderPageByEventSlug(eventSlug);
  if (pageRes.error) return { data: null, error: pageRes.error };
  if (!pageRes.data) return { data: null, error: null };

  for (const section of pageRes.data.sections) {
    for (const item of section.items || []) {
      if (item.detail_page_enabled && item.slug === normalizedItemSlug) {
        return {
          data: {
            page: pageRes.data,
            section,
            item,
            detailSections: item.detailSections || [],
          },
          error: null,
        };
      }
    }
  }

  return { data: null, error: null };
}

// ============================================================================
// ADMIN & EDITOR OPERATIONS (Authenticated RLS + Publish RPC)
// ============================================================================

export async function listAdminEventPages() {
  const { client, error } = getClient();
  if (error) return { data: [], error };

  const { data, error: queryError } = await client
    .from('datara_event_pages')
    .select(
      'id, event_id, page_mode, template_key, status, has_unpublished_changes, draft_version, published_revision_id, published_at, updated_at, created_at'
    )
    .order('updated_at', { ascending: false });

  if (queryError) {
    return {
      data: [],
      error: createBuilderError(
        queryError.message || 'Unable to load builder page statuses.',
        'QUERY_ERROR',
        queryError
      ),
    };
  }

  return { data: data || [], error: null };
}

export async function getAdminEventBuilderWorkspace(eventId) {
  const { client, error } = getClient();
  if (error) return { data: null, error };

  const idCheck = validateUuid(eventId, 'eventId');
  if (idCheck.error) return { data: null, error: idCheck.error };

  const [eventRes, pageRes] = await Promise.all([
    client.from('datara_events').select('*').eq('id', idCheck.value).maybeSingle(),
    client.from('datara_event_pages').select('*').eq('event_id', idCheck.value).maybeSingle(),
  ]);

  if (eventRes.error) {
    return {
      data: null,
      error: createBuilderError(
        eventRes.error.message || 'Failed to load target event.',
        'QUERY_ERROR',
        eventRes.error
      ),
    };
  }

  if (!eventRes.data) {
    return {
      data: null,
      error: createBuilderError('Event not found.', 'NOT_FOUND'),
    };
  }

  if (pageRes.error) {
    return {
      data: null,
      error: createBuilderError(
        pageRes.error.message || 'Failed to load builder page.',
        'QUERY_ERROR',
        pageRes.error
      ),
    };
  }

  const page = pageRes.data || null;
  if (!page) {
    return {
      data: {
        event: eventRes.data,
        page: null,
        sections: [],
        items: [],
        detailSections: [],
        customMedia: [],
        revisions: [],
      },
      error: null,
    };
  }

  const [sectionsRes, itemsRes, revisionsRes, customMediaRes] = await Promise.all([
    client
      .from('datara_event_sections')
      .select('*')
      .eq('page_id', page.id)
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: true }),
    client
      .from('datara_event_section_items')
      .select('*')
      .eq('page_id', page.id)
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: true }),
    client
      .from('datara_event_page_revisions')
      .select('id, page_id, revision_number, status, summary, published_at, published_by')
      .eq('page_id', page.id)
      .order('revision_number', { ascending: false })
      .limit(10),
    client
      .from('datara_builder_custom_media')
      .select('*')
      .eq('page_id', page.id),
  ]);

  if (sectionsRes.error) {
    return {
      data: null,
      error: createBuilderError(sectionsRes.error.message, 'QUERY_ERROR', sectionsRes.error),
    };
  }
  if (itemsRes.error) {
    return {
      data: null,
      error: createBuilderError(itemsRes.error.message, 'QUERY_ERROR', itemsRes.error),
    };
  }
  if (revisionsRes.error) {
    return {
      data: null,
      error: createBuilderError(revisionsRes.error.message, 'QUERY_ERROR', revisionsRes.error),
    };
  }

  const itemIds = (itemsRes.data || []).map((item) => item.id).filter(Boolean);
  let detailSections = [];
  if (itemIds.length > 0) {
    const detailRes = await client
      .from('datara_event_item_sections')
      .select('*')
      .in('item_id', itemIds)
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (detailRes.error) {
      return {
        data: null,
        error: createBuilderError(detailRes.error.message, 'QUERY_ERROR', detailRes.error),
      };
    }
    detailSections = detailRes.data || [];
  }

  return {
    data: {
      event: eventRes.data,
      page,
      sections: sectionsRes.data || [],
      items: itemsRes.data || [],
      detailSections,
      customMedia: customMediaRes?.error ? [] : customMediaRes?.data || [],
      revisions: revisionsRes.data || [],
    },
    error: null,
  };
}

export async function ensureAdminEventPage(
  eventId,
  { templateKey = 'general_event', pageMode = 'builder', applyTemplate = true } = {}
) {
  const { client, error } = getClient();
  if (error) return { data: null, error };

  const idCheck = validateUuid(eventId, 'eventId');
  if (idCheck.error) return { data: null, error: idCheck.error };

  const workspaceRes = await getAdminEventBuilderWorkspace(idCheck.value);
  if (workspaceRes.error) return workspaceRes;

  const { event, page, sections } = workspaceRes.data;
  const resolvedTemplate = PAGE_TEMPLATES[templateKey] ? templateKey : 'general_event';

  let activePage = page;
  if (!activePage) {
    const insertRes = await client
      .from('datara_event_pages')
      .insert({
        event_id: event.id,
        page_mode: pageMode === 'legacy_custom' ? 'legacy_custom' : 'builder',
        template_key: resolvedTemplate,
        status: 'draft',
      })
      .select('*')
      .single();

    if (insertRes.error) {
      return {
        data: null,
        error: createBuilderError(
          insertRes.error.message || 'Failed to create event builder page.',
          'CREATE_ERROR',
          insertRes.error
        ),
      };
    }
    activePage = insertRes.data;
  }

  if (applyTemplate && sections.length === 0 && activePage.page_mode === 'builder') {
    const templateSections = buildTemplateSections(resolvedTemplate, event).map((sec) => ({
      ...sec,
      page_id: activePage.id,
    }));
    if (templateSections.length > 0) {
      const { error: secErr } = await client
        .from('datara_event_sections')
        .insert(templateSections);
      if (secErr) {
        return {
          data: null,
          error: createBuilderError(
            secErr.message || 'Failed to initialize starter sections.',
            'CREATE_ERROR',
            secErr
          ),
        };
      }
    }
  }

  return getAdminEventBuilderWorkspace(idCheck.value);
}

export async function applyTemplateToAdminEventPage(pageId, templateKey, eventRow = null) {
  const { client, error } = getClient();
  if (error) return { data: null, error };

  const idCheck = validateUuid(pageId, 'pageId');
  if (idCheck.error) return { data: null, error: idCheck.error };

  if (!PAGE_TEMPLATES[templateKey]) {
    return {
      data: null,
      error: createBuilderError(`Unknown template key "${templateKey}".`, 'VALIDATION_ERROR'),
    };
  }

  const { data: existingSections, error: fetchErr } = await client
    .from('datara_event_sections')
    .select('id')
    .eq('page_id', idCheck.value)
    .limit(1);

  if (fetchErr) {
    return {
      data: null,
      error: createBuilderError(fetchErr.message, 'QUERY_ERROR', fetchErr),
    };
  }

  if ((existingSections || []).length > 0) {
    // Delete current draft sections cleanly when replacing starter layout
    const { error: delErr } = await client
      .from('datara_event_sections')
      .delete()
      .eq('page_id', idCheck.value);
    if (delErr) {
      return {
        data: null,
        error: createBuilderError(delErr.message, 'DELETE_ERROR', delErr),
      };
    }
  }

  const starterRows = buildTemplateSections(templateKey, eventRow).map((sec) => ({
    ...sec,
    page_id: idCheck.value,
  }));

  const { error: insertErr } = await client
    .from('datara_event_sections')
    .insert(starterRows);

  if (insertErr) {
    return {
      data: null,
      error: createBuilderError(insertErr.message, 'CREATE_ERROR', insertErr),
    };
  }

  const { data: updatedPage, error: pageErr } = await client
    .from('datara_event_pages')
    .update({
      template_key: templateKey,
      page_mode: 'builder',
    })
    .eq('id', idCheck.value)
    .select('*')
    .single();

  if (pageErr) {
    return {
      data: null,
      error: createBuilderError(pageErr.message, 'UPDATE_ERROR', pageErr),
    };
  }

  return { data: updatedPage, error: null };
}

export async function updateAdminEventPage(pageId, updates) {
  const { client, error } = getClient();
  if (error) return { data: null, error };

  const idCheck = validateUuid(pageId, 'pageId');
  if (idCheck.error) return { data: null, error: idCheck.error };
  if (!isPlainObject(updates)) {
    return {
      data: null,
      error: createBuilderError('Updates must be an object.', 'VALIDATION_ERROR'),
    };
  }

  try {
    assertCleanPayload(updates, [
      'id',
      'event_id',
      'status',
      'published_revision_id',
      'published_at',
      'published_by',
      'created_by',
      'updated_by',
    ]);
  } catch (err) {
    return { data: null, error: err };
  }

  const patch = {};
  if (updates.page_mode !== undefined) {
    if (updates.page_mode !== 'builder' && updates.page_mode !== 'legacy_custom') {
      return {
        data: null,
        error: createBuilderError('Invalid page_mode.', 'VALIDATION_ERROR'),
      };
    }
    patch.page_mode = updates.page_mode;
  }
  if (updates.template_key !== undefined) {
    patch.template_key = sanitizeNullableString(updates.template_key);
  }
  if (updates.settings !== undefined) {
    if (!isPlainObject(updates.settings)) {
      return {
        data: null,
        error: createBuilderError('settings must be a JSON object.', 'VALIDATION_ERROR'),
      };
    }
    patch.settings = updates.settings;
  }

  const { data, error: updateErr } = await client
    .from('datara_event_pages')
    .update(patch)
    .eq('id', idCheck.value)
    .select('*')
    .single();

  if (updateErr) {
    return {
      data: null,
      error: createBuilderError(updateErr.message, 'UPDATE_ERROR', updateErr),
    };
  }

  return { data, error: null };
}

function buildSectionWritePayload(input, { isCreate = false } = {}) {
  assertCleanPayload(input, [
    'id',
    'created_by',
    'updated_by',
    'created_at',
    'updated_at',
    'page_id',
    'item_id',
    'status',
  ]);

  const payload = {};
  if (isCreate || input.section_type !== undefined) {
    const type = sanitizeNullableString(input.section_type)?.toLowerCase();
    if (!type || !/^[a-z][a-z0-9_]{1,58}$/.test(type)) {
      throw createBuilderError('Invalid section_type.', 'VALIDATION_ERROR');
    }
    payload.section_type = type;
  }
  if (input.eyebrow !== undefined) payload.eyebrow = sanitizeNullableString(input.eyebrow);
  if (input.heading !== undefined) payload.heading = sanitizeNullableString(input.heading);
  if (input.subheading !== undefined) payload.subheading = sanitizeNullableString(input.subheading);
  if (input.content !== undefined) payload.content = sanitizeNullableString(input.content);
  if (input.media_alt !== undefined) payload.media_alt = sanitizeNullableString(input.media_alt);
  if (input.landscape_banner_alt !== undefined) {
    payload.landscape_banner_alt = sanitizeNullableString(input.landscape_banner_alt);
  }
  if (input.portrait_banner_alt !== undefined) {
    payload.portrait_banner_alt = sanitizeNullableString(input.portrait_banner_alt);
  }
  if (input.media_external_url !== undefined) {
    payload.media_external_url = assertValidExternalUrl(
      input.media_external_url,
      'Media external URL'
    );
  }
  if (input.landscape_banner_external_url !== undefined) {
    payload.landscape_banner_external_url = assertValidExternalUrl(
      input.landscape_banner_external_url,
      'Landscape banner external URL'
    );
  }
  if (input.portrait_banner_external_url !== undefined) {
    payload.portrait_banner_external_url = assertValidExternalUrl(
      input.portrait_banner_external_url,
      'Portrait banner external URL'
    );
  }
  if (input.media_bucket !== undefined || input.media_path !== undefined) {
    const b = sanitizeNullableString(input.media_bucket);
    const p = sanitizeNullableString(input.media_path);
    if (Boolean(b) !== Boolean(p) || (b && !VALID_BUCKETS.has(b))) {
      throw createBuilderError('media_bucket and media_path must be paired.', 'VALIDATION_ERROR');
    }
    payload.media_bucket = b;
    payload.media_path = p;
  }
  if (input.landscape_banner_bucket !== undefined || input.landscape_banner_path !== undefined) {
    const b = sanitizeNullableString(input.landscape_banner_bucket);
    const p = sanitizeNullableString(input.landscape_banner_path);
    if (Boolean(b) !== Boolean(p) || (b && !VALID_BUCKETS.has(b))) {
      throw createBuilderError(
        'landscape_banner_bucket and path must be paired.',
        'VALIDATION_ERROR'
      );
    }
    payload.landscape_banner_bucket = b;
    payload.landscape_banner_path = p;
  }
  if (input.portrait_banner_bucket !== undefined || input.portrait_banner_path !== undefined) {
    const b = sanitizeNullableString(input.portrait_banner_bucket);
    const p = sanitizeNullableString(input.portrait_banner_path);
    if (Boolean(b) !== Boolean(p) || (b && !VALID_BUCKETS.has(b))) {
      throw createBuilderError(
        'portrait_banner_bucket and path must be paired.',
        'VALIDATION_ERROR'
      );
    }
    payload.portrait_banner_bucket = b;
    payload.portrait_banner_path = p;
  }
  if (input.layout_config !== undefined) {
    payload.layout_config = isPlainObject(input.layout_config) ? input.layout_config : {};
  }
  if (input.source_config !== undefined) {
    payload.source_config = isPlainObject(input.source_config) ? input.source_config : {};
  }
  if (input.section_data !== undefined) {
    payload.section_data = isPlainObject(input.section_data) ? input.section_data : {};
  }
  if (input.is_visible !== undefined) payload.is_visible = Boolean(input.is_visible);
  if (input.display_order !== undefined && Number.isInteger(Number(input.display_order))) {
    payload.display_order = Number(input.display_order);
  }
  if (isCreate) {
    payload.status = 'draft';
  }
  return payload;
}

export async function createAdminPageSection(pageId, input) {
  const { client, error } = getClient();
  if (error) return { data: null, error };

  const idCheck = validateUuid(pageId, 'pageId');
  if (idCheck.error) return { data: null, error: idCheck.error };

  let payload;
  try {
    payload = buildSectionWritePayload(input || {}, { isCreate: true });
    payload.page_id = idCheck.value;
  } catch (err) {
    return { data: null, error: err };
  }

  const { data, error: insertErr } = await client
    .from('datara_event_sections')
    .insert(payload)
    .select('*')
    .single();

  if (insertErr) {
    const message =
      insertErr.code === '23505'
        ? 'Only one Hero section is allowed per event page.'
        : insertErr.message || 'Unable to add section.';
    return {
      data: null,
      error: createBuilderError(message, 'CREATE_ERROR', insertErr),
    };
  }

  return { data, error: null };
}

export async function updateAdminPageSection(sectionId, updates) {
  const { client, error } = getClient();
  if (error) return { data: null, error };

  const idCheck = validateUuid(sectionId, 'sectionId');
  if (idCheck.error) return { data: null, error: idCheck.error };

  let payload;
  try {
    payload = buildSectionWritePayload(updates || {}, { isCreate: false });
  } catch (err) {
    return { data: null, error: err };
  }

  const { data, error: updateErr } = await client
    .from('datara_event_sections')
    .update(payload)
    .eq('id', idCheck.value)
    .select('*')
    .single();

  if (updateErr) {
    return {
      data: null,
      error: createBuilderError(updateErr.message || 'Unable to update section.', 'UPDATE_ERROR', updateErr),
    };
  }

  return { data, error: null };
}

export async function deleteAdminPageSection(sectionId) {
  const { client, error } = getClient();
  if (error) return { data: null, error };

  const idCheck = validateUuid(sectionId, 'sectionId');
  if (idCheck.error) return { data: null, error: idCheck.error };

  const { error: delErr } = await client
    .from('datara_event_sections')
    .delete()
    .eq('id', idCheck.value);

  if (delErr) {
    return {
      data: null,
      error: createBuilderError(delErr.message || 'Unable to delete section.', 'DELETE_ERROR', delErr),
    };
  }

  return { data: { deleted: true, id: idCheck.value }, error: null };
}

export async function reorderAdminPageSections(pageId, orderedSectionIds) {
  const { client, error } = getClient();
  if (error) return { data: null, error };

  const idCheck = validateUuid(pageId, 'pageId');
  if (idCheck.error) return { data: null, error: idCheck.error };

  if (!Array.isArray(orderedSectionIds)) {
    return {
      data: null,
      error: createBuilderError('orderedSectionIds must be an array.', 'VALIDATION_ERROR'),
    };
  }

  for (let index = 0; index < orderedSectionIds.length; index++) {
    const secCheck = validateUuid(orderedSectionIds[index], `sectionId[${index}]`);
    if (secCheck.error) return { data: null, error: secCheck.error };

    const { error: updErr } = await client
      .from('datara_event_sections')
      .update({ display_order: index })
      .eq('id', secCheck.value)
      .eq('page_id', idCheck.value);

    if (updErr) {
      return {
        data: null,
        error: createBuilderError(updErr.message || 'Failed to reorder sections.', 'UPDATE_ERROR', updErr),
      };
    }
  }

  return { data: { ok: true, orderedSectionIds }, error: null };
}

export async function duplicateAdminPageSection(sectionId, nextDisplayOrder = null) {
  const { client, error } = getClient();
  if (error) return { data: null, error };

  const idCheck = validateUuid(sectionId, 'sectionId');
  if (idCheck.error) return { data: null, error: idCheck.error };

  const { data: source, error: fetchErr } = await client
    .from('datara_event_sections')
    .select('*')
    .eq('id', idCheck.value)
    .maybeSingle();

  if (fetchErr || !source) {
    return {
      data: null,
      error: createBuilderError(fetchErr?.message || 'Section not found.', 'NOT_FOUND', fetchErr),
    };
  }

  if (source.section_type === 'hero') {
    return {
      data: null,
      error: createBuilderError('The Hero section cannot be duplicated because each page allows one Hero.', 'VALIDATION_ERROR'),
    };
  }

  const copyHeading = source.heading ? `${source.heading} (Copy)` : 'Section Copy';
  const cloneRes = await client
    .from('datara_event_sections')
    .insert({
      page_id: source.page_id,
      section_type: source.section_type,
      eyebrow: source.eyebrow,
      heading: copyHeading.slice(0, 255),
      subheading: source.subheading,
      content: source.content,
      media_bucket: source.media_bucket === 'datara-public-media' ? source.media_bucket : null,
      media_path: source.media_bucket === 'datara-public-media' ? source.media_path : null,
      media_external_url: source.media_external_url,
      media_alt: source.media_alt,
      layout_config: source.layout_config || {},
      source_config: source.source_config || {},
      section_data: source.section_data || {},
      is_visible: source.is_visible,
      display_order:
        Number.isInteger(nextDisplayOrder) ? nextDisplayOrder : (source.display_order || 0) + 1,
      status: 'draft',
    })
    .select('*')
    .single();

  if (cloneRes.error) {
    return {
      data: null,
      error: createBuilderError(cloneRes.error.message, 'CREATE_ERROR', cloneRes.error),
    };
  }

  return { data: cloneRes.data, error: null };
}

// ============================================================================
// CARD COLLECTION ITEM CRUD & REORDERING
// ============================================================================

function buildItemWritePayload(input, { isCreate = false } = {}) {
  assertCleanPayload(input, [
    'id',
    'page_id',
    'section_id',
    'created_by',
    'updated_by',
    'created_at',
    'updated_at',
    'status',
  ]);

  const payload = {};
  if (isCreate || input.title !== undefined) {
    const title = sanitizeNullableString(input.title);
    if (!title) throw createBuilderError('Card Title is required.', 'VALIDATION_ERROR');
    payload.title = title.slice(0, 200);
  }
  if (input.card_type !== undefined) {
    payload.card_type = sanitizeNullableString(input.card_type) || 'standard';
  }
  if (input.slug !== undefined) {
    const slug = sanitizeNullableString(input.slug)?.toLowerCase() || null;
    if (slug && !SLUG_REGEX.test(slug)) {
      throw createBuilderError(
        'Card URL slug may only contain lowercase letters, numbers, and hyphens.',
        'VALIDATION_ERROR'
      );
    }
    payload.slug = slug;
  }
  if (input.detail_page_enabled !== undefined) {
    payload.detail_page_enabled = Boolean(input.detail_page_enabled);
  }
  const effectiveDetailEnabled =
    payload.detail_page_enabled ?? Boolean(input.detail_page_enabled);
  if (effectiveDetailEnabled && input.slug !== undefined && !payload.slug) {
    throw createBuilderError(
      'A URL slug is required when Individual Detail Page is enabled.',
      'VALIDATION_ERROR'
    );
  }

  if (input.subtitle !== undefined) payload.subtitle = sanitizeNullableString(input.subtitle);
  if (input.short_description !== undefined) {
    payload.short_description = sanitizeNullableString(input.short_description);
  }
  if (input.full_description !== undefined) {
    payload.full_description = sanitizeNullableString(input.full_description);
  }
  if (input.badge !== undefined) payload.badge = sanitizeNullableString(input.badge);
  if (input.icon !== undefined) payload.icon = sanitizeNullableString(input.icon);
  if (input.item_date !== undefined) payload.item_date = sanitizeNullableString(input.item_date);
  if (input.start_time !== undefined) payload.start_time = sanitizeNullableString(input.start_time);
  if (input.end_time !== undefined) payload.end_time = sanitizeNullableString(input.end_time);
  if (input.timezone !== undefined) {
    payload.timezone = sanitizeNullableString(input.timezone) || 'Asia/Kolkata';
  }
  if (input.venue !== undefined) payload.venue = sanitizeNullableString(input.venue);
  if (input.metadata !== undefined) {
    payload.metadata = isPlainObject(input.metadata) ? input.metadata : {};
  }
  if (input.image_external_url !== undefined) {
    payload.image_external_url = assertValidExternalUrl(
      input.image_external_url,
      'Card image external URL'
    );
  }
  if (input.image_alt !== undefined) payload.image_alt = sanitizeNullableString(input.image_alt);
  if (input.landscape_banner_external_url !== undefined) {
    payload.landscape_banner_external_url = assertValidExternalUrl(
      input.landscape_banner_external_url,
      'Landscape banner external URL'
    );
  }
  if (input.landscape_banner_alt !== undefined) {
    payload.landscape_banner_alt = sanitizeNullableString(input.landscape_banner_alt);
  }
  if (input.portrait_banner_external_url !== undefined) {
    payload.portrait_banner_external_url = assertValidExternalUrl(
      input.portrait_banner_external_url,
      'Portrait banner external URL'
    );
  }
  if (input.portrait_banner_alt !== undefined) {
    payload.portrait_banner_alt = sanitizeNullableString(input.portrait_banner_alt);
  }
  if (input.action_type !== undefined) {
    payload.action_type = sanitizeNullableString(input.action_type) || 'none';
  }
  if (input.action_label !== undefined) {
    payload.action_label = sanitizeNullableString(input.action_label);
  }
  if (input.action_url !== undefined) {
    payload.action_url = assertValidExternalUrl(input.action_url, 'Action URL');
  }
  if (input.action_target_section_id !== undefined) {
    const rawTarget = sanitizeNullableString(input.action_target_section_id);
    if (!rawTarget) {
      payload.action_target_section_id = null;
    } else {
      const targetCheck = validateUuid(rawTarget, 'action_target_section_id');
      if (targetCheck.error) throw targetCheck.error;
      payload.action_target_section_id = targetCheck.value;
    }
  }
  if (input.detail_settings !== undefined) {
    payload.detail_settings = isPlainObject(input.detail_settings) ? input.detail_settings : {};
  }
  if (input.is_visible !== undefined) payload.is_visible = Boolean(input.is_visible);
  if (input.display_order !== undefined && Number.isInteger(Number(input.display_order))) {
    payload.display_order = Number(input.display_order);
  }
  if (input.source_type !== undefined) payload.source_type = sanitizeNullableString(input.source_type);
  if (input.source_id !== undefined) payload.source_id = sanitizeNullableString(input.source_id);

  if (isCreate) {
    payload.status = 'draft';
  }
  return payload;
}

export async function createAdminSectionItem(pageId, sectionId, input, { initializeDetailSections = true } = {}) {
  const { client, error } = getClient();
  if (error) return { data: null, error };

  const pageCheck = validateUuid(pageId, 'pageId');
  if (pageCheck.error) return { data: null, error: pageCheck.error };
  const secCheck = validateUuid(sectionId, 'sectionId');
  if (secCheck.error) return { data: null, error: secCheck.error };

  let payload;
  try {
    payload = buildItemWritePayload(input || {}, { isCreate: true });
    payload.page_id = pageCheck.value;
    payload.section_id = secCheck.value;
  } catch (err) {
    return { data: null, error: err };
  }

  const { data: createdItem, error: insertErr } = await client
    .from('datara_event_section_items')
    .insert(payload)
    .select('*')
    .single();

  if (insertErr) {
    const message =
      insertErr.code === '23505'
        ? 'Another detail page on this event already uses this URL slug.'
        : insertErr.message || 'Unable to create card.';
    return { data: null, error: createBuilderError(message, 'CREATE_ERROR', insertErr) };
  }

  if (createdItem.detail_page_enabled && initializeDetailSections) {
    const starterDetail = buildDefaultCardDetailSections(createdItem).map((sec) => ({
      ...sec,
      item_id: createdItem.id,
    }));
    await client.from('datara_event_item_sections').insert(starterDetail);
  }

  return { data: createdItem, error: null };
}

export async function updateAdminSectionItem(itemId, updates) {
  const { client, error } = getClient();
  if (error) return { data: null, error };

  const idCheck = validateUuid(itemId, 'itemId');
  if (idCheck.error) return { data: null, error: idCheck.error };

  let payload;
  try {
    payload = buildItemWritePayload(updates || {}, { isCreate: false });
  } catch (err) {
    return { data: null, error: err };
  }

  const { data: updatedItem, error: updateErr } = await client
    .from('datara_event_section_items')
    .update(payload)
    .eq('id', idCheck.value)
    .select('*')
    .single();

  if (updateErr) {
    const message =
      updateErr.code === '23505'
        ? 'Another detail page on this event already uses this URL slug.'
        : updateErr.message || 'Unable to update card.';
    return { data: null, error: createBuilderError(message, 'UPDATE_ERROR', updateErr) };
  }

  if (updatedItem.detail_page_enabled) {
    const { data: existingDetail } = await client
      .from('datara_event_item_sections')
      .select('id')
      .eq('item_id', updatedItem.id)
      .limit(1);

    if (!existingDetail || existingDetail.length === 0) {
      const starterDetail = buildDefaultCardDetailSections(updatedItem).map((sec) => ({
        ...sec,
        item_id: updatedItem.id,
      }));
      await client.from('datara_event_item_sections').insert(starterDetail);
    }
  }

  return { data: updatedItem, error: null };
}

export async function deleteAdminSectionItem(itemId) {
  const { client, error } = getClient();
  if (error) return { data: null, error };

  const idCheck = validateUuid(itemId, 'itemId');
  if (idCheck.error) return { data: null, error: idCheck.error };

  const { error: delErr } = await client
    .from('datara_event_section_items')
    .delete()
    .eq('id', idCheck.value);

  if (delErr) {
    return {
      data: null,
      error: createBuilderError(delErr.message || 'Unable to delete card.', 'DELETE_ERROR', delErr),
    };
  }

  return { data: { deleted: true, id: idCheck.value }, error: null };
}

export async function duplicateAdminSectionItem(itemId, nextDisplayOrder = null) {
  const { client, error } = getClient();
  if (error) return { data: null, error };

  const idCheck = validateUuid(itemId, 'itemId');
  if (idCheck.error) return { data: null, error: idCheck.error };

  const { data: source, error: fetchErr } = await client
    .from('datara_event_section_items')
    .select('*')
    .eq('id', idCheck.value)
    .maybeSingle();

  if (fetchErr || !source) {
    return {
      data: null,
      error: createBuilderError(fetchErr?.message || 'Card not found.', 'NOT_FOUND', fetchErr),
    };
  }

  const copySlug = source.slug ? `${source.slug}-${Date.now().toString(36)}`.slice(0, 120) : null;
  const { data: cloned, error: insertErr } = await client
    .from('datara_event_section_items')
    .insert({
      page_id: source.page_id,
      section_id: source.section_id,
      card_type: source.card_type,
      title: `${source.title} (Copy)`.slice(0, 200),
      slug: source.detail_page_enabled ? copySlug : null,
      subtitle: source.subtitle,
      short_description: source.short_description,
      full_description: source.full_description,
      badge: source.badge,
      icon: source.icon,
      item_date: source.item_date,
      start_time: source.start_time,
      end_time: source.end_time,
      timezone: source.timezone,
      venue: source.venue,
      metadata: source.metadata || {},
      image_external_url: source.image_external_url,
      image_alt: source.image_alt,
      action_type: source.action_type,
      action_label: source.action_label,
      action_url: source.action_url,
      action_target_section_id: source.action_target_section_id,
      detail_page_enabled: Boolean(source.detail_page_enabled && copySlug),
      detail_settings: source.detail_settings || {},
      is_visible: source.is_visible,
      display_order:
        Number.isInteger(nextDisplayOrder) ? nextDisplayOrder : (source.display_order || 0) + 1,
      status: 'draft',
    })
    .select('*')
    .single();

  if (insertErr) {
    return { data: null, error: createBuilderError(insertErr.message, 'CREATE_ERROR', insertErr) };
  }

  if (source.detail_page_enabled && cloned.detail_page_enabled) {
    const { data: srcDetail } = await client
      .from('datara_event_item_sections')
      .select('*')
      .eq('item_id', source.id)
      .order('display_order', { ascending: true });

    if (srcDetail && srcDetail.length > 0) {
      const clonedDetail = srcDetail.map((ds) => ({
        item_id: cloned.id,
        section_type: ds.section_type,
        eyebrow: ds.eyebrow,
        heading: ds.heading,
        subheading: ds.subheading,
        content: ds.content,
        media_external_url: ds.media_external_url,
        media_alt: ds.media_alt,
        layout_config: ds.layout_config || {},
        source_config: ds.source_config || {},
        section_data: ds.section_data || {},
        is_visible: ds.is_visible,
        display_order: ds.display_order,
        status: 'draft',
      }));
      await client.from('datara_event_item_sections').insert(clonedDetail);
    }
  }

  return { data: cloned, error: null };
}

export async function reorderAdminSectionItems(sectionId, orderedItemIds) {
  const { client, error } = getClient();
  if (error) return { data: null, error };

  const secCheck = validateUuid(sectionId, 'sectionId');
  if (secCheck.error) return { data: null, error: secCheck.error };

  if (!Array.isArray(orderedItemIds)) {
    return {
      data: null,
      error: createBuilderError('orderedItemIds must be an array.', 'VALIDATION_ERROR'),
    };
  }

  for (let index = 0; index < orderedItemIds.length; index++) {
    const itemCheck = validateUuid(orderedItemIds[index], `itemId[${index}]`);
    if (itemCheck.error) return { data: null, error: itemCheck.error };

    const { error: updErr } = await client
      .from('datara_event_section_items')
      .update({ display_order: index })
      .eq('id', itemCheck.value)
      .eq('section_id', secCheck.value);

    if (updErr) {
      return {
        data: null,
        error: createBuilderError(updErr.message || 'Failed to reorder cards.', 'UPDATE_ERROR', updErr),
      };
    }
  }

  return { data: { ok: true, orderedItemIds }, error: null };
}

// ============================================================================
// INDIVIDUAL CARD DETAIL SECTION CRUD & INDEPENDENT REORDERING
// ============================================================================

export async function createAdminItemDetailSection(itemId, input) {
  const { client, error } = getClient();
  if (error) return { data: null, error };

  const idCheck = validateUuid(itemId, 'itemId');
  if (idCheck.error) return { data: null, error: idCheck.error };

  let payload;
  try {
    payload = buildSectionWritePayload(input || {}, { isCreate: true });
    delete payload.landscape_banner_bucket;
    delete payload.landscape_banner_path;
    delete payload.landscape_banner_external_url;
    delete payload.landscape_banner_alt;
    delete payload.portrait_banner_bucket;
    delete payload.portrait_banner_path;
    delete payload.portrait_banner_external_url;
    delete payload.portrait_banner_alt;
    payload.item_id = idCheck.value;
  } catch (err) {
    return { data: null, error: err };
  }

  const { data, error: insertErr } = await client
    .from('datara_event_item_sections')
    .insert(payload)
    .select('*')
    .single();

  if (insertErr) {
    const message =
      insertErr.code === '23505'
        ? 'Only one Hero section is allowed on a card detail page.'
        : insertErr.message || 'Unable to create detail section.';
    return { data: null, error: createBuilderError(message, 'CREATE_ERROR', insertErr) };
  }

  return { data, error: null };
}

export async function updateAdminItemDetailSection(detailSectionId, updates) {
  const { client, error } = getClient();
  if (error) return { data: null, error };

  const idCheck = validateUuid(detailSectionId, 'detailSectionId');
  if (idCheck.error) return { data: null, error: idCheck.error };

  let payload;
  try {
    payload = buildSectionWritePayload(updates || {}, { isCreate: false });
    delete payload.landscape_banner_bucket;
    delete payload.landscape_banner_path;
    delete payload.landscape_banner_external_url;
    delete payload.landscape_banner_alt;
    delete payload.portrait_banner_bucket;
    delete payload.portrait_banner_path;
    delete payload.portrait_banner_external_url;
    delete payload.portrait_banner_alt;
  } catch (err) {
    return { data: null, error: err };
  }

  const { data, error: updateErr } = await client
    .from('datara_event_item_sections')
    .update(payload)
    .eq('id', idCheck.value)
    .select('*')
    .single();

  if (updateErr) {
    return {
      data: null,
      error: createBuilderError(updateErr.message || 'Unable to update detail section.', 'UPDATE_ERROR', updateErr),
    };
  }

  return { data, error: null };
}

export async function deleteAdminItemDetailSection(detailSectionId) {
  const { client, error } = getClient();
  if (error) return { data: null, error };

  const idCheck = validateUuid(detailSectionId, 'detailSectionId');
  if (idCheck.error) return { data: null, error: idCheck.error };

  const { error: delErr } = await client
    .from('datara_event_item_sections')
    .delete()
    .eq('id', idCheck.value);

  if (delErr) {
    return {
      data: null,
      error: createBuilderError(delErr.message || 'Unable to delete detail section.', 'DELETE_ERROR', delErr),
    };
  }

  return { data: { deleted: true, id: idCheck.value }, error: null };
}

export async function reorderAdminItemDetailSections(itemId, orderedDetailSectionIds) {
  const { client, error } = getClient();
  if (error) return { data: null, error };

  const idCheck = validateUuid(itemId, 'itemId');
  if (idCheck.error) return { data: null, error: idCheck.error };

  if (!Array.isArray(orderedDetailSectionIds)) {
    return {
      data: null,
      error: createBuilderError('orderedDetailSectionIds must be an array.', 'VALIDATION_ERROR'),
    };
  }

  for (let index = 0; index < orderedDetailSectionIds.length; index++) {
    const detCheck = validateUuid(orderedDetailSectionIds[index], `detailSectionId[${index}]`);
    if (detCheck.error) return { data: null, error: detCheck.error };

    const { error: updErr } = await client
      .from('datara_event_item_sections')
      .update({ display_order: index })
      .eq('id', detCheck.value)
      .eq('item_id', idCheck.value);

    if (updErr) {
      return {
        data: null,
        error: createBuilderError(updErr.message || 'Failed to reorder detail sections.', 'UPDATE_ERROR', updErr),
      };
    }
  }

  return { data: { ok: true, orderedDetailSectionIds }, error: null };
}

// ============================================================================
// CUSTOM SECTION MEDIA SLOTS (datara_builder_custom_media)
// ============================================================================

export async function ensureBuilderCustomMediaSlot({
  pageId,
  parentScope = 'event_section',
  sectionId = null,
  itemSectionId = null,
  sectionType,
  itemKey,
  slot,
  altText = null,
}) {
  const { client, error } = getClient();
  if (error) return { data: null, error };

  const pageCheck = validateUuid(pageId, 'pageId');
  if (pageCheck.error) return { data: null, error: pageCheck.error };

  const scope = parentScope === 'event_item_section' ? 'event_item_section' : 'event_section';
  const parentIdCheck = validateUuid(
    scope === 'event_item_section' ? itemSectionId : sectionId,
    scope === 'event_item_section' ? 'itemSectionId' : 'sectionId'
  );
  if (parentIdCheck.error) return { data: null, error: parentIdCheck.error };

  const spec = CUSTOM_MEDIA_ARRAY_BY_TYPE[sectionType];
  const validSlot = spec?.slots?.some((s) => s.slot === slot);
  if (!spec || !validSlot) {
    return {
      data: null,
      error: createBuilderError(
        `Slot "${slot}" is not allowed on custom section type "${sectionType}".`,
        'VALIDATION_ERROR'
      ),
    };
  }

  const normalizedKey = sanitizeNullableString(itemKey);
  if (!normalizedKey) {
    return {
      data: null,
      error: createBuilderError('A stable itemKey is required for custom media.', 'VALIDATION_ERROR'),
    };
  }

  const parentCol = scope === 'event_item_section' ? 'item_section_id' : 'section_id';
  const { data: existing, error: fetchErr } = await client
    .from('datara_builder_custom_media')
    .select('*')
    .eq(parentCol, parentIdCheck.value)
    .eq('item_key', normalizedKey)
    .eq('slot', slot)
    .maybeSingle();

  if (fetchErr) {
    return {
      data: null,
      error: createBuilderError(fetchErr.message || 'Unable to inspect custom media slot.', 'QUERY_ERROR', fetchErr),
    };
  }
  if (existing) {
    return { data: existing, error: null };
  }

  const { data: inserted, error: insertErr } = await client
    .from('datara_builder_custom_media')
    .insert({
      page_id: pageCheck.value,
      parent_scope: scope,
      section_id: scope === 'event_section' ? parentIdCheck.value : null,
      item_section_id: scope === 'event_item_section' ? parentIdCheck.value : null,
      section_type: sectionType,
      item_key: normalizedKey,
      slot,
      alt_text: sanitizeNullableString(altText),
      status: 'draft',
    })
    .select('*')
    .single();

  if (insertErr) {
    return {
      data: null,
      error: createBuilderError(insertErr.message || 'Unable to create custom media slot.', 'CREATE_ERROR', insertErr),
    };
  }

  return { data: inserted, error: null };
}

export async function syncSectionCustomMediaEntries({
  pageId,
  parentScope = 'event_section',
  sectionId = null,
  itemSectionId = null,
  sectionType,
  sectionData,
}) {
  const { client, error } = getClient();
  if (error) return { data: null, error };

  const spec = CUSTOM_MEDIA_ARRAY_BY_TYPE[sectionType];
  if (!spec || !isPlainObject(sectionData) || !Array.isArray(sectionData[spec.arrayKey])) {
    return { data: [], error: null };
  }

  const scope = parentScope === 'event_item_section' ? 'event_item_section' : 'event_section';
  const parentCol = scope === 'event_item_section' ? 'item_section_id' : 'section_id';
  const targetParentId = scope === 'event_item_section' ? itemSectionId : sectionId;
  const idCheck = validateUuid(targetParentId, parentCol);
  if (idCheck.error) return { data: null, error: idCheck.error };

  const activeKeys = new Set(
    sectionData[spec.arrayKey]
      .map((entry) => sanitizeNullableString(entry?.id))
      .filter(Boolean)
  );

  // Clean up orphaned draft custom media rows that no longer exist in the array and have no uploaded storage file
  const { data: existingRows } = await client
    .from('datara_builder_custom_media')
    .select('id, item_key, slot, media_bucket, media_path, status')
    .eq(parentCol, idCheck.value);

  for (const row of existingRows || []) {
    if (!activeKeys.has(row.item_key) && !row.media_path && row.status !== 'published') {
      await client.from('datara_builder_custom_media').delete().eq('id', row.id);
    }
  }

  const ensured = [];
  for (const entry of sectionData[spec.arrayKey]) {
    const key = sanitizeNullableString(entry?.id);
    if (!key) continue;
    for (const s of spec.slots) {
      const altVal = s.altKey ? sanitizeNullableString(entry?.[s.altKey]) : null;
      const res = await ensureBuilderCustomMediaSlot({
        pageId,
        parentScope: scope,
        sectionId,
        itemSectionId,
        sectionType,
        itemKey: key,
        slot: s.slot,
        altText: altVal,
      });
      if (res.data) ensured.push(res.data);
    }
  }

  return { data: ensured, error: null };
}

/**
 * Deletes an emptied/unattached draft `datara_builder_custom_media` row by ID.
 * Call `deleteDataraMedia` first whenever `media_bucket` and `media_path` are populated.
 */
export async function deleteBuilderCustomMediaRow(customMediaId) {
  const { client, error } = getClient();
  if (error) return { data: null, error };

  const idCheck = validateUuid(customMediaId, 'customMediaId');
  if (idCheck.error) return { data: null, error: idCheck.error };

  const { error: delErr } = await client
    .from('datara_builder_custom_media')
    .delete()
    .eq('id', idCheck.value);

  if (delErr) {
    return {
      data: null,
      error: createBuilderError(
        delErr.message || 'Unable to remove cleared custom media slot row.',
        'DELETE_ERROR',
        delErr
      ),
    };
  }

  return { data: { deleted: true, id: idCheck.value }, error: null };
}

// ============================================================================
// PUBLISH / UNPUBLISH / DUPLICATE / DRAFT PREVIEW BUILDER
// ============================================================================

function inspectExternalUrlForStagingOrSigned(urlValue, label) {
  const val = sanitizeNullableString(urlValue);
  if (!val) return;
  if (val.includes('datara-private-staging') || val.includes('/storage/v1/object/sign/')) {
    throw createBuilderError(
      `${label} contains an unpromoted private staging reference or signed URL.`,
      'STAGING_MEDIA_NOT_ALLOWED'
    );
  }
}

export async function publishAdminEventPage(pageId, summary = null) {
  const { client, error } = getClient();
  if (error) return { data: null, error };

  const idCheck = validateUuid(pageId, 'pageId');
  if (idCheck.error) return { data: null, error: idCheck.error };

  const [secsRes, itemsRes, customRes] = await Promise.all([
    client
      .from('datara_event_sections')
      .select(
        'id, section_type, heading, is_visible, media_bucket, media_path, media_external_url, landscape_banner_bucket, landscape_banner_path, landscape_banner_external_url, portrait_banner_bucket, portrait_banner_path, portrait_banner_external_url, section_data'
      )
      .eq('page_id', idCheck.value)
      .eq('is_visible', true),
    client
      .from('datara_event_section_items')
      .select(
        'id, section_id, title, is_visible, detail_page_enabled, image_bucket, image_path, image_external_url, landscape_banner_bucket, landscape_banner_path, landscape_banner_external_url, portrait_banner_bucket, portrait_banner_path, portrait_banner_external_url, action_url, metadata, detail_settings'
      )
      .eq('page_id', idCheck.value)
      .eq('is_visible', true),
    client
      .from('datara_builder_custom_media')
      .select('id, parent_scope, section_id, item_section_id, section_type, item_key, slot, media_bucket, media_path')
      .eq('page_id', idCheck.value),
  ]);

  const secs = secsRes?.data || [];
  const visibleSectionIds = new Set(secs.map((s) => s.id));
  const items = (itemsRes?.data || []).filter((i) => visibleSectionIds.has(i.section_id));
  const detailItemIds = items.filter((i) => i.detail_page_enabled).map((i) => i.id);

  let detailSecs = [];
  if (detailItemIds.length > 0) {
    const detRes = await client
      .from('datara_event_item_sections')
      .select('id, item_id, section_type, heading, is_visible, media_bucket, media_path, media_external_url, section_data')
      .in('item_id', detailItemIds)
      .eq('is_visible', true);
    detailSecs = detRes?.data || [];
  }

  const visibleDetailIds = new Set(detailSecs.map((d) => d.id));
  const customRows = customRes?.error ? [] : customRes?.data || [];
  const secTitleById = new Map(
    secs.map((s) => [s.id, sanitizeNullableString(s.heading) || s.section_type])
  );
  const itemTitleById = new Map(items.map((i) => [i.id, i.title || 'Card']));
  const detailTitleById = new Map(
    detailSecs.map((d) => [
      d.id,
      `${itemTitleById.get(d.item_id) || 'Card'} -> ${sanitizeNullableString(d.heading) || d.section_type}`,
    ])
  );

  try {
    for (const sec of secs) {
      const label = `Section "${sec.heading || sec.section_type}"`;
      assertNoPrivateStagingRef(sec, label);
      inspectExternalUrlForStagingOrSigned(sec.media_external_url, label);
      inspectExternalUrlForStagingOrSigned(sec.landscape_banner_external_url, label);
      inspectExternalUrlForStagingOrSigned(sec.portrait_banner_external_url, label);
      const secDataStr = JSON.stringify(sec.section_data || {});
      if (secDataStr.includes('datara-private-staging') || secDataStr.includes('/storage/v1/object/sign/')) {
        throw createBuilderError(
          `${label} contains unpromoted private staging media or signed URLs inside custom content.`,
          'STAGING_MEDIA_NOT_ALLOWED'
        );
      }
    }

    for (const item of items) {
      const label = `Card "${item.title || 'Untitled'}"`;
      assertNoPrivateStagingRef(item, label);
      inspectExternalUrlForStagingOrSigned(item.image_external_url, label);
      inspectExternalUrlForStagingOrSigned(item.landscape_banner_external_url, label);
      inspectExternalUrlForStagingOrSigned(item.portrait_banner_external_url, label);
      inspectExternalUrlForStagingOrSigned(item.action_url, label);
      const metaStr = JSON.stringify({ m: item.metadata || {}, d: item.detail_settings || {} });
      if (metaStr.includes('datara-private-staging') || metaStr.includes('/storage/v1/object/sign/')) {
        throw createBuilderError(
          `${label} metadata contains an unpromoted staging reference.`,
          'STAGING_MEDIA_NOT_ALLOWED'
        );
      }
    }

    for (const ds of detailSecs) {
      const label = `Detail section "${detailTitleById.get(ds.id) || ds.section_type}"`;
      assertNoPrivateStagingRef(ds, label);
      inspectExternalUrlForStagingOrSigned(ds.media_external_url, label);
      const dsDataStr = JSON.stringify(ds.section_data || {});
      if (dsDataStr.includes('datara-private-staging') || dsDataStr.includes('/storage/v1/object/sign/')) {
        throw createBuilderError(
          `${label} contains unpromoted private staging media or signed URLs inside custom content.`,
          'STAGING_MEDIA_NOT_ALLOWED'
        );
      }
    }

    for (const cm of customRows) {
      const isActive =
        cm.parent_scope === 'event_section'
          ? visibleSectionIds.has(cm.section_id)
          : visibleDetailIds.has(cm.item_section_id);
      if (!isActive) continue;

      const parentLabel =
        cm.parent_scope === 'event_section'
          ? `section "${secTitleById.get(cm.section_id) || cm.section_type}"`
          : `detail section "${detailTitleById.get(cm.item_section_id) || cm.section_type}"`;

      if (cm.media_bucket === 'datara-private-staging') {
        throw createBuilderError(
          `Custom media slot "${cm.slot}" on ${parentLabel} (entry "${cm.item_key}") still references datara-private-staging. Promote or remove it first.`,
          'STAGING_MEDIA_NOT_ALLOWED'
        );
      }
      if (cm.media_bucket && cm.media_bucket !== 'datara-public-media') {
        throw createBuilderError(
          `Custom media slot "${cm.slot}" on ${parentLabel} uses invalid bucket "${cm.media_bucket}".`,
          'VALIDATION_ERROR'
        );
      }
      if (cm.media_path && cm.media_path.includes('datara-private-staging')) {
        throw createBuilderError(
          `Custom media slot "${cm.slot}" on ${parentLabel} has a staging path reference.`,
          'STAGING_MEDIA_NOT_ALLOWED'
        );
      }
    }
  } catch (err) {
    return { data: null, error: err };
  }

  const { data, error: rpcErr } = await client.rpc('datara_publish_event_page', {
    p_page_id: idCheck.value,
    p_summary: sanitizeNullableString(summary),
  });

  if (rpcErr) {
    return {
      data: null,
      error: createBuilderError(
        rpcErr.message || 'Failed to publish event page.',
        'PUBLISH_ERROR',
        rpcErr
      ),
    };
  }

  return { data, error: null };
}

export async function unpublishAdminEventPage(pageId) {
  const { client, error } = getClient();
  if (error) return { data: null, error };

  const idCheck = validateUuid(pageId, 'pageId');
  if (idCheck.error) return { data: null, error: idCheck.error };

  const { data, error: rpcErr } = await client.rpc('datara_unpublish_event_page', {
    p_page_id: idCheck.value,
  });

  if (rpcErr) {
    return {
      data: null,
      error: createBuilderError(
        rpcErr.message || 'Failed to unpublish event page.',
        'UNPUBLISH_ERROR',
        rpcErr
      ),
    };
  }

  return { data, error: null };
}

export async function duplicateAdminEventPageConfig(sourceEventId, targetEventId) {
  const { error } = getClient();
  if (error) return { data: null, error };

  const srcRes = await getAdminEventBuilderWorkspace(sourceEventId);
  if (srcRes.error) return srcRes;
  if (!srcRes.data?.page || srcRes.data.sections.length === 0) {
    return {
      data: null,
      error: createBuilderError('Source event has no builder sections to duplicate.', 'NOT_FOUND'),
    };
  }

  const tgtRes = await ensureAdminEventPage(targetEventId, {
    templateKey: srcRes.data.page.template_key || 'general_event',
    applyTemplate: false,
  });
  if (tgtRes.error) return tgtRes;

  const targetPageId = tgtRes.data.page.id;
  if (tgtRes.data.sections.length > 0) {
    return {
      data: null,
      error: createBuilderError(
        'Target event already has builder sections. Clear or edit them directly before duplicating.',
        'CONFLICT'
      ),
    };
  }

  const itemMap = new Map();
  const detailByItem = new Map();
  for (const ds of srcRes.data.detailSections || []) {
    if (!detailByItem.has(ds.item_id)) detailByItem.set(ds.item_id, []);
    detailByItem.get(ds.item_id).push(ds);
  }
  const itemsBySection = new Map();
  for (const item of srcRes.data.items || []) {
    if (!itemsBySection.has(item.section_id)) itemsBySection.set(item.section_id, []);
    itemsBySection.get(item.section_id).push(item);
  }

  for (const sec of srcRes.data.sections) {
    const newSecRes = await createAdminPageSection(targetPageId, {
      section_type: sec.section_type,
      eyebrow: sec.eyebrow,
      heading: sec.heading,
      subheading: sec.subheading,
      content: sec.content,
      media_external_url: sec.media_external_url,
      media_alt: sec.media_alt,
      landscape_banner_external_url: sec.landscape_banner_external_url,
      landscape_banner_alt: sec.landscape_banner_alt,
      portrait_banner_external_url: sec.portrait_banner_external_url,
      portrait_banner_alt: sec.portrait_banner_alt,
      layout_config: sec.layout_config || {},
      source_config: sec.source_config || {},
      section_data: sec.section_data || {},
      is_visible: sec.is_visible,
      display_order: sec.display_order,
    });
    if (newSecRes.error) return newSecRes;

    const newSecId = newSecRes.data.id;
    for (const item of itemsBySection.get(sec.id) || []) {
      const newItemRes = await createAdminSectionItem(
        targetPageId,
        newSecId,
        {
          card_type: item.card_type,
          title: item.title,
          slug: item.slug,
          subtitle: item.subtitle,
          short_description: item.short_description,
          full_description: item.full_description,
          badge: item.badge,
          icon: item.icon,
          item_date: item.item_date,
          start_time: item.start_time,
          end_time: item.end_time,
          timezone: item.timezone,
          venue: item.venue,
          metadata: item.metadata || {},
          image_external_url: item.image_external_url,
          image_alt: item.image_alt,
          action_type: item.action_type,
          action_label: item.action_label,
          action_url: item.action_url,
          detail_page_enabled: item.detail_page_enabled,
          detail_settings: item.detail_settings || {},
          is_visible: item.is_visible,
          display_order: item.display_order,
        },
        { initializeDetailSections: false }
      );
      if (newItemRes.error) return newItemRes;

      itemMap.set(item.id, newItemRes.data.id);
      for (const ds of detailByItem.get(item.id) || []) {
        const newDsRes = await createAdminItemDetailSection(newItemRes.data.id, {
          section_type: ds.section_type,
          eyebrow: ds.eyebrow,
          heading: ds.heading,
          subheading: ds.subheading,
          content: ds.content,
          media_external_url: ds.media_external_url,
          media_alt: ds.media_alt,
          layout_config: ds.layout_config || {},
          source_config: ds.source_config || {},
          section_data: ds.section_data || {},
          is_visible: ds.is_visible,
          display_order: ds.display_order,
        });
        if (newDsRes.error) return newDsRes;
      }
    }
  }

  return getAdminEventBuilderWorkspace(targetEventId);
}

/**
 * Pure helper transforming Admin working draft records into the identical normalized
 * format expected by the public renderer, for instant authorized draft Preview.
 */
function mergeWorkspaceCustomMediaIntoSectionData(section, customMediaByParentKey) {
  const spec = CUSTOM_MEDIA_ARRAY_BY_TYPE[section?.section_type];
  if (!spec || !isPlainObject(section?.section_data) || !Array.isArray(section.section_data[spec.arrayKey])) {
    return section?.section_data || {};
  }

  const nextArr = section.section_data[spec.arrayKey].map((entry) => {
    if (!isPlainObject(entry)) return entry;
    const itemKey = sanitizeNullableString(entry.id);
    if (!itemKey) return entry;

    const updated = { ...entry };
    for (const s of spec.slots) {
      const rec = customMediaByParentKey.get(`${section.id}::${itemKey}::${s.slot}`);
      if (!rec || !rec.media_bucket || !rec.media_path) continue;
      updated[s.bucketKey] = rec.media_bucket;
      updated[s.pathKey] = rec.media_path;
      if (s.legacyBucketKey) delete updated[s.legacyBucketKey];
      if (s.legacyPathKey) delete updated[s.legacyPathKey];
      if (s.altKey && !sanitizeNullableString(updated[s.altKey]) && rec.alt_text) {
        updated[s.altKey] = rec.alt_text;
      }
    }
    return updated;
  });

  return {
    ...section.section_data,
    [spec.arrayKey]: nextArr,
  };
}

export function buildDraftPreviewPage(workspace, { includeHidden = false } = {}) {
  if (!workspace?.event) return null;
  const page = workspace.page || {
    id: null,
    event_id: workspace.event.id,
    page_mode: 'builder',
    template_key: null,
    settings: {},
  };

  const customMediaByParentKey = new Map();
  for (const cm of workspace.customMedia || []) {
    const parentId = cm.parent_scope === 'event_item_section' ? cm.item_section_id : cm.section_id;
    if (parentId && cm.item_key && cm.slot) {
      customMediaByParentKey.set(`${parentId}::${cm.item_key}::${cm.slot}`, cm);
    }
  }

  const itemsBySection = new Map();
  for (const item of workspace.items || []) {
    if (!includeHidden && item.is_visible === false) continue;
    if (!itemsBySection.has(item.section_id)) itemsBySection.set(item.section_id, []);
    itemsBySection.get(item.section_id).push(item);
  }

  const detailByItem = new Map();
  for (const ds of workspace.detailSections || []) {
    if (!includeHidden && ds.is_visible === false) continue;
    if (!detailByItem.has(ds.item_id)) detailByItem.set(ds.item_id, []);
    detailByItem.get(ds.item_id).push({
      ...ds,
      section_data: mergeWorkspaceCustomMediaIntoSectionData(ds, customMediaByParentKey),
    });
  }

  const sections = (workspace.sections || [])
    .filter((sec) => includeHidden || sec.is_visible !== false)
    .slice()
    .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))
    .map((sec) => ({
      ...sec,
      section_data: mergeWorkspaceCustomMediaIntoSectionData(sec, customMediaByParentKey),
      items: (itemsBySection.get(sec.id) || [])
        .slice()
        .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))
        .map((item) => ({
          ...item,
          detail_sections: item.detail_page_enabled
            ? (detailByItem.get(item.id) || [])
                .slice()
                .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))
            : [],
        })),
    }));

  return normalizeSnapshotForRender(
    {
      page_id: page.id,
      event_id: workspace.event.id,
      event_slug: workspace.event.slug,
      event_title: workspace.event.title,
      template_key: page.template_key,
      revision_id: page.published_revision_id,
      revision_number: page.draft_version || 1,
      published_at: page.published_at,
      snapshot: {
        schema_version: 1,
        page: {
          id: page.id,
          event_id: workspace.event.id,
          page_mode: page.page_mode,
          template_key: page.template_key,
          settings: page.settings || {},
        },
        event: {
          id: workspace.event.id,
          slug: workspace.event.slug,
          title: workspace.event.title,
        },
        sections,
      },
    },
    { isDraftPreview: true }
  );
}
