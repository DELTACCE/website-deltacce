-- ============================================================================
-- DATARA Event Builder — Normalized Custom Section Media & Publish Validation
-- ============================================================================
-- Forward, non-destructive migration introducing a normalized media-slot table
-- (`public.datara_builder_custom_media`) for custom JSONB section arrays
-- (`artists`, `awards`, `awardees`, `gallery`, `image_carousel`, `partner_grid`)
-- on both parent event sections and card detail sections.
--
-- Preserves all existing migrations, tables, RLS rules, and the security
-- barrier `datara_event_page_revisions_snapshot_check`.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Normalized Custom Media Table
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.datara_builder_custom_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  page_id UUID NOT NULL REFERENCES public.datara_event_pages(id) ON DELETE CASCADE,
  parent_scope VARCHAR(30) NOT NULL
    CHECK (parent_scope IN ('event_section', 'event_item_section')),
  section_id UUID REFERENCES public.datara_event_sections(id) ON DELETE CASCADE,
  item_section_id UUID REFERENCES public.datara_event_item_sections(id) ON DELETE CASCADE,
  section_type VARCHAR(60) NOT NULL
    CHECK (section_type IN ('artists', 'awards', 'awardees', 'gallery', 'image_carousel', 'partner_grid')),
  item_key VARCHAR(120) NOT NULL
    CHECK (pg_catalog.char_length(pg_catalog.btrim(item_key)) >= 1),
  slot VARCHAR(40) NOT NULL,
  media_bucket VARCHAR(60)
    CHECK (media_bucket IS NULL OR media_bucket IN ('datara-public-media', 'datara-private-staging')),
  media_path TEXT,
  media_external_url TEXT
    CHECK (media_external_url IS NULL OR media_external_url ~* '^https?://[^\s/$.?#].[^\s]*$'),
  alt_text VARCHAR(255),
  mime_type VARCHAR(100),
  file_size_bytes BIGINT
    CHECK (file_size_bytes IS NULL OR file_size_bytes > 0),
  status VARCHAR(20) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published', 'unpublished', 'archived')),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_datara_builder_custom_media_parent CHECK (
    (parent_scope = 'event_section' AND section_id IS NOT NULL AND item_section_id IS NULL)
    OR (parent_scope = 'event_item_section' AND item_section_id IS NOT NULL AND section_id IS NULL)
  ),
  CONSTRAINT chk_datara_builder_custom_media_slot_allowlist CHECK (
    (section_type = 'artists' AND slot IN ('photo', 'banner'))
    OR (section_type = 'awards' AND slot = 'badge')
    OR (section_type = 'awardees' AND slot = 'photo')
    OR (section_type = 'gallery' AND slot = 'image')
    OR (section_type = 'image_carousel' AND slot = 'slide')
    OR (section_type = 'partner_grid' AND slot = 'logo')
  ),
  CONSTRAINT chk_datara_builder_custom_media_pair CHECK (
    (media_bucket IS NULL) = (media_path IS NULL)
  ),
  CONSTRAINT chk_datara_builder_custom_media_no_staging_when_published CHECK (
    status <> 'published'
    OR media_bucket IS DISTINCT FROM 'datara-private-staging'
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_datara_builder_custom_media_sec_item_slot
  ON public.datara_builder_custom_media (section_id, item_key, slot)
  WHERE section_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_datara_builder_custom_media_item_sec_item_slot
  ON public.datara_builder_custom_media (item_section_id, item_key, slot)
  WHERE item_section_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_datara_builder_custom_media_page
  ON public.datara_builder_custom_media (page_id, section_type);

CREATE INDEX IF NOT EXISTS idx_datara_builder_custom_media_bucket_path
  ON public.datara_builder_custom_media (media_bucket, media_path)
  WHERE media_bucket IS NOT NULL AND media_path IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 2. Dirty-Page Trigger Extension & Child Triggers
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.datara_mark_event_page_dirty_from_child()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_page_id UUID;
  v_item_id UUID;
BEGIN
  IF COALESCE(current_setting('datara.publishing_page', TRUE), '') = 'on' THEN
    RETURN NULL;
  END IF;

  IF TG_TABLE_NAME = 'datara_event_sections' THEN
    v_page_id := COALESCE(NEW.page_id, OLD.page_id);
  ELSIF TG_TABLE_NAME = 'datara_event_section_items' THEN
    v_page_id := COALESCE(NEW.page_id, OLD.page_id);
  ELSIF TG_TABLE_NAME = 'datara_event_item_sections' THEN
    v_item_id := COALESCE(NEW.item_id, OLD.item_id);
    SELECT i.page_id INTO v_page_id
    FROM public.datara_event_section_items AS i
    WHERE i.id = v_item_id;
  ELSIF TG_TABLE_NAME = 'datara_builder_custom_media' THEN
    v_page_id := COALESCE(NEW.page_id, OLD.page_id);
  END IF;

  IF v_page_id IS NOT NULL THEN
    UPDATE public.datara_event_pages
    SET
      has_unpublished_changes = TRUE,
      draft_version = draft_version + 1,
      updated_at = NOW()
    WHERE id = v_page_id;
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_datara_builder_custom_media_updated_at ON public.datara_builder_custom_media;
CREATE TRIGGER trg_datara_builder_custom_media_updated_at
  BEFORE INSERT OR UPDATE ON public.datara_builder_custom_media
  FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();

DROP TRIGGER IF EXISTS trg_datara_builder_custom_media_actor ON public.datara_builder_custom_media;
CREATE TRIGGER trg_datara_builder_custom_media_actor
  BEFORE INSERT OR UPDATE ON public.datara_builder_custom_media
  FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();

DROP TRIGGER IF EXISTS trg_datara_builder_custom_media_dirty ON public.datara_builder_custom_media;
CREATE TRIGGER trg_datara_builder_custom_media_dirty
  AFTER INSERT OR UPDATE OR DELETE ON public.datara_builder_custom_media
  FOR EACH ROW EXECUTE FUNCTION public.datara_mark_event_page_dirty_from_child();

DROP TRIGGER IF EXISTS trg_datara_builder_custom_media_audit ON public.datara_builder_custom_media;
CREATE TRIGGER trg_datara_builder_custom_media_audit
  AFTER INSERT OR UPDATE OR DELETE ON public.datara_builder_custom_media
  FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();

-- ----------------------------------------------------------------------------
-- 3. Snapshot Custom Media Hydration & Publish Validation
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.datara_hydrate_snapshot_custom_media(
  p_section_type TEXT,
  p_section_id UUID,
  p_item_section_id UUID,
  p_section_data JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_array_key TEXT;
  v_raw_arr JSONB;
  v_result_arr JSONB := '[]'::jsonb;
  v_elem JSONB;
  v_item_key TEXT;
  v_cleaned JSONB;
  v_photo RECORD;
  v_banner RECORD;
  v_badge RECORD;
  v_image RECORD;
  v_slide RECORD;
  v_logo RECORD;
BEGIN
  IF p_section_data IS NULL OR pg_catalog.jsonb_typeof(p_section_data) <> 'object' THEN
    RETURN COALESCE(p_section_data, '{}'::jsonb);
  END IF;

  v_array_key := CASE p_section_type
    WHEN 'artists' THEN 'artists'
    WHEN 'awards' THEN 'categories'
    WHEN 'awardees' THEN 'awardees'
    WHEN 'gallery' THEN 'images'
    WHEN 'image_carousel' THEN 'slides'
    WHEN 'partner_grid' THEN 'partners'
    ELSE NULL
  END;

  IF v_array_key IS NULL THEN
    RETURN p_section_data;
  END IF;

  v_raw_arr := p_section_data->v_array_key;
  IF v_raw_arr IS NULL OR pg_catalog.jsonb_typeof(v_raw_arr) <> 'array' THEN
    RETURN p_section_data;
  END IF;

  FOR v_elem IN SELECT value FROM pg_catalog.jsonb_array_elements(v_raw_arr)
  LOOP
    IF pg_catalog.jsonb_typeof(v_elem) <> 'object' THEN
      v_result_arr := v_result_arr || pg_catalog.jsonb_build_array(v_elem);
      CONTINUE;
    END IF;

    v_item_key := NULLIF(pg_catalog.btrim(v_elem->>'id'), '');
    -- Strip obsolete staging keys before applying canonical promoted references
    v_cleaned := v_elem - 'stagingBucket' - 'stagingPath';

    IF v_item_key IS NOT NULL THEN
      IF p_section_type = 'artists' THEN
        SELECT media_bucket, media_path, alt_text INTO v_photo
        FROM public.datara_builder_custom_media cm
        WHERE ((p_section_id IS NOT NULL AND cm.section_id = p_section_id)
            OR (p_item_section_id IS NOT NULL AND cm.item_section_id = p_item_section_id))
          AND cm.item_key = v_item_key
          AND cm.slot = 'photo'
          AND cm.media_bucket = 'datara-public-media'
          AND cm.media_path IS NOT NULL
        LIMIT 1;

        IF FOUND THEN
          v_cleaned := v_cleaned || pg_catalog.jsonb_build_object(
            'photoBucket', v_photo.media_bucket,
            'photoPath', v_photo.media_path,
            'photoAlt', COALESCE(NULLIF(v_cleaned->>'photoAlt', ''), v_photo.alt_text, '')
          );
        ELSIF v_cleaned->>'photoBucket' = 'datara-private-staging' THEN
          v_cleaned := v_cleaned - 'photoBucket' - 'photoPath';
        END IF;

        SELECT media_bucket, media_path, alt_text INTO v_banner
        FROM public.datara_builder_custom_media cm
        WHERE ((p_section_id IS NOT NULL AND cm.section_id = p_section_id)
            OR (p_item_section_id IS NOT NULL AND cm.item_section_id = p_item_section_id))
          AND cm.item_key = v_item_key
          AND cm.slot = 'banner'
          AND cm.media_bucket = 'datara-public-media'
          AND cm.media_path IS NOT NULL
        LIMIT 1;

        IF FOUND THEN
          v_cleaned := v_cleaned || pg_catalog.jsonb_build_object(
            'bannerBucket', v_banner.media_bucket,
            'bannerPath', v_banner.media_path,
            'bannerAlt', COALESCE(NULLIF(v_cleaned->>'bannerAlt', ''), v_banner.alt_text, '')
          );
        ELSIF v_cleaned->>'bannerBucket' = 'datara-private-staging' THEN
          v_cleaned := v_cleaned - 'bannerBucket' - 'bannerPath';
        END IF;

      ELSIF p_section_type = 'awards' THEN
        SELECT media_bucket, media_path, alt_text INTO v_badge
        FROM public.datara_builder_custom_media cm
        WHERE ((p_section_id IS NOT NULL AND cm.section_id = p_section_id)
            OR (p_item_section_id IS NOT NULL AND cm.item_section_id = p_item_section_id))
          AND cm.item_key = v_item_key
          AND cm.slot = 'badge'
          AND cm.media_bucket = 'datara-public-media'
          AND cm.media_path IS NOT NULL
        LIMIT 1;

        IF FOUND THEN
          v_cleaned := v_cleaned || pg_catalog.jsonb_build_object(
            'badgeBucket', v_badge.media_bucket,
            'badgePath', v_badge.media_path,
            'badgeAlt', COALESCE(NULLIF(v_cleaned->>'badgeAlt', ''), v_badge.alt_text, '')
          );
        ELSIF v_cleaned->>'badgeBucket' = 'datara-private-staging' THEN
          v_cleaned := v_cleaned - 'badgeBucket' - 'badgePath';
        END IF;

      ELSIF p_section_type = 'awardees' THEN
        SELECT media_bucket, media_path, alt_text INTO v_photo
        FROM public.datara_builder_custom_media cm
        WHERE ((p_section_id IS NOT NULL AND cm.section_id = p_section_id)
            OR (p_item_section_id IS NOT NULL AND cm.item_section_id = p_item_section_id))
          AND cm.item_key = v_item_key
          AND cm.slot = 'photo'
          AND cm.media_bucket = 'datara-public-media'
          AND cm.media_path IS NOT NULL
        LIMIT 1;

        IF FOUND THEN
          v_cleaned := v_cleaned || pg_catalog.jsonb_build_object(
            'photoBucket', v_photo.media_bucket,
            'photoPath', v_photo.media_path,
            'photoAlt', COALESCE(NULLIF(v_cleaned->>'photoAlt', ''), v_photo.alt_text, '')
          );
        ELSIF v_cleaned->>'photoBucket' = 'datara-private-staging' THEN
          v_cleaned := v_cleaned - 'photoBucket' - 'photoPath';
        END IF;

      ELSIF p_section_type = 'gallery' THEN
        SELECT media_bucket, media_path, alt_text INTO v_image
        FROM public.datara_builder_custom_media cm
        WHERE ((p_section_id IS NOT NULL AND cm.section_id = p_section_id)
            OR (p_item_section_id IS NOT NULL AND cm.item_section_id = p_item_section_id))
          AND cm.item_key = v_item_key
          AND cm.slot = 'image'
          AND cm.media_bucket = 'datara-public-media'
          AND cm.media_path IS NOT NULL
        LIMIT 1;

        IF FOUND THEN
          v_cleaned := v_cleaned || pg_catalog.jsonb_build_object(
            'mediaBucket', v_image.media_bucket,
            'mediaPath', v_image.media_path,
            'alt', COALESCE(NULLIF(v_cleaned->>'alt', ''), v_image.alt_text, '')
          );
        ELSIF v_cleaned->>'mediaBucket' = 'datara-private-staging' THEN
          v_cleaned := v_cleaned - 'mediaBucket' - 'mediaPath';
        END IF;

      ELSIF p_section_type = 'image_carousel' THEN
        SELECT media_bucket, media_path, alt_text INTO v_slide
        FROM public.datara_builder_custom_media cm
        WHERE ((p_section_id IS NOT NULL AND cm.section_id = p_section_id)
            OR (p_item_section_id IS NOT NULL AND cm.item_section_id = p_item_section_id))
          AND cm.item_key = v_item_key
          AND cm.slot = 'slide'
          AND cm.media_bucket = 'datara-public-media'
          AND cm.media_path IS NOT NULL
        LIMIT 1;

        IF FOUND THEN
          v_cleaned := v_cleaned || pg_catalog.jsonb_build_object(
            'mediaBucket', v_slide.media_bucket,
            'mediaPath', v_slide.media_path,
            'alt', COALESCE(NULLIF(v_cleaned->>'alt', ''), v_slide.alt_text, '')
          );
        ELSIF v_cleaned->>'mediaBucket' = 'datara-private-staging' THEN
          v_cleaned := v_cleaned - 'mediaBucket' - 'mediaPath';
        END IF;

      ELSIF p_section_type = 'partner_grid' THEN
        SELECT media_bucket, media_path INTO v_logo
        FROM public.datara_builder_custom_media cm
        WHERE ((p_section_id IS NOT NULL AND cm.section_id = p_section_id)
            OR (p_item_section_id IS NOT NULL AND cm.item_section_id = p_item_section_id))
          AND cm.item_key = v_item_key
          AND cm.slot = 'logo'
          AND cm.media_bucket = 'datara-public-media'
          AND cm.media_path IS NOT NULL
        LIMIT 1;

        IF FOUND THEN
          v_cleaned := v_cleaned || pg_catalog.jsonb_build_object(
            'logoBucket', v_logo.media_bucket,
            'logoPath', v_logo.media_path
          );
        ELSIF v_cleaned->>'logoBucket' = 'datara-private-staging' THEN
          v_cleaned := v_cleaned - 'logoBucket' - 'logoPath';
        END IF;
      END IF;
    END IF;

    v_result_arr := v_result_arr || pg_catalog.jsonb_build_array(v_cleaned);
  END LOOP;

  RETURN pg_catalog.jsonb_set(p_section_data, ARRAY[v_array_key], v_result_arr, TRUE);
END;
$$;

REVOKE ALL ON FUNCTION public.datara_hydrate_snapshot_custom_media(TEXT, UUID, UUID, JSONB)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.datara_publish_event_page(
  p_page_id UUID,
  p_summary TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_page public.datara_event_pages%ROWTYPE;
  v_event public.datara_events%ROWTYPE;
  v_offender TEXT;
  v_offender_slot TEXT;
  v_offender_reason TEXT;
  v_next_rev INT;
  v_rev_id UUID;
  v_snapshot JSONB;
  v_sections JSONB;
BEGIN
  IF p_page_id IS NULL THEN
    RAISE EXCEPTION 'p_page_id is required.' USING ERRCODE = '22023';
  END IF;

  IF NOT public.has_datara_role(ARRAY['super_admin', 'admin']) THEN
    RAISE EXCEPTION 'Only active DATARA admins or super admins may publish event builder pages.'
      USING ERRCODE = '42501';
  END IF;

  SELECT *
  INTO v_page
  FROM public.datara_event_pages
  WHERE id = p_page_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event builder page % was not found.', p_page_id USING ERRCODE = 'P0002';
  END IF;

  SELECT *
  INTO v_event
  FROM public.datara_events
  WHERE id = v_page.event_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Parent event % was not found.', v_page.event_id USING ERRCODE = 'P0002';
  END IF;

  -- 1. Validate canonical columns on visible top-level sections (staging, invalid bucket, or missing storage object)
  SELECT
    COALESCE(NULLIF(pg_catalog.btrim(s.heading), ''), s.section_type),
    bad.slot_name,
    bad.reason
  INTO v_offender, v_offender_slot, v_offender_reason
  FROM public.datara_event_sections AS s
  CROSS JOIN LATERAL (
    VALUES
      (
        'media',
        s.media_bucket,
        s.media_path
      ),
      (
        'landscape_banner',
        s.landscape_banner_bucket,
        s.landscape_banner_path
      ),
      (
        'portrait_banner',
        s.portrait_banner_bucket,
        s.portrait_banner_path
      )
  ) AS slot(slot_name, bucket, path)
  CROSS JOIN LATERAL (
    SELECT
      slot.slot_name,
      CASE
        WHEN slot.bucket = 'datara-private-staging' THEN 'references datara-private-staging and must be promoted to public media'
        WHEN slot.bucket IS NOT NULL AND slot.bucket <> 'datara-public-media' THEN 'uses an invalid media bucket'
        WHEN slot.path IS NOT NULL AND slot.path LIKE '%datara-private-staging%' THEN 'contains a staging path reference'
        WHEN slot.bucket = 'datara-public-media' AND slot.path IS NOT NULL AND NOT EXISTS (
          SELECT 1 FROM storage.objects AS o WHERE o.bucket_id = 'datara-public-media' AND o.name = slot.path
        ) THEN 'references a missing file in datara-public-media'
        ELSE NULL
      END AS reason
  ) AS bad
  WHERE s.page_id = p_page_id
    AND s.is_visible = TRUE
    AND bad.reason IS NOT NULL
  LIMIT 1;

  IF v_offender IS NOT NULL THEN
    RAISE EXCEPTION 'Cannot publish page: section "%" (slot "%") %.',
      v_offender, v_offender_slot, v_offender_reason
      USING ERRCODE = 'P0001';
  END IF;

  -- 2. Validate visible cards inside visible sections
  SELECT
    i.title,
    bad.slot_name,
    bad.reason
  INTO v_offender, v_offender_slot, v_offender_reason
  FROM public.datara_event_section_items AS i
  JOIN public.datara_event_sections AS s ON s.id = i.section_id
  CROSS JOIN LATERAL (
    VALUES
      ('image', i.image_bucket, i.image_path),
      ('landscape_banner', i.landscape_banner_bucket, i.landscape_banner_path),
      ('portrait_banner', i.portrait_banner_bucket, i.portrait_banner_path)
  ) AS slot(slot_name, bucket, path)
  CROSS JOIN LATERAL (
    SELECT
      slot.slot_name,
      CASE
        WHEN slot.bucket = 'datara-private-staging' THEN 'references datara-private-staging and must be promoted to public media'
        WHEN slot.bucket IS NOT NULL AND slot.bucket <> 'datara-public-media' THEN 'uses an invalid media bucket'
        WHEN slot.path IS NOT NULL AND slot.path LIKE '%datara-private-staging%' THEN 'contains a staging path reference'
        WHEN slot.bucket = 'datara-public-media' AND slot.path IS NOT NULL AND NOT EXISTS (
          SELECT 1 FROM storage.objects AS o WHERE o.bucket_id = 'datara-public-media' AND o.name = slot.path
        ) THEN 'references a missing file in datara-public-media'
        ELSE NULL
      END AS reason
  ) AS bad
  WHERE i.page_id = p_page_id
    AND s.is_visible = TRUE
    AND i.is_visible = TRUE
    AND bad.reason IS NOT NULL
  LIMIT 1;

  IF v_offender IS NOT NULL THEN
    RAISE EXCEPTION 'Cannot publish page: card "%" (slot "%") %.',
      v_offender, v_offender_slot, v_offender_reason
      USING ERRCODE = 'P0001';
  END IF;

  -- 3. Validate visible detail-page sections
  SELECT
    i.title || ' -> ' || COALESCE(NULLIF(pg_catalog.btrim(ds.heading), ''), ds.section_type),
    CASE
      WHEN ds.media_bucket = 'datara-private-staging' THEN 'references datara-private-staging and must be promoted to public media'
      WHEN ds.media_bucket IS NOT NULL AND ds.media_bucket <> 'datara-public-media' THEN 'uses an invalid media bucket'
      WHEN ds.media_path IS NOT NULL AND ds.media_path LIKE '%datara-private-staging%' THEN 'contains a staging path reference'
      ELSE 'references a missing file in datara-public-media'
    END
  INTO v_offender, v_offender_reason
  FROM public.datara_event_item_sections AS ds
  JOIN public.datara_event_section_items AS i ON i.id = ds.item_id
  JOIN public.datara_event_sections AS s ON s.id = i.section_id
  WHERE i.page_id = p_page_id
    AND s.is_visible = TRUE
    AND i.is_visible = TRUE
    AND i.detail_page_enabled = TRUE
    AND ds.is_visible = TRUE
    AND (
      ds.media_bucket = 'datara-private-staging'
      OR (ds.media_bucket IS NOT NULL AND ds.media_bucket <> 'datara-public-media')
      OR (ds.media_path IS NOT NULL AND ds.media_path LIKE '%datara-private-staging%')
      OR (
        ds.media_bucket = 'datara-public-media'
        AND ds.media_path IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM storage.objects AS o WHERE o.bucket_id = 'datara-public-media' AND o.name = ds.media_path
        )
      )
    )
  LIMIT 1;

  IF v_offender IS NOT NULL THEN
    RAISE EXCEPTION 'Cannot publish page: detail section "%" (slot "media") %.',
      v_offender, v_offender_reason
      USING ERRCODE = 'P0001';
  END IF;

  -- 4. Validate normalized custom media slots (datara_builder_custom_media) on visible sections & detail sections
  SELECT
    COALESCE(NULLIF(pg_catalog.btrim(s.heading), ''), s.section_type) || ' (entry "' || cm.item_key || '")',
    cm.slot,
    CASE
      WHEN cm.media_bucket = 'datara-private-staging' THEN 'references datara-private-staging and must be promoted to public media'
      WHEN cm.media_bucket IS NOT NULL AND cm.media_bucket <> 'datara-public-media' THEN 'uses an invalid media bucket'
      WHEN cm.media_path IS NOT NULL AND cm.media_path LIKE '%datara-private-staging%' THEN 'contains a staging path reference'
      ELSE 'references a missing file in datara-public-media'
    END
  INTO v_offender, v_offender_slot, v_offender_reason
  FROM public.datara_builder_custom_media AS cm
  JOIN public.datara_event_sections AS s ON s.id = cm.section_id
  WHERE cm.page_id = p_page_id
    AND cm.parent_scope = 'event_section'
    AND s.is_visible = TRUE
    AND (
      cm.media_bucket = 'datara-private-staging'
      OR (cm.media_bucket IS NOT NULL AND cm.media_bucket <> 'datara-public-media')
      OR (cm.media_path IS NOT NULL AND cm.media_path LIKE '%datara-private-staging%')
      OR (
        cm.media_bucket = 'datara-public-media'
        AND cm.media_path IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM storage.objects AS o WHERE o.bucket_id = 'datara-public-media' AND o.name = cm.media_path
        )
      )
    )
  LIMIT 1;

  IF v_offender IS NOT NULL THEN
    RAISE EXCEPTION 'Cannot publish page: custom media on section "%" (slot "%") %.',
      v_offender, v_offender_slot, v_offender_reason
      USING ERRCODE = 'P0001';
  END IF;

  SELECT
    i.title || ' -> ' || COALESCE(NULLIF(pg_catalog.btrim(ds.heading), ''), ds.section_type) || ' (entry "' || cm.item_key || '")',
    cm.slot,
    CASE
      WHEN cm.media_bucket = 'datara-private-staging' THEN 'references datara-private-staging and must be promoted to public media'
      WHEN cm.media_bucket IS NOT NULL AND cm.media_bucket <> 'datara-public-media' THEN 'uses an invalid media bucket'
      WHEN cm.media_path IS NOT NULL AND cm.media_path LIKE '%datara-private-staging%' THEN 'contains a staging path reference'
      ELSE 'references a missing file in datara-public-media'
    END
  INTO v_offender, v_offender_slot, v_offender_reason
  FROM public.datara_builder_custom_media AS cm
  JOIN public.datara_event_item_sections AS ds ON ds.id = cm.item_section_id
  JOIN public.datara_event_section_items AS i ON i.id = ds.item_id
  JOIN public.datara_event_sections AS s ON s.id = i.section_id
  WHERE cm.page_id = p_page_id
    AND cm.parent_scope = 'event_item_section'
    AND s.is_visible = TRUE
    AND i.is_visible = TRUE
    AND i.detail_page_enabled = TRUE
    AND ds.is_visible = TRUE
    AND (
      cm.media_bucket = 'datara-private-staging'
      OR (cm.media_bucket IS NOT NULL AND cm.media_bucket <> 'datara-public-media')
      OR (cm.media_path IS NOT NULL AND cm.media_path LIKE '%datara-private-staging%')
      OR (
        cm.media_bucket = 'datara-public-media'
        AND cm.media_path IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM storage.objects AS o WHERE o.bucket_id = 'datara-public-media' AND o.name = cm.media_path
        )
      )
    )
  LIMIT 1;

  IF v_offender IS NOT NULL THEN
    RAISE EXCEPTION 'Cannot publish page: custom media on detail section "%" (slot "%") %.',
      v_offender, v_offender_slot, v_offender_reason
      USING ERRCODE = 'P0001';
  END IF;

  -- 5. Validate no unmigrated staging references or signed URLs remain inside visible section_data / external URLs
  SELECT COALESCE(NULLIF(pg_catalog.btrim(s.heading), ''), s.section_type)
  INTO v_offender
  FROM public.datara_event_sections AS s
  WHERE s.page_id = p_page_id
    AND s.is_visible = TRUE
    AND (
      s.section_data::text LIKE '%datara-private-staging%'
      OR s.section_data::text LIKE '%/storage/v1/object/sign/%'
      OR COALESCE(s.media_external_url, '') LIKE '%datara-private-staging%'
      OR COALESCE(s.media_external_url, '') LIKE '%/storage/v1/object/sign/%'
      OR COALESCE(s.landscape_banner_external_url, '') LIKE '%datara-private-staging%'
      OR COALESCE(s.landscape_banner_external_url, '') LIKE '%/storage/v1/object/sign/%'
      OR COALESCE(s.portrait_banner_external_url, '') LIKE '%datara-private-staging%'
      OR COALESCE(s.portrait_banner_external_url, '') LIKE '%/storage/v1/object/sign/%'
    )
  LIMIT 1;

  IF v_offender IS NOT NULL THEN
    RAISE EXCEPTION 'Cannot publish page: section "%" contains unpromoted staging media or signed URLs in its custom content.', v_offender
      USING ERRCODE = 'P0001';
  END IF;

  SELECT i.title || ' -> ' || COALESCE(NULLIF(pg_catalog.btrim(ds.heading), ''), ds.section_type)
  INTO v_offender
  FROM public.datara_event_item_sections AS ds
  JOIN public.datara_event_section_items AS i ON i.id = ds.item_id
  JOIN public.datara_event_sections AS s ON s.id = i.section_id
  WHERE i.page_id = p_page_id
    AND s.is_visible = TRUE
    AND i.is_visible = TRUE
    AND i.detail_page_enabled = TRUE
    AND ds.is_visible = TRUE
    AND (
      ds.section_data::text LIKE '%datara-private-staging%'
      OR ds.section_data::text LIKE '%/storage/v1/object/sign/%'
      OR COALESCE(ds.media_external_url, '') LIKE '%datara-private-staging%'
      OR COALESCE(ds.media_external_url, '') LIKE '%/storage/v1/object/sign/%'
    )
  LIMIT 1;

  IF v_offender IS NOT NULL THEN
    RAISE EXCEPTION 'Cannot publish page: detail section "%" contains unpromoted staging media or signed URLs in its custom content.', v_offender
      USING ERRCODE = 'P0001';
  END IF;

  -- Reject duplicate visible detail slugs on the same page
  SELECT i.slug
  INTO v_offender
  FROM public.datara_event_section_items AS i
  JOIN public.datara_event_sections AS s ON s.id = i.section_id
  WHERE i.page_id = p_page_id
    AND s.is_visible = TRUE
    AND i.is_visible = TRUE
    AND i.detail_page_enabled = TRUE
  GROUP BY i.slug
  HAVING pg_catalog.count(*) > 1
  LIMIT 1;

  IF v_offender IS NOT NULL THEN
    RAISE EXCEPTION 'Duplicate detail page slug "%" exists on this event page.', v_offender
      USING ERRCODE = '23505';
  END IF;

  -- Build ordered visible sections + items + detail sections snapshot with hydrated public custom media
  SELECT COALESCE(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'id', s.id,
        'section_type', s.section_type,
        'eyebrow', s.eyebrow,
        'heading', s.heading,
        'subheading', s.subheading,
        'content', s.content,
        'media_bucket', s.media_bucket,
        'media_path', s.media_path,
        'media_external_url', s.media_external_url,
        'media_alt', s.media_alt,
        'landscape_banner_bucket', s.landscape_banner_bucket,
        'landscape_banner_path', s.landscape_banner_path,
        'landscape_banner_external_url', s.landscape_banner_external_url,
        'landscape_banner_alt', s.landscape_banner_alt,
        'portrait_banner_bucket', s.portrait_banner_bucket,
        'portrait_banner_path', s.portrait_banner_path,
        'portrait_banner_external_url', s.portrait_banner_external_url,
        'portrait_banner_alt', s.portrait_banner_alt,
        'layout_config', s.layout_config,
        'source_config', s.source_config,
        'section_data', public.datara_hydrate_snapshot_custom_media(s.section_type, s.id, NULL, s.section_data),
        'display_order', s.display_order,
        'items', COALESCE((
          SELECT pg_catalog.jsonb_agg(
            pg_catalog.jsonb_build_object(
              'id', i.id,
              'section_id', i.section_id,
              'card_type', i.card_type,
              'title', i.title,
              'slug', i.slug,
              'subtitle', i.subtitle,
              'short_description', i.short_description,
              'full_description', i.full_description,
              'badge', i.badge,
              'icon', i.icon,
              'item_date', i.item_date,
              'start_time', i.start_time,
              'end_time', i.end_time,
              'timezone', i.timezone,
              'venue', i.venue,
              'metadata', i.metadata,
              'image_bucket', i.image_bucket,
              'image_path', i.image_path,
              'image_external_url', i.image_external_url,
              'image_alt', i.image_alt,
              'landscape_banner_bucket', i.landscape_banner_bucket,
              'landscape_banner_path', i.landscape_banner_path,
              'landscape_banner_external_url', i.landscape_banner_external_url,
              'landscape_banner_alt', i.landscape_banner_alt,
              'portrait_banner_bucket', i.portrait_banner_bucket,
              'portrait_banner_path', i.portrait_banner_path,
              'portrait_banner_external_url', i.portrait_banner_external_url,
              'portrait_banner_alt', i.portrait_banner_alt,
              'action_type', i.action_type,
              'action_label', i.action_label,
              'action_url', i.action_url,
              'action_target_section_id', i.action_target_section_id,
              'detail_page_enabled', i.detail_page_enabled,
              'detail_settings', i.detail_settings,
              'display_order', i.display_order,
              'source_type', i.source_type,
              'source_id', i.source_id,
              'detail_sections', CASE
                WHEN i.detail_page_enabled THEN COALESCE((
                  SELECT pg_catalog.jsonb_agg(
                    pg_catalog.jsonb_build_object(
                      'id', ds.id,
                      'item_id', ds.item_id,
                      'section_type', ds.section_type,
                      'eyebrow', ds.eyebrow,
                      'heading', ds.heading,
                      'subheading', ds.subheading,
                      'content', ds.content,
                      'media_bucket', ds.media_bucket,
                      'media_path', ds.media_path,
                      'media_external_url', ds.media_external_url,
                      'media_alt', ds.media_alt,
                      'layout_config', ds.layout_config,
                      'source_config', ds.source_config,
                      'section_data', public.datara_hydrate_snapshot_custom_media(ds.section_type, NULL, ds.id, ds.section_data),
                      'display_order', ds.display_order
                    )
                    ORDER BY ds.display_order ASC, ds.created_at ASC
                  )
                  FROM public.datara_event_item_sections AS ds
                  WHERE ds.item_id = i.id
                    AND ds.is_visible = TRUE
                ), '[]'::jsonb)
                ELSE '[]'::jsonb
              END
            )
            ORDER BY i.display_order ASC, i.created_at ASC
          )
          FROM public.datara_event_section_items AS i
          WHERE i.section_id = s.id
            AND i.is_visible = TRUE
        ), '[]'::jsonb)
      )
      ORDER BY s.display_order ASC, s.created_at ASC
    ),
    '[]'::jsonb
  )
  INTO v_sections
  FROM public.datara_event_sections AS s
  WHERE s.page_id = p_page_id
    AND s.is_visible = TRUE;

  v_snapshot := pg_catalog.jsonb_build_object(
    'schema_version', 1,
    'page', pg_catalog.jsonb_build_object(
      'id', v_page.id,
      'event_id', v_page.event_id,
      'page_mode', 'builder',
      'template_key', v_page.template_key,
      'settings', v_page.settings
    ),
    'event', pg_catalog.jsonb_build_object(
      'id', v_event.id,
      'slug', v_event.slug,
      'title', v_event.title
    ),
    'sections', v_sections
  );

  SELECT COALESCE(MAX(r.revision_number), 0) + 1
  INTO v_next_rev
  FROM public.datara_event_page_revisions AS r
  WHERE r.page_id = p_page_id;

  PERFORM pg_catalog.set_config('datara.publishing_page', 'on', TRUE);

  UPDATE public.datara_event_page_revisions
  SET status = 'archived'
  WHERE page_id = p_page_id
    AND status = 'published';

  INSERT INTO public.datara_event_page_revisions (
    page_id, revision_number, status, snapshot, summary, published_at, published_by
  ) VALUES (
    p_page_id, v_next_rev, 'published', v_snapshot, p_summary, NOW(), auth.uid()
  )
  RETURNING id INTO v_rev_id;

  UPDATE public.datara_event_pages
  SET
    page_mode = 'builder',
    status = 'published',
    has_unpublished_changes = FALSE,
    published_revision_id = v_rev_id,
    published_at = NOW(),
    published_by = auth.uid(),
    updated_by = auth.uid(),
    updated_at = NOW()
  WHERE id = p_page_id;

  PERFORM pg_catalog.set_config('datara.publishing_page', '', TRUE);

  RETURN pg_catalog.jsonb_build_object(
    'page_id', p_page_id,
    'event_id', v_page.event_id,
    'revision_id', v_rev_id,
    'revision_number', v_next_rev,
    'status', 'published',
    'has_unpublished_changes', FALSE,
    'published_at', NOW()
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. Least-Privilege Grants & Row Level Security
-- ----------------------------------------------------------------------------

REVOKE ALL ON public.datara_builder_custom_media FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.datara_builder_custom_media TO authenticated;
GRANT SELECT (
  id, page_id, parent_scope, section_id, item_section_id,
  section_type, item_key, slot, status,
  media_bucket, media_path, mime_type, file_size_bytes
),
UPDATE (
  media_bucket, media_path, mime_type, file_size_bytes, updated_by
) ON public.datara_builder_custom_media TO service_role;

-- Read-only reference scanning grants for manage-datara-media service_role checks
GRANT SELECT (id, status) ON public.datara_event_pages TO service_role;
GRANT SELECT (id, page_id, section_type, section_data, is_visible, status)
  ON public.datara_event_sections TO service_role;
GRANT SELECT (id, item_id, section_type, section_data, is_visible, status)
  ON public.datara_event_item_sections TO service_role;
GRANT SELECT (id, page_id, section_id, metadata, detail_settings, is_visible, status)
  ON public.datara_event_section_items TO service_role;

ALTER TABLE public.datara_builder_custom_media ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage all datara builder custom media" ON public.datara_builder_custom_media;
CREATE POLICY "Admins manage all datara builder custom media" ON public.datara_builder_custom_media
  FOR ALL TO authenticated
  USING (public.has_datara_role(ARRAY['super_admin', 'admin']))
  WITH CHECK (public.has_datara_role(ARRAY['super_admin', 'admin']));

DROP POLICY IF EXISTS "Editors read datara builder custom media" ON public.datara_builder_custom_media;
CREATE POLICY "Editors read datara builder custom media" ON public.datara_builder_custom_media
  FOR SELECT TO authenticated
  USING (public.has_datara_role(ARRAY['editor']));

DROP POLICY IF EXISTS "Editors insert draft builder custom media" ON public.datara_builder_custom_media;
CREATE POLICY "Editors insert draft builder custom media" ON public.datara_builder_custom_media
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_datara_role(ARRAY['editor'])
    AND status IN ('draft', 'unpublished')
  );

DROP POLICY IF EXISTS "Editors update draft builder custom media" ON public.datara_builder_custom_media;
CREATE POLICY "Editors update draft builder custom media" ON public.datara_builder_custom_media
  FOR UPDATE TO authenticated
  USING (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'))
  WITH CHECK (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

DROP POLICY IF EXISTS "Editors delete draft builder custom media" ON public.datara_builder_custom_media;
CREATE POLICY "Editors delete draft builder custom media" ON public.datara_builder_custom_media
  FOR DELETE TO authenticated
  USING (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));
