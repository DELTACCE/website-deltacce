-- ============================================================================
-- DATARA Reusable Event Builder — Schema, RLS, Snapshots & Public View
-- ============================================================================
-- Additive, non-destructive migration preserving all existing DELTA/DATARA
-- tables, custom event pages, and technical pre-event records.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Core Event Builder Tables
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.datara_event_pages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL UNIQUE REFERENCES public.datara_events(id) ON DELETE CASCADE,
  page_mode VARCHAR(30) NOT NULL DEFAULT 'builder'
    CHECK (page_mode IN ('legacy_custom', 'builder')),
  template_key VARCHAR(60)
    CHECK (template_key IS NULL OR template_key ~ '^[a-z][a-z0-9_]{1,58}$'),
  status VARCHAR(20) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published', 'unpublished')),
  has_unpublished_changes BOOLEAN NOT NULL DEFAULT TRUE,
  draft_version INT NOT NULL DEFAULT 1
    CHECK (draft_version >= 1),
  published_revision_id UUID,
  published_at TIMESTAMPTZ,
  published_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  settings JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (pg_catalog.jsonb_typeof(settings) = 'object'),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.datara_event_page_revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  page_id UUID NOT NULL REFERENCES public.datara_event_pages(id) ON DELETE CASCADE,
  revision_number INT NOT NULL
    CHECK (revision_number >= 1),
  status VARCHAR(20) NOT NULL DEFAULT 'published'
    CHECK (status IN ('published', 'archived')),
  snapshot JSONB NOT NULL
    CHECK (
      pg_catalog.jsonb_typeof(snapshot) = 'object'
      AND snapshot::text NOT LIKE '%datara-private-staging%'
    ),
  summary TEXT,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  published_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (page_id, revision_number)
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'fk_datara_event_pages_published_revision'
      AND conrelid = 'public.datara_event_pages'::regclass
  ) THEN
    ALTER TABLE public.datara_event_pages
      ADD CONSTRAINT fk_datara_event_pages_published_revision
      FOREIGN KEY (published_revision_id)
      REFERENCES public.datara_event_page_revisions(id)
      ON DELETE SET NULL;
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS public.datara_event_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  page_id UUID NOT NULL REFERENCES public.datara_event_pages(id) ON DELETE CASCADE,
  section_type VARCHAR(60) NOT NULL
    CHECK (section_type ~ '^[a-z][a-z0-9_]{1,58}$'),
  eyebrow VARCHAR(160),
  heading VARCHAR(255),
  subheading VARCHAR(500),
  content TEXT,
  media_bucket VARCHAR(60)
    CHECK (media_bucket IS NULL OR media_bucket IN ('datara-public-media', 'datara-private-staging')),
  media_path TEXT,
  media_external_url TEXT
    CHECK (media_external_url IS NULL OR media_external_url ~* '^https?://[^\s/$.?#].[^\s]*$'),
  media_alt VARCHAR(255),
  landscape_banner_bucket VARCHAR(60)
    CHECK (landscape_banner_bucket IS NULL OR landscape_banner_bucket IN ('datara-public-media', 'datara-private-staging')),
  landscape_banner_path TEXT,
  landscape_banner_external_url TEXT
    CHECK (landscape_banner_external_url IS NULL OR landscape_banner_external_url ~* '^https?://[^\s/$.?#].[^\s]*$'),
  landscape_banner_alt VARCHAR(255),
  portrait_banner_bucket VARCHAR(60)
    CHECK (portrait_banner_bucket IS NULL OR portrait_banner_bucket IN ('datara-public-media', 'datara-private-staging')),
  portrait_banner_path TEXT,
  portrait_banner_external_url TEXT
    CHECK (portrait_banner_external_url IS NULL OR portrait_banner_external_url ~* '^https?://[^\s/$.?#].[^\s]*$'),
  portrait_banner_alt VARCHAR(255),
  layout_config JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (pg_catalog.jsonb_typeof(layout_config) = 'object'),
  source_config JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (pg_catalog.jsonb_typeof(source_config) = 'object'),
  section_data JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (pg_catalog.jsonb_typeof(section_data) = 'object'),
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INT NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published', 'unpublished', 'archived')),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_datara_event_sections_media_pair
    CHECK ((media_bucket IS NULL) = (media_path IS NULL)),
  CONSTRAINT chk_datara_event_sections_landscape_pair
    CHECK ((landscape_banner_bucket IS NULL) = (landscape_banner_path IS NULL)),
  CONSTRAINT chk_datara_event_sections_portrait_pair
    CHECK ((portrait_banner_bucket IS NULL) = (portrait_banner_path IS NULL)),
  CONSTRAINT chk_datara_event_sections_no_staging_when_published
    CHECK (
      status <> 'published'
      OR (
        media_bucket IS DISTINCT FROM 'datara-private-staging'
        AND landscape_banner_bucket IS DISTINCT FROM 'datara-private-staging'
        AND portrait_banner_bucket IS DISTINCT FROM 'datara-private-staging'
      )
    )
);

CREATE TABLE IF NOT EXISTS public.datara_event_section_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  page_id UUID NOT NULL REFERENCES public.datara_event_pages(id) ON DELETE CASCADE,
  section_id UUID NOT NULL REFERENCES public.datara_event_sections(id) ON DELETE CASCADE,
  card_type VARCHAR(40) NOT NULL DEFAULT 'standard'
    CHECK (card_type ~ '^[a-z][a-z0-9_]{1,38}$'),
  title VARCHAR(200) NOT NULL
    CHECK (pg_catalog.char_length(pg_catalog.btrim(title)) >= 1),
  slug VARCHAR(120)
    CHECK (slug IS NULL OR slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  subtitle VARCHAR(255),
  short_description TEXT,
  full_description TEXT,
  badge VARCHAR(100),
  icon VARCHAR(60),
  item_date DATE,
  start_time TIME,
  end_time TIME,
  timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
  venue VARCHAR(255),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (pg_catalog.jsonb_typeof(metadata) = 'object'),
  image_bucket VARCHAR(60)
    CHECK (image_bucket IS NULL OR image_bucket IN ('datara-public-media', 'datara-private-staging')),
  image_path TEXT,
  image_external_url TEXT
    CHECK (image_external_url IS NULL OR image_external_url ~* '^https?://[^\s/$.?#].[^\s]*$'),
  image_alt VARCHAR(255),
  landscape_banner_bucket VARCHAR(60)
    CHECK (landscape_banner_bucket IS NULL OR landscape_banner_bucket IN ('datara-public-media', 'datara-private-staging')),
  landscape_banner_path TEXT,
  landscape_banner_external_url TEXT
    CHECK (landscape_banner_external_url IS NULL OR landscape_banner_external_url ~* '^https?://[^\s/$.?#].[^\s]*$'),
  landscape_banner_alt VARCHAR(255),
  portrait_banner_bucket VARCHAR(60)
    CHECK (portrait_banner_bucket IS NULL OR portrait_banner_bucket IN ('datara-public-media', 'datara-private-staging')),
  portrait_banner_path TEXT,
  portrait_banner_external_url TEXT
    CHECK (portrait_banner_external_url IS NULL OR portrait_banner_external_url ~* '^https?://[^\s/$.?#].[^\s]*$'),
  portrait_banner_alt VARCHAR(255),
  action_type VARCHAR(30) NOT NULL DEFAULT 'none'
    CHECK (action_type IN ('none', 'external_url', 'section_link', 'detail_page', 'registration_url')),
  action_label VARCHAR(100),
  action_url TEXT
    CHECK (action_url IS NULL OR action_url ~* '^https?://[^\s/$.?#].[^\s]*$'),
  action_target_section_id UUID REFERENCES public.datara_event_sections(id) ON DELETE SET NULL,
  detail_page_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  detail_settings JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (pg_catalog.jsonb_typeof(detail_settings) = 'object'),
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INT NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published', 'unpublished', 'archived')),
  source_type VARCHAR(40),
  source_id UUID,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_datara_event_items_time_order
    CHECK (end_time IS NULL OR start_time IS NULL OR end_time >= start_time),
  CONSTRAINT chk_datara_event_items_detail_slug_required
    CHECK (NOT detail_page_enabled OR (slug IS NOT NULL AND pg_catalog.char_length(pg_catalog.btrim(slug)) >= 1)),
  CONSTRAINT chk_datara_event_items_image_pair
    CHECK ((image_bucket IS NULL) = (image_path IS NULL)),
  CONSTRAINT chk_datara_event_items_landscape_pair
    CHECK ((landscape_banner_bucket IS NULL) = (landscape_banner_path IS NULL)),
  CONSTRAINT chk_datara_event_items_portrait_pair
    CHECK ((portrait_banner_bucket IS NULL) = (portrait_banner_path IS NULL)),
  CONSTRAINT chk_datara_event_items_no_staging_when_published
    CHECK (
      status <> 'published'
      OR (
        image_bucket IS DISTINCT FROM 'datara-private-staging'
        AND landscape_banner_bucket IS DISTINCT FROM 'datara-private-staging'
        AND portrait_banner_bucket IS DISTINCT FROM 'datara-private-staging'
      )
    )
);

CREATE TABLE IF NOT EXISTS public.datara_event_item_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID NOT NULL REFERENCES public.datara_event_section_items(id) ON DELETE CASCADE,
  section_type VARCHAR(60) NOT NULL
    CHECK (section_type ~ '^[a-z][a-z0-9_]{1,58}$'),
  eyebrow VARCHAR(160),
  heading VARCHAR(255),
  subheading VARCHAR(500),
  content TEXT,
  media_bucket VARCHAR(60)
    CHECK (media_bucket IS NULL OR media_bucket IN ('datara-public-media', 'datara-private-staging')),
  media_path TEXT,
  media_external_url TEXT
    CHECK (media_external_url IS NULL OR media_external_url ~* '^https?://[^\s/$.?#].[^\s]*$'),
  media_alt VARCHAR(255),
  layout_config JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (pg_catalog.jsonb_typeof(layout_config) = 'object'),
  source_config JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (pg_catalog.jsonb_typeof(source_config) = 'object'),
  section_data JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (pg_catalog.jsonb_typeof(section_data) = 'object'),
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INT NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published', 'unpublished', 'archived')),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_datara_event_item_sections_media_pair
    CHECK ((media_bucket IS NULL) = (media_path IS NULL)),
  CONSTRAINT chk_datara_event_item_sections_no_staging_when_published
    CHECK (
      status <> 'published'
      OR media_bucket IS DISTINCT FROM 'datara-private-staging'
    )
);

-- ----------------------------------------------------------------------------
-- 2. Indexes & Structural Uniqueness Guarantees
-- ----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_datara_event_pages_event_status
  ON public.datara_event_pages(event_id, status, page_mode);

CREATE INDEX IF NOT EXISTS idx_datara_event_page_revisions_page_rev
  ON public.datara_event_page_revisions(page_id, revision_number DESC);

CREATE INDEX IF NOT EXISTS idx_datara_event_sections_page_order
  ON public.datara_event_sections(page_id, display_order ASC, created_at ASC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_datara_event_sections_single_hero
  ON public.datara_event_sections(page_id)
  WHERE section_type = 'hero';

CREATE INDEX IF NOT EXISTS idx_datara_event_section_items_section_order
  ON public.datara_event_section_items(section_id, display_order ASC, created_at ASC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_datara_event_section_items_page_slug_unique
  ON public.datara_event_section_items(page_id, slug)
  WHERE slug IS NOT NULL AND detail_page_enabled = TRUE;

CREATE INDEX IF NOT EXISTS idx_datara_event_item_sections_item_order
  ON public.datara_event_item_sections(item_id, display_order ASC, created_at ASC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_datara_event_item_sections_single_hero
  ON public.datara_event_item_sections(item_id)
  WHERE section_type = 'hero';

-- ----------------------------------------------------------------------------
-- 3. Trigger Helpers: Consistency, Draft Dirty Tracking & Auditing
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.datara_sync_event_section_item_page_id()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_parent_page_id UUID;
BEGIN
  SELECT s.page_id
  INTO v_parent_page_id
  FROM public.datara_event_sections AS s
  WHERE s.id = NEW.section_id;

  IF v_parent_page_id IS NULL THEN
    RAISE EXCEPTION 'Target event builder section % does not exist.', NEW.section_id
      USING ERRCODE = '23503';
  END IF;

  NEW.page_id := v_parent_page_id;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.datara_sync_event_section_item_page_id()
  FROM PUBLIC, anon, authenticated, service_role;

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

REVOKE ALL ON FUNCTION public.datara_mark_event_page_dirty_from_child()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.datara_guard_event_page_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF COALESCE(current_setting('datara.publishing_page', TRUE), '') <> 'on' THEN
    IF NEW.published_revision_id IS DISTINCT FROM OLD.published_revision_id
       OR NEW.published_at IS DISTINCT FROM OLD.published_at
       OR NEW.published_by IS DISTINCT FROM OLD.published_by THEN
      RAISE EXCEPTION 'Published revision metadata may only be modified via datara_publish_event_page().'
        USING ERRCODE = '42501';
    END IF;

    IF NEW.status = 'published' AND OLD.status IS DISTINCT FROM 'published' THEN
      RAISE EXCEPTION 'Publish builder pages using datara_publish_event_page() so a validated public snapshot is created.'
        USING ERRCODE = '42501';
    END IF;

    IF NEW.page_mode IS DISTINCT FROM OLD.page_mode
       OR NEW.template_key IS DISTINCT FROM OLD.template_key
       OR NEW.settings IS DISTINCT FROM OLD.settings THEN
      NEW.has_unpublished_changes := TRUE;
      NEW.draft_version := OLD.draft_version + 1;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.datara_guard_event_page_update()
  FROM PUBLIC, anon, authenticated, service_role;

-- Attach triggers to datara_event_pages
DROP TRIGGER IF EXISTS trg_datara_event_pages_updated_at ON public.datara_event_pages;
CREATE TRIGGER trg_datara_event_pages_updated_at
  BEFORE INSERT OR UPDATE ON public.datara_event_pages
  FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();

DROP TRIGGER IF EXISTS trg_datara_event_pages_actor ON public.datara_event_pages;
CREATE TRIGGER trg_datara_event_pages_actor
  BEFORE INSERT OR UPDATE ON public.datara_event_pages
  FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();

DROP TRIGGER IF EXISTS trg_datara_event_pages_guard ON public.datara_event_pages;
CREATE TRIGGER trg_datara_event_pages_guard
  BEFORE UPDATE ON public.datara_event_pages
  FOR EACH ROW EXECUTE FUNCTION public.datara_guard_event_page_update();

DROP TRIGGER IF EXISTS trg_datara_event_pages_audit ON public.datara_event_pages;
CREATE TRIGGER trg_datara_event_pages_audit
  AFTER INSERT OR UPDATE OR DELETE ON public.datara_event_pages
  FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();

-- Attach triggers to datara_event_page_revisions
DROP TRIGGER IF EXISTS trg_datara_event_page_revisions_audit ON public.datara_event_page_revisions;
CREATE TRIGGER trg_datara_event_page_revisions_audit
  AFTER INSERT OR UPDATE OR DELETE ON public.datara_event_page_revisions
  FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();

-- Attach triggers to datara_event_sections
DROP TRIGGER IF EXISTS trg_datara_event_sections_updated_at ON public.datara_event_sections;
CREATE TRIGGER trg_datara_event_sections_updated_at
  BEFORE INSERT OR UPDATE ON public.datara_event_sections
  FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();

DROP TRIGGER IF EXISTS trg_datara_event_sections_actor ON public.datara_event_sections;
CREATE TRIGGER trg_datara_event_sections_actor
  BEFORE INSERT OR UPDATE ON public.datara_event_sections
  FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();

DROP TRIGGER IF EXISTS trg_datara_event_sections_dirty ON public.datara_event_sections;
CREATE TRIGGER trg_datara_event_sections_dirty
  AFTER INSERT OR UPDATE OR DELETE ON public.datara_event_sections
  FOR EACH ROW EXECUTE FUNCTION public.datara_mark_event_page_dirty_from_child();

DROP TRIGGER IF EXISTS trg_datara_event_sections_audit ON public.datara_event_sections;
CREATE TRIGGER trg_datara_event_sections_audit
  AFTER INSERT OR UPDATE OR DELETE ON public.datara_event_sections
  FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();

-- Attach triggers to datara_event_section_items
DROP TRIGGER IF EXISTS trg_datara_event_section_items_sync_page ON public.datara_event_section_items;
CREATE TRIGGER trg_datara_event_section_items_sync_page
  BEFORE INSERT OR UPDATE OF section_id, page_id ON public.datara_event_section_items
  FOR EACH ROW EXECUTE FUNCTION public.datara_sync_event_section_item_page_id();

DROP TRIGGER IF EXISTS trg_datara_event_section_items_updated_at ON public.datara_event_section_items;
CREATE TRIGGER trg_datara_event_section_items_updated_at
  BEFORE INSERT OR UPDATE ON public.datara_event_section_items
  FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();

DROP TRIGGER IF EXISTS trg_datara_event_section_items_actor ON public.datara_event_section_items;
CREATE TRIGGER trg_datara_event_section_items_actor
  BEFORE INSERT OR UPDATE ON public.datara_event_section_items
  FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();

DROP TRIGGER IF EXISTS trg_datara_event_section_items_dirty ON public.datara_event_section_items;
CREATE TRIGGER trg_datara_event_section_items_dirty
  AFTER INSERT OR UPDATE OR DELETE ON public.datara_event_section_items
  FOR EACH ROW EXECUTE FUNCTION public.datara_mark_event_page_dirty_from_child();

DROP TRIGGER IF EXISTS trg_datara_event_section_items_audit ON public.datara_event_section_items;
CREATE TRIGGER trg_datara_event_section_items_audit
  AFTER INSERT OR UPDATE OR DELETE ON public.datara_event_section_items
  FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();

-- Attach triggers to datara_event_item_sections
DROP TRIGGER IF EXISTS trg_datara_event_item_sections_updated_at ON public.datara_event_item_sections;
CREATE TRIGGER trg_datara_event_item_sections_updated_at
  BEFORE INSERT OR UPDATE ON public.datara_event_item_sections
  FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();

DROP TRIGGER IF EXISTS trg_datara_event_item_sections_actor ON public.datara_event_item_sections;
CREATE TRIGGER trg_datara_event_item_sections_actor
  BEFORE INSERT OR UPDATE ON public.datara_event_item_sections
  FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();

DROP TRIGGER IF EXISTS trg_datara_event_item_sections_dirty ON public.datara_event_item_sections;
CREATE TRIGGER trg_datara_event_item_sections_dirty
  AFTER INSERT OR UPDATE OR DELETE ON public.datara_event_item_sections
  FOR EACH ROW EXECUTE FUNCTION public.datara_mark_event_page_dirty_from_child();

DROP TRIGGER IF EXISTS trg_datara_event_item_sections_audit ON public.datara_event_item_sections;
CREATE TRIGGER trg_datara_event_item_sections_audit
  AFTER INSERT OR UPDATE OR DELETE ON public.datara_event_item_sections
  FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();

-- ----------------------------------------------------------------------------
-- 4. Atomic Publish & Unpublish RPCs (Admin / Super Admin Only)
-- ----------------------------------------------------------------------------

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

  -- Reject any visible section referencing private staging media
  SELECT COALESCE(NULLIF(pg_catalog.btrim(s.heading), ''), s.section_type)
  INTO v_offender
  FROM public.datara_event_sections AS s
  WHERE s.page_id = p_page_id
    AND s.is_visible = TRUE
    AND (
      s.media_bucket = 'datara-private-staging'
      OR s.landscape_banner_bucket = 'datara-private-staging'
      OR s.portrait_banner_bucket = 'datara-private-staging'
    )
  LIMIT 1;

  IF v_offender IS NOT NULL THEN
    RAISE EXCEPTION 'Cannot publish page: promote or remove private staging media on section "%" first.', v_offender
      USING ERRCODE = 'P0001';
  END IF;

  -- Reject any visible card inside a visible section referencing private staging media
  SELECT i.title
  INTO v_offender
  FROM public.datara_event_section_items AS i
  JOIN public.datara_event_sections AS s ON s.id = i.section_id
  WHERE i.page_id = p_page_id
    AND s.is_visible = TRUE
    AND i.is_visible = TRUE
    AND (
      i.image_bucket = 'datara-private-staging'
      OR i.landscape_banner_bucket = 'datara-private-staging'
      OR i.portrait_banner_bucket = 'datara-private-staging'
    )
  LIMIT 1;

  IF v_offender IS NOT NULL THEN
    RAISE EXCEPTION 'Cannot publish page: promote or remove private staging media on card "%" first.', v_offender
      USING ERRCODE = 'P0001';
  END IF;

  -- Reject any visible detail-page section referencing private staging media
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
    AND ds.media_bucket = 'datara-private-staging'
  LIMIT 1;

  IF v_offender IS NOT NULL THEN
    RAISE EXCEPTION 'Cannot publish page: promote or remove private staging media on detail section "%" first.', v_offender
      USING ERRCODE = 'P0001';
  END IF;

  -- Reject duplicate visible detail slugs on the same page (defense-in-depth beyond partial unique index)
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

  -- Build ordered visible sections + items + detail sections snapshot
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
        'section_data', s.section_data,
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
                      'section_data', ds.section_data,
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

REVOKE ALL ON FUNCTION public.datara_publish_event_page(UUID, TEXT) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.datara_publish_event_page(UUID, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.datara_unpublish_event_page(
  p_page_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_page public.datara_event_pages%ROWTYPE;
BEGIN
  IF p_page_id IS NULL THEN
    RAISE EXCEPTION 'p_page_id is required.' USING ERRCODE = '22023';
  END IF;

  IF NOT public.has_datara_role(ARRAY['super_admin', 'admin']) THEN
    RAISE EXCEPTION 'Only active DATARA admins or super admins may unpublish event builder pages.'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_page
  FROM public.datara_event_pages
  WHERE id = p_page_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event builder page % was not found.', p_page_id USING ERRCODE = 'P0002';
  END IF;

  PERFORM pg_catalog.set_config('datara.publishing_page', 'on', TRUE);

  UPDATE public.datara_event_pages
  SET
    status = 'unpublished',
    updated_by = auth.uid(),
    updated_at = NOW()
  WHERE id = p_page_id;

  PERFORM pg_catalog.set_config('datara.publishing_page', '', TRUE);

  RETURN pg_catalog.jsonb_build_object(
    'page_id', p_page_id,
    'event_id', v_page.event_id,
    'status', 'unpublished'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.datara_unpublish_event_page(UUID) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.datara_unpublish_event_page(UUID) TO authenticated;

-- ----------------------------------------------------------------------------
-- 5. Least-Privilege Grants & Row Level Security
-- ----------------------------------------------------------------------------

-- datara_event_pages
REVOKE ALL ON public.datara_event_pages FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.datara_event_pages TO authenticated;
GRANT SELECT (id, event_id, status, published_revision_id) ON public.datara_event_pages TO service_role;

ALTER TABLE public.datara_event_pages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage all datara event pages" ON public.datara_event_pages;
CREATE POLICY "Admins manage all datara event pages" ON public.datara_event_pages
  FOR ALL TO authenticated
  USING (public.has_datara_role(ARRAY['super_admin', 'admin']))
  WITH CHECK (public.has_datara_role(ARRAY['super_admin', 'admin']));

DROP POLICY IF EXISTS "Editors read datara event pages" ON public.datara_event_pages;
CREATE POLICY "Editors read datara event pages" ON public.datara_event_pages
  FOR SELECT TO authenticated
  USING (public.has_datara_role(ARRAY['editor']));

DROP POLICY IF EXISTS "Editors insert draft event pages" ON public.datara_event_pages;
CREATE POLICY "Editors insert draft event pages" ON public.datara_event_pages
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_datara_role(ARRAY['editor'])
    AND status IN ('draft', 'unpublished')
    AND published_revision_id IS NULL
  );

DROP POLICY IF EXISTS "Editors update draft event pages" ON public.datara_event_pages;
CREATE POLICY "Editors update draft event pages" ON public.datara_event_pages
  FOR UPDATE TO authenticated
  USING (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'))
  WITH CHECK (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

-- datara_event_page_revisions
REVOKE ALL ON public.datara_event_page_revisions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.datara_event_page_revisions TO authenticated;
GRANT SELECT (id, page_id, status, snapshot) ON public.datara_event_page_revisions TO service_role;

ALTER TABLE public.datara_event_page_revisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authorized admins read event page revisions" ON public.datara_event_page_revisions;
CREATE POLICY "Authorized admins read event page revisions" ON public.datara_event_page_revisions
  FOR SELECT TO authenticated
  USING (public.has_datara_role(ARRAY['super_admin', 'admin', 'editor']));

-- datara_event_sections
REVOKE ALL ON public.datara_event_sections FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.datara_event_sections TO authenticated;
GRANT SELECT (
  id, status,
  media_bucket, media_path,
  landscape_banner_bucket, landscape_banner_path,
  portrait_banner_bucket, portrait_banner_path
),
UPDATE (
  media_bucket, media_path, media_external_url,
  landscape_banner_bucket, landscape_banner_path, landscape_banner_external_url,
  portrait_banner_bucket, portrait_banner_path, portrait_banner_external_url,
  updated_by
) ON public.datara_event_sections TO service_role;

ALTER TABLE public.datara_event_sections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage all datara event sections" ON public.datara_event_sections;
CREATE POLICY "Admins manage all datara event sections" ON public.datara_event_sections
  FOR ALL TO authenticated
  USING (public.has_datara_role(ARRAY['super_admin', 'admin']))
  WITH CHECK (public.has_datara_role(ARRAY['super_admin', 'admin']));

DROP POLICY IF EXISTS "Editors read datara event sections" ON public.datara_event_sections;
CREATE POLICY "Editors read datara event sections" ON public.datara_event_sections
  FOR SELECT TO authenticated
  USING (public.has_datara_role(ARRAY['editor']));

DROP POLICY IF EXISTS "Editors insert draft event sections" ON public.datara_event_sections;
CREATE POLICY "Editors insert draft event sections" ON public.datara_event_sections
  FOR INSERT TO authenticated
  WITH CHECK (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

DROP POLICY IF EXISTS "Editors update draft event sections" ON public.datara_event_sections;
CREATE POLICY "Editors update draft event sections" ON public.datara_event_sections
  FOR UPDATE TO authenticated
  USING (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'))
  WITH CHECK (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

DROP POLICY IF EXISTS "Editors delete draft event sections" ON public.datara_event_sections;
CREATE POLICY "Editors delete draft event sections" ON public.datara_event_sections
  FOR DELETE TO authenticated
  USING (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

-- datara_event_section_items
REVOKE ALL ON public.datara_event_section_items FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.datara_event_section_items TO authenticated;
GRANT SELECT (
  id, status,
  image_bucket, image_path,
  landscape_banner_bucket, landscape_banner_path,
  portrait_banner_bucket, portrait_banner_path
),
UPDATE (
  image_bucket, image_path, image_external_url,
  landscape_banner_bucket, landscape_banner_path, landscape_banner_external_url,
  portrait_banner_bucket, portrait_banner_path, portrait_banner_external_url,
  updated_by
) ON public.datara_event_section_items TO service_role;

ALTER TABLE public.datara_event_section_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage all datara event section items" ON public.datara_event_section_items;
CREATE POLICY "Admins manage all datara event section items" ON public.datara_event_section_items
  FOR ALL TO authenticated
  USING (public.has_datara_role(ARRAY['super_admin', 'admin']))
  WITH CHECK (public.has_datara_role(ARRAY['super_admin', 'admin']));

DROP POLICY IF EXISTS "Editors read datara event section items" ON public.datara_event_section_items;
CREATE POLICY "Editors read datara event section items" ON public.datara_event_section_items
  FOR SELECT TO authenticated
  USING (public.has_datara_role(ARRAY['editor']));

DROP POLICY IF EXISTS "Editors insert draft event section items" ON public.datara_event_section_items;
CREATE POLICY "Editors insert draft event section items" ON public.datara_event_section_items
  FOR INSERT TO authenticated
  WITH CHECK (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

DROP POLICY IF EXISTS "Editors update draft event section items" ON public.datara_event_section_items;
CREATE POLICY "Editors update draft event section items" ON public.datara_event_section_items
  FOR UPDATE TO authenticated
  USING (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'))
  WITH CHECK (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

DROP POLICY IF EXISTS "Editors delete draft event section items" ON public.datara_event_section_items;
CREATE POLICY "Editors delete draft event section items" ON public.datara_event_section_items
  FOR DELETE TO authenticated
  USING (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

-- datara_event_item_sections
REVOKE ALL ON public.datara_event_item_sections FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.datara_event_item_sections TO authenticated;
GRANT SELECT (id, status, media_bucket, media_path),
UPDATE (media_bucket, media_path, media_external_url, updated_by)
  ON public.datara_event_item_sections TO service_role;

ALTER TABLE public.datara_event_item_sections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage all datara event item sections" ON public.datara_event_item_sections;
CREATE POLICY "Admins manage all datara event item sections" ON public.datara_event_item_sections
  FOR ALL TO authenticated
  USING (public.has_datara_role(ARRAY['super_admin', 'admin']))
  WITH CHECK (public.has_datara_role(ARRAY['super_admin', 'admin']));

DROP POLICY IF EXISTS "Editors read datara event item sections" ON public.datara_event_item_sections;
CREATE POLICY "Editors read datara event item sections" ON public.datara_event_item_sections
  FOR SELECT TO authenticated
  USING (public.has_datara_role(ARRAY['editor']));

DROP POLICY IF EXISTS "Editors insert draft event item sections" ON public.datara_event_item_sections;
CREATE POLICY "Editors insert draft event item sections" ON public.datara_event_item_sections
  FOR INSERT TO authenticated
  WITH CHECK (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

DROP POLICY IF EXISTS "Editors update draft event item sections" ON public.datara_event_item_sections;
CREATE POLICY "Editors update draft event item sections" ON public.datara_event_item_sections
  FOR UPDATE TO authenticated
  USING (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'))
  WITH CHECK (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

DROP POLICY IF EXISTS "Editors delete draft event item sections" ON public.datara_event_item_sections;
CREATE POLICY "Editors delete draft event item sections" ON public.datara_event_item_sections
  FOR DELETE TO authenticated
  USING (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

-- ----------------------------------------------------------------------------
-- 6. Security-Barrier Public Read View (Published Snapshots Only)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE VIEW public.datara_public_event_pages
WITH (security_barrier = true) AS
SELECT
  p.id AS page_id,
  p.event_id,
  e.slug AS event_slug,
  e.title AS event_title,
  p.template_key,
  r.id AS revision_id,
  r.revision_number,
  p.published_at,
  r.snapshot
FROM public.datara_event_pages AS p
JOIN public.datara_public_events AS e
  ON e.id = p.event_id
JOIN public.datara_event_page_revisions AS r
  ON r.id = p.published_revision_id
 AND r.page_id = p.id
WHERE p.status = 'published'
  AND p.page_mode = 'builder'
  AND r.snapshot::text NOT LIKE '%datara-private-staging%';

ALTER VIEW public.datara_public_event_pages OWNER TO postgres;

REVOKE ALL ON public.datara_public_event_pages FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.datara_public_event_pages TO anon, authenticated;

COMMIT;
