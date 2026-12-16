-- ============================================================================
-- DATARA '27 Complete Consolidated Database Migration
-- Isolated module within the existing DELTA Supabase PostgreSQL project.
-- Preserves all existing DELTA tables, auth, policies, and buckets.
-- Event timezone convention: Asia/Kolkata (+05:30).
-- Execute using a trusted administrative connection (postgres in SQL Editor).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. ADMIN ALLOWLIST & HARDENED ROLE VERIFICATION FUNCTIONS
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.datara_admins (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email VARCHAR(255) UNIQUE NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  role VARCHAR(30) NOT NULL DEFAULT 'editor'
    CHECK (role IN ('super_admin', 'admin', 'editor')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.datara_current_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT da.role::TEXT
  FROM public.datara_admins AS da
  WHERE da.user_id = auth.uid()
    AND da.is_active = TRUE
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_datara_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT public.datara_current_role() IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION public.has_datara_role(allowed_roles TEXT[])
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(public.datara_current_role() = ANY(allowed_roles), FALSE);
$$;

ALTER FUNCTION public.datara_current_role() OWNER TO postgres;
ALTER FUNCTION public.is_datara_admin() OWNER TO postgres;
ALTER FUNCTION public.has_datara_role(TEXT[]) OWNER TO postgres;

REVOKE ALL ON FUNCTION public.datara_current_role() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_datara_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.has_datara_role(TEXT[]) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.datara_current_role() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_datara_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_datara_role(TEXT[]) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. AUDIT LOG TABLE & HARDENED TRIGGER FUNCTIONS
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.datara_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID, -- Preserved permanently even if Auth user is later deleted
  actor_role VARCHAR(30),
  action VARCHAR(20) NOT NULL CHECK (action IN ('INSERT', 'UPDATE', 'DELETE')),
  table_name VARCHAR(80) NOT NULL,
  record_id UUID,
  changed_fields JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.datara_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.created_at := pg_catalog.now();
  ELSIF TG_OP = 'UPDATE' THEN
    NEW.created_at := OLD.created_at;
  END IF;
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.datara_stamp_actor()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NOT NULL THEN
      NEW.created_by := auth.uid();
      NEW.updated_by := auth.uid();
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    NEW.created_by := OLD.created_by;
    IF auth.uid() IS NOT NULL THEN
      NEW.updated_by := auth.uid();
    END IF;
    -- When auth.uid() IS NULL (service_role Edge Function):
    -- admin-initiated Edge Functions set NEW.updated_by server-side;
    -- system_scheduler operations explicitly set updated_by = NULL.
  END IF;
  RETURN NEW;
END;
$$;

-- Protects admin user_id immutability and serializes last-active-super_admin checks
CREATE OR REPLACE FUNCTION public.datara_protect_last_super_admin()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_remaining_super_admins INT;
  v_touches_super_admin BOOLEAN := FALSE;
  v_losing_super_admin BOOLEAN := FALSE;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Operation blocked: datara_admins.user_id cannot be changed after creation.';
  END IF;

  IF TG_OP = 'INSERT' THEN
    v_touches_super_admin := (NEW.role = 'super_admin' AND NEW.is_active = TRUE);
  ELSIF TG_OP = 'UPDATE' THEN
    v_touches_super_admin := (OLD.role = 'super_admin' OR NEW.role = 'super_admin');
    v_losing_super_admin := (OLD.role = 'super_admin' AND OLD.is_active = TRUE)
      AND (NEW.role <> 'super_admin' OR NEW.is_active = FALSE);
  ELSIF TG_OP = 'DELETE' THEN
    v_touches_super_admin := (OLD.role = 'super_admin');
    v_losing_super_admin := (OLD.role = 'super_admin' AND OLD.is_active = TRUE);
  END IF;

  IF v_touches_super_admin THEN
    PERFORM pg_catalog.pg_advisory_xact_lock(202701, 1);
  END IF;

  IF v_losing_super_admin THEN
    SELECT pg_catalog.count(*)::INT
    INTO v_remaining_super_admins
    FROM public.datara_admins
    WHERE role = 'super_admin'
      AND is_active = TRUE
      AND user_id <> OLD.user_id;

    IF v_remaining_super_admins = 0 THEN
      RAISE EXCEPTION 'Operation blocked: cannot remove, deactivate, or demote the last active DATARA super_admin.';
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.datara_log_admin_action()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor_id UUID;
  v_actor_role TEXT;
  v_record_id UUID;
  v_old_json JSONB;
  v_new_json JSONB;
  v_changed_keys JSONB := '[]'::jsonb;
  v_details JSONB := '{}'::jsonb;
  v_is_scheduled_publish BOOLEAN := FALSE;
  v_server_actor_id UUID;
BEGIN
  v_actor_id := auth.uid();
  v_actor_role := public.datara_current_role();

  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    v_old_json := pg_catalog.to_jsonb(OLD);
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    v_new_json := pg_catalog.to_jsonb(NEW);
  END IF;

  IF TG_OP = 'UPDATE' AND TG_TABLE_NAME IN ('datara_events', 'datara_announcements') THEN
    v_is_scheduled_publish := ((v_old_json ->> 'status') = 'scheduled' AND (v_new_json ->> 'status') = 'published');
  END IF;

  IF TG_OP = 'UPDATE' THEN
    SELECT COALESCE(pg_catalog.jsonb_agg(n.key ORDER BY n.key), '[]'::jsonb)
    INTO v_changed_keys
    FROM pg_catalog.jsonb_each(v_new_json) AS n
    FULL OUTER JOIN pg_catalog.jsonb_each(v_old_json) AS o ON n.key = o.key
    WHERE n.key IS NOT NULL
      AND n.key NOT IN (
        'updated_at', 'updated_by',
        'scheduler_claim_token', 'scheduler_claimed_until',
        'client_ip_hash', 'client_email_hash', 'source_page'
      )
      AND n.value IS DISTINCT FROM o.value;

    -- Skip internal scheduler lease acquisition/release updates that alter no business fields
    IF v_actor_id IS NULL
       AND TG_TABLE_NAME IN ('datara_events', 'datara_announcements')
       AND v_changed_keys = '[]'::jsonb THEN
      RETURN NEW;
    END IF;
  END IF;

  IF TG_TABLE_NAME = 'datara_admins' THEN
    IF v_actor_role IS NULL THEN
      IF v_actor_id IS NULL THEN
        v_actor_role := 'system_service';
      ELSE
        v_actor_role := COALESCE(v_old_json ->> 'role', 'self_admin');
      END IF;
    END IF;
  ELSIF TG_TABLE_NAME = 'datara_enquiries' AND TG_OP = 'INSERT' THEN
    v_actor_id := NULL;
    v_actor_role := 'system_service';
  ELSIF v_actor_id IS NULL THEN
    IF v_is_scheduled_publish AND (v_new_json ->> 'updated_by') IS NULL THEN
      v_actor_role := 'system_scheduler';
    ELSIF TG_OP IN ('INSERT', 'UPDATE') AND (v_new_json ->> 'updated_by') IS NOT NULL THEN
      v_server_actor_id := (v_new_json ->> 'updated_by')::UUID;
      SELECT da.role::TEXT INTO v_actor_role
      FROM public.datara_admins AS da
      WHERE da.user_id = v_server_actor_id AND da.is_active = TRUE
      LIMIT 1;

      IF v_actor_role IS NOT NULL THEN
        v_actor_id := v_server_actor_id;
      ELSE
        v_actor_role := 'system_service';
      END IF;
    ELSE
      v_actor_role := 'system_service';
    END IF;
  ELSIF v_actor_role IS NULL THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    v_record_id := COALESCE((v_old_json ->> 'id')::UUID, (v_old_json ->> 'user_id')::UUID);
  ELSE
    v_record_id := COALESCE((v_new_json ->> 'id')::UUID, (v_new_json ->> 'user_id')::UUID);
  END IF;

  IF TG_TABLE_NAME = 'datara_enquiries' THEN
    IF TG_OP = 'INSERT' THEN
      -- Strictly safe workflow metadata only; excludes PII, source_page, hashes, and message
      v_details := pg_catalog.jsonb_build_object(
        'redacted', TRUE,
        'enquiry_type', v_new_json ->> 'enquiry_type',
        'new_status', v_new_json ->> 'status'
      );
    ELSIF TG_OP = 'DELETE' THEN
      v_details := pg_catalog.jsonb_build_object(
        'redacted', TRUE,
        'enquiry_type', v_old_json ->> 'enquiry_type',
        'previous_status', v_old_json ->> 'status'
      );
    ELSE
      v_details := pg_catalog.jsonb_build_object(
        'redacted', TRUE,
        'enquiry_type', v_new_json ->> 'enquiry_type',
        'changed_keys', v_changed_keys,
        'old_status', v_old_json ->> 'status',
        'new_status', v_new_json ->> 'status',
        'handled_by', v_new_json ->> 'handled_by',
        'handled_at', v_new_json ->> 'handled_at',
        'has_admin_notes', (v_new_json ->> 'admin_notes') IS NOT NULL
      );
    END IF;
  ELSIF TG_TABLE_NAME = 'datara_admins' THEN
    v_details := pg_catalog.jsonb_build_object(
      'target_user_id', COALESCE(v_new_json ->> 'user_id', v_old_json ->> 'user_id'),
      'changed_keys', v_changed_keys,
      'old_role', CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN v_old_json ->> 'role' ELSE NULL END,
      'new_role', CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN v_new_json ->> 'role' ELSE NULL END,
      'old_active', CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN (v_old_json -> 'is_active') ELSE NULL END,
      'new_active', CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN (v_new_json -> 'is_active') ELSE NULL END
    );
  ELSE
    v_details := pg_catalog.jsonb_build_object(
      'changed_keys', v_changed_keys,
      'old_status', CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN v_old_json ->> 'status' ELSE NULL END,
      'new_status', CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN v_new_json ->> 'status' ELSE NULL END,
      'title_or_name', COALESCE(
        v_new_json ->> 'title', v_new_json ->> 'name', v_new_json ->> 'setting_key',
        v_old_json ->> 'title', v_old_json ->> 'name', v_old_json ->> 'setting_key'
      )
    );
  END IF;

  INSERT INTO public.datara_audit_logs (
    actor_user_id, actor_role, action, table_name, record_id, changed_fields
  ) VALUES (
    v_actor_id, v_actor_role, TG_OP, TG_TABLE_NAME, v_record_id, v_details
  );

  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$;

ALTER FUNCTION public.datara_set_updated_at() OWNER TO postgres;
ALTER FUNCTION public.datara_stamp_actor() OWNER TO postgres;
ALTER FUNCTION public.datara_protect_last_super_admin() OWNER TO postgres;
ALTER FUNCTION public.datara_log_admin_action() OWNER TO postgres;

REVOKE ALL ON FUNCTION public.datara_set_updated_at() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.datara_stamp_actor() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.datara_protect_last_super_admin() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.datara_log_admin_action() FROM PUBLIC, anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 3. DATARA SITE SETTINGS
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.datara_site_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key VARCHAR(100) UNIQUE NOT NULL
    CHECK (setting_key ~ '^[a-z0-9]+(?:_[a-z0-9]+)*$'),
  setting_value JSONB NOT NULL,
  description TEXT,
  is_public BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 4. CORE DATARA CONTENT & ENQUIRY TABLES
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.datara_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(120) UNIQUE NOT NULL
    CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title VARCHAR(200) NOT NULL,
  subtitle VARCHAR(255),
  category VARCHAR(40) NOT NULL DEFAULT 'general'
    CHECK (category IN ('main_event', 'award_ceremony', 'entertainment', 'pre_event', 'general')),
  short_description TEXT,
  description TEXT,
  poster_bucket VARCHAR(60)
    CHECK (poster_bucket IS NULL OR poster_bucket IN ('datara-public-media', 'datara-private-staging')),
  poster_path TEXT,
  poster_external_url TEXT
    CHECK (poster_external_url IS NULL OR poster_external_url ~* '^https?://[^\s/$.?#].[^\s]*$'),
  poster_alt VARCHAR(255),
  start_at TIMESTAMPTZ,
  end_at TIMESTAMPTZ,
  date_label VARCHAR(120),
  timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
  venue VARCHAR(255),
  eligibility VARCHAR(255),
  registration_url TEXT
    CHECK (registration_url IS NULL OR registration_url ~* '^https?://[^\s/$.?#].[^\s]*$'),
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  display_order INT NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published', 'unpublished', 'scheduled', 'archived')),
  published_at TIMESTAMPTZ,
  scheduler_claim_token UUID,
  scheduler_claimed_until TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_datara_events_time_order
    CHECK (end_at IS NULL OR start_at IS NULL OR end_at >= start_at),
  CONSTRAINT chk_datara_events_media_pair
    CHECK ((poster_bucket IS NULL) = (poster_path IS NULL)),
  CONSTRAINT chk_datara_events_lease_pair
    CHECK ((scheduler_claim_token IS NULL) = (scheduler_claimed_until IS NULL)),
  CONSTRAINT chk_datara_events_no_staging_when_published
    CHECK (status <> 'published' OR poster_bucket IS DISTINCT FROM 'datara-private-staging')
);

CREATE TABLE IF NOT EXISTS public.datara_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID REFERENCES public.datara_events(id) ON DELETE RESTRICT,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  start_at TIMESTAMPTZ,
  end_at TIMESTAMPTZ,
  time_label VARCHAR(120),
  timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
  venue VARCHAR(255),
  speaker_or_lead VARCHAR(200),
  display_order INT NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published', 'unpublished', 'archived')),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_datara_schedules_time_order
    CHECK (end_at IS NULL OR start_at IS NULL OR end_at >= start_at)
);

CREATE TABLE IF NOT EXISTS public.datara_announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID REFERENCES public.datara_events(id) ON DELETE RESTRICT,
  title VARCHAR(220) NOT NULL,
  slug VARCHAR(150) UNIQUE,
  summary TEXT,
  body TEXT NOT NULL,
  category VARCHAR(40) NOT NULL DEFAULT 'general'
    CHECK (category IN ('general', 'schedule_update', 'event_update', 'registration', 'important_notice')),
  media_bucket VARCHAR(60)
    CHECK (media_bucket IS NULL OR media_bucket IN ('datara-public-media', 'datara-private-staging')),
  media_path TEXT,
  media_alt VARCHAR(255),
  attachment_bucket VARCHAR(60)
    CHECK (attachment_bucket IS NULL OR attachment_bucket IN ('datara-public-media', 'datara-private-staging')),
  attachment_path TEXT,
  external_link TEXT
    CHECK (external_link IS NULL OR external_link ~* '^https?://[^\s/$.?#].[^\s]*$'),
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(20) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published', 'unpublished', 'scheduled', 'archived')),
  published_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  scheduler_claim_token UUID,
  scheduler_claimed_until TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_datara_ann_media_pair CHECK ((media_bucket IS NULL) = (media_path IS NULL)),
  CONSTRAINT chk_datara_ann_att_pair CHECK ((attachment_bucket IS NULL) = (attachment_path IS NULL)),
  CONSTRAINT chk_datara_ann_lease_pair CHECK ((scheduler_claim_token IS NULL) = (scheduler_claimed_until IS NULL)),
  CONSTRAINT chk_datara_ann_no_staging_when_published
    CHECK (
      status <> 'published'
      OR (media_bucket IS DISTINCT FROM 'datara-private-staging'
          AND attachment_bucket IS DISTINCT FROM 'datara-private-staging')
    )
);

CREATE TABLE IF NOT EXISTS public.datara_partners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(200) NOT NULL,
  partner_type VARCHAR(40) NOT NULL DEFAULT 'partner'
    CHECK (partner_type IN ('sponsor', 'partner', 'institutional', 'community', 'media')),
  tier VARCHAR(100),
  logo_bucket VARCHAR(60)
    CHECK (logo_bucket IS NULL OR logo_bucket IN ('datara-public-media', 'datara-private-staging')),
  logo_path TEXT,
  logo_external_url TEXT
    CHECK (logo_external_url IS NULL OR logo_external_url ~* '^https?://[^\s/$.?#].[^\s]*$'),
  logo_alt VARCHAR(255),
  website_url TEXT
    CHECK (website_url IS NULL OR website_url ~* '^https?://[^\s/$.?#].[^\s]*$'),
  description TEXT,
  display_order INT NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published', 'unpublished', 'archived')),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_datara_partners_logo_pair CHECK ((logo_bucket IS NULL) = (logo_path IS NULL)),
  CONSTRAINT chk_datara_partners_no_staging_when_published
    CHECK (status <> 'published' OR logo_bucket IS DISTINCT FROM 'datara-private-staging')
);

CREATE TABLE IF NOT EXISTS public.datara_gallery (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID REFERENCES public.datara_events(id) ON DELETE RESTRICT,
  title VARCHAR(200) NOT NULL,
  caption TEXT,
  alt_text VARCHAR(255) NOT NULL,
  media_type VARCHAR(15) NOT NULL DEFAULT 'image'
    CHECK (media_type IN ('image', 'video')),
  album_or_category VARCHAR(100) NOT NULL DEFAULT 'general',
  media_bucket VARCHAR(60)
    CHECK (media_bucket IS NULL OR media_bucket IN ('datara-public-media', 'datara-private-staging')),
  media_path TEXT,
  external_media_url TEXT
    CHECK (external_media_url IS NULL OR external_media_url ~* '^https?://[^\s/$.?#].[^\s]*$'),
  thumbnail_bucket VARCHAR(60)
    CHECK (thumbnail_bucket IS NULL OR thumbnail_bucket IN ('datara-public-media', 'datara-private-staging')),
  thumbnail_path TEXT,
  mime_type VARCHAR(100),
  file_size_bytes BIGINT CHECK (file_size_bytes IS NULL OR file_size_bytes >= 0),
  width INT CHECK (width IS NULL OR width > 0),
  height INT CHECK (height IS NULL OR height > 0),
  duration_seconds INT CHECK (duration_seconds IS NULL OR duration_seconds >= 0),
  permission_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  display_order INT NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published', 'unpublished', 'archived')),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_datara_gallery_media_source
    CHECK (((media_bucket IS NOT NULL AND media_path IS NOT NULL) OR external_media_url IS NOT NULL)),
  CONSTRAINT chk_datara_gallery_media_pair CHECK ((media_bucket IS NULL) = (media_path IS NULL)),
  CONSTRAINT chk_datara_gallery_thumb_pair CHECK ((thumbnail_bucket IS NULL) = (thumbnail_path IS NULL)),
  CONSTRAINT chk_datara_gallery_no_staging_when_published
    CHECK (
      status <> 'published'
      OR (media_bucket IS DISTINCT FROM 'datara-private-staging'
          AND thumbnail_bucket IS DISTINCT FROM 'datara-private-staging')
    )
);

CREATE TABLE IF NOT EXISTS public.datara_award_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(200) NOT NULL,
  slug VARCHAR(120) UNIQUE NOT NULL
    CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  description TEXT,
  badge_bucket VARCHAR(60)
    CHECK (badge_bucket IS NULL OR badge_bucket IN ('datara-public-media', 'datara-private-staging')),
  badge_path TEXT,
  display_order INT NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published', 'unpublished', 'archived')),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_datara_award_cat_pair CHECK ((badge_bucket IS NULL) = (badge_path IS NULL)),
  CONSTRAINT chk_datara_award_cat_no_staging_when_published
    CHECK (status <> 'published' OR badge_bucket IS DISTINCT FROM 'datara-private-staging')
);

CREATE TABLE IF NOT EXISTS public.datara_awardees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES public.datara_award_categories(id) ON DELETE RESTRICT,
  name VARCHAR(200) NOT NULL,
  designation_or_role VARCHAR(200),
  organization VARCHAR(200),
  bio TEXT,
  achievement_summary TEXT,
  photo_bucket VARCHAR(60)
    CHECK (photo_bucket IS NULL OR photo_bucket IN ('datara-public-media', 'datara-private-staging')),
  photo_path TEXT,
  photo_alt VARCHAR(255),
  edition_year INT NOT NULL DEFAULT 2027,
  display_order INT NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published', 'unpublished', 'archived')),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_datara_awardee_pair CHECK ((photo_bucket IS NULL) = (photo_path IS NULL)),
  CONSTRAINT chk_datara_awardee_no_staging_when_published
    CHECK (status <> 'published' OR photo_bucket IS DISTINCT FROM 'datara-private-staging')
);

CREATE TABLE IF NOT EXISTS public.datara_artists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID REFERENCES public.datara_events(id) ON DELETE RESTRICT,
  name VARCHAR(200) NOT NULL,
  stage_name VARCHAR(200),
  genre_or_role VARCHAR(150),
  bio TEXT,
  photo_bucket VARCHAR(60)
    CHECK (photo_bucket IS NULL OR photo_bucket IN ('datara-public-media', 'datara-private-staging')),
  photo_path TEXT,
  photo_alt VARCHAR(255),
  banner_bucket VARCHAR(60)
    CHECK (banner_bucket IS NULL OR banner_bucket IN ('datara-public-media', 'datara-private-staging')),
  banner_path TEXT,
  performance_start_at TIMESTAMPTZ,
  performance_end_at TIMESTAMPTZ,
  venue VARCHAR(255),
  access_notes TEXT,
  social_links JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (pg_catalog.jsonb_typeof(social_links) = 'object'),
  is_headliner BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INT NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published', 'unpublished', 'archived')),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_datara_artists_time_order
    CHECK (performance_end_at IS NULL OR performance_start_at IS NULL OR performance_end_at >= performance_start_at),
  CONSTRAINT chk_datara_artist_photo_pair CHECK ((photo_bucket IS NULL) = (photo_path IS NULL)),
  CONSTRAINT chk_datara_artist_banner_pair CHECK ((banner_bucket IS NULL) = (banner_path IS NULL)),
  CONSTRAINT chk_datara_artist_no_staging_when_published
    CHECK (
      status <> 'published'
      OR (photo_bucket IS DISTINCT FROM 'datara-private-staging'
          AND banner_bucket IS DISTINCT FROM 'datara-private-staging')
    )
);

CREATE TABLE IF NOT EXISTS public.datara_enquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_type VARCHAR(30) NOT NULL DEFAULT 'contact'
    CHECK (enquiry_type IN ('contact', 'sponsorship')),
  name VARCHAR(120) NOT NULL
    CHECK (char_length(trim(name)) BETWEEN 2 AND 120),
  email VARCHAR(255) NOT NULL
    CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone VARCHAR(30)
    CHECK (phone IS NULL OR char_length(trim(phone)) BETWEEN 7 AND 30),
  organization_name VARCHAR(200),
  subject VARCHAR(200),
  sponsorship_interest VARCHAR(150),
  message TEXT NOT NULL
    CHECK (char_length(trim(message)) BETWEEN 10 AND 4000),
  source_page VARCHAR(120),
  client_ip_hash VARCHAR(64),
  client_email_hash VARCHAR(64), -- Keyed server-side HMAC-SHA256 for rate limiting
  status VARCHAR(20) NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'in_review', 'handled', 'archived')),
  admin_notes TEXT,
  handled_by UUID REFERENCES public.datara_admins(user_id) ON DELETE SET NULL,
  handled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_datara_sponsorship_org
    CHECK (enquiry_type <> 'sponsorship' OR (organization_name IS NOT NULL AND char_length(trim(organization_name)) >= 2))
);

-- ----------------------------------------------------------------------------
-- 5. HARDENED SCHEDULER CLAIM RPCs (LEAST-PRIVILEGE SERVICE_ROLE ONLY)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.datara_claim_due_scheduled_events(
  p_claim_token UUID,
  p_lease_seconds INT DEFAULT 120,
  p_batch_limit INT DEFAULT 10
)
RETURNS TABLE (
  id UUID,
  status VARCHAR(20),
  published_at TIMESTAMPTZ,
  poster_bucket VARCHAR(60),
  poster_path TEXT,
  scheduler_claim_token UUID,
  scheduler_claimed_until TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF p_claim_token IS NULL THEN
    RAISE EXCEPTION 'p_claim_token must not be NULL.';
  END IF;

  RETURN QUERY
  WITH due AS (
    SELECT e.id
    FROM public.datara_events AS e
    WHERE e.status = 'scheduled'
      AND e.published_at IS NOT NULL
      AND e.published_at <= pg_catalog.now()
      AND (e.scheduler_claimed_until IS NULL OR e.scheduler_claimed_until < pg_catalog.now())
    ORDER BY e.published_at ASC
    LIMIT GREATEST(1, LEAST(COALESCE(p_batch_limit, 10), 50))
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.datara_events AS target
  SET scheduler_claim_token = p_claim_token,
      scheduler_claimed_until = pg_catalog.now()
        + pg_catalog.make_interval(secs => GREATEST(15, LEAST(COALESCE(p_lease_seconds, 120), 600)))
  FROM due
  WHERE target.id = due.id
  RETURNING
    target.id,
    target.status,
    target.published_at,
    target.poster_bucket,
    target.poster_path,
    target.scheduler_claim_token,
    target.scheduler_claimed_until;
END;
$$;

CREATE OR REPLACE FUNCTION public.datara_claim_due_scheduled_announcements(
  p_claim_token UUID,
  p_lease_seconds INT DEFAULT 120,
  p_batch_limit INT DEFAULT 10
)
RETURNS TABLE (
  id UUID,
  status VARCHAR(20),
  published_at TIMESTAMPTZ,
  media_bucket VARCHAR(60),
  media_path TEXT,
  attachment_bucket VARCHAR(60),
  attachment_path TEXT,
  scheduler_claim_token UUID,
  scheduler_claimed_until TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF p_claim_token IS NULL THEN
    RAISE EXCEPTION 'p_claim_token must not be NULL.';
  END IF;

  RETURN QUERY
  WITH due AS (
    SELECT a.id
    FROM public.datara_announcements AS a
    WHERE a.status = 'scheduled'
      AND a.published_at IS NOT NULL
      AND a.published_at <= pg_catalog.now()
      AND (a.scheduler_claimed_until IS NULL OR a.scheduler_claimed_until < pg_catalog.now())
    ORDER BY a.published_at ASC
    LIMIT GREATEST(1, LEAST(COALESCE(p_batch_limit, 10), 50))
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.datara_announcements AS target
  SET scheduler_claim_token = p_claim_token,
      scheduler_claimed_until = pg_catalog.now()
        + pg_catalog.make_interval(secs => GREATEST(15, LEAST(COALESCE(p_lease_seconds, 120), 600)))
  FROM due
  WHERE target.id = due.id
  RETURNING
    target.id,
    target.status,
    target.published_at,
    target.media_bucket,
    target.media_path,
    target.attachment_bucket,
    target.attachment_path,
    target.scheduler_claim_token,
    target.scheduler_claimed_until;
END;
$$;

ALTER FUNCTION public.datara_claim_due_scheduled_events(UUID, INT, INT) OWNER TO postgres;
ALTER FUNCTION public.datara_claim_due_scheduled_announcements(UUID, INT, INT) OWNER TO postgres;

REVOKE ALL ON FUNCTION public.datara_claim_due_scheduled_events(UUID, INT, INT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.datara_claim_due_scheduled_announcements(UUID, INT, INT) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.datara_claim_due_scheduled_events(UUID, INT, INT) TO service_role;
GRANT EXECUTE ON FUNCTION public.datara_claim_due_scheduled_announcements(UUID, INT, INT) TO service_role;

-- ----------------------------------------------------------------------------
-- 6. ATTACH TRIGGERS
-- ----------------------------------------------------------------------------

DROP TRIGGER IF EXISTS trg_datara_protect_last_super_admin ON public.datara_admins;
CREATE TRIGGER trg_datara_protect_last_super_admin
  BEFORE INSERT OR UPDATE OR DELETE ON public.datara_admins
  FOR EACH ROW EXECUTE FUNCTION public.datara_protect_last_super_admin();

DROP TRIGGER IF EXISTS trg_datara_admins_updated_at ON public.datara_admins;
CREATE TRIGGER trg_datara_admins_updated_at BEFORE INSERT OR UPDATE ON public.datara_admins FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();

DROP TRIGGER IF EXISTS trg_datara_site_settings_updated_at ON public.datara_site_settings;
CREATE TRIGGER trg_datara_site_settings_updated_at BEFORE INSERT OR UPDATE ON public.datara_site_settings FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();

DROP TRIGGER IF EXISTS trg_datara_events_updated_at ON public.datara_events;
CREATE TRIGGER trg_datara_events_updated_at BEFORE INSERT OR UPDATE ON public.datara_events FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();

DROP TRIGGER IF EXISTS trg_datara_schedules_updated_at ON public.datara_schedules;
CREATE TRIGGER trg_datara_schedules_updated_at BEFORE INSERT OR UPDATE ON public.datara_schedules FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();

DROP TRIGGER IF EXISTS trg_datara_announcements_updated_at ON public.datara_announcements;
CREATE TRIGGER trg_datara_announcements_updated_at BEFORE INSERT OR UPDATE ON public.datara_announcements FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();

DROP TRIGGER IF EXISTS trg_datara_partners_updated_at ON public.datara_partners;
CREATE TRIGGER trg_datara_partners_updated_at BEFORE INSERT OR UPDATE ON public.datara_partners FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();

DROP TRIGGER IF EXISTS trg_datara_gallery_updated_at ON public.datara_gallery;
CREATE TRIGGER trg_datara_gallery_updated_at BEFORE INSERT OR UPDATE ON public.datara_gallery FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();

DROP TRIGGER IF EXISTS trg_datara_award_categories_updated_at ON public.datara_award_categories;
CREATE TRIGGER trg_datara_award_categories_updated_at BEFORE INSERT OR UPDATE ON public.datara_award_categories FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();

DROP TRIGGER IF EXISTS trg_datara_awardees_updated_at ON public.datara_awardees;
CREATE TRIGGER trg_datara_awardees_updated_at BEFORE INSERT OR UPDATE ON public.datara_awardees FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();

DROP TRIGGER IF EXISTS trg_datara_artists_updated_at ON public.datara_artists;
CREATE TRIGGER trg_datara_artists_updated_at BEFORE INSERT OR UPDATE ON public.datara_artists FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();

DROP TRIGGER IF EXISTS trg_datara_enquiries_updated_at ON public.datara_enquiries;
CREATE TRIGGER trg_datara_enquiries_updated_at BEFORE INSERT OR UPDATE ON public.datara_enquiries FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();

DROP TRIGGER IF EXISTS trg_datara_admins_actor ON public.datara_admins;
CREATE TRIGGER trg_datara_admins_actor BEFORE INSERT OR UPDATE ON public.datara_admins FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();

DROP TRIGGER IF EXISTS trg_datara_site_settings_actor ON public.datara_site_settings;
CREATE TRIGGER trg_datara_site_settings_actor BEFORE INSERT OR UPDATE ON public.datara_site_settings FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();

DROP TRIGGER IF EXISTS trg_datara_events_actor ON public.datara_events;
CREATE TRIGGER trg_datara_events_actor BEFORE INSERT OR UPDATE ON public.datara_events FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();

DROP TRIGGER IF EXISTS trg_datara_schedules_actor ON public.datara_schedules;
CREATE TRIGGER trg_datara_schedules_actor BEFORE INSERT OR UPDATE ON public.datara_schedules FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();

DROP TRIGGER IF EXISTS trg_datara_announcements_actor ON public.datara_announcements;
CREATE TRIGGER trg_datara_announcements_actor BEFORE INSERT OR UPDATE ON public.datara_announcements FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();

DROP TRIGGER IF EXISTS trg_datara_partners_actor ON public.datara_partners;
CREATE TRIGGER trg_datara_partners_actor BEFORE INSERT OR UPDATE ON public.datara_partners FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();

DROP TRIGGER IF EXISTS trg_datara_gallery_actor ON public.datara_gallery;
CREATE TRIGGER trg_datara_gallery_actor BEFORE INSERT OR UPDATE ON public.datara_gallery FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();

DROP TRIGGER IF EXISTS trg_datara_award_categories_actor ON public.datara_award_categories;
CREATE TRIGGER trg_datara_award_categories_actor BEFORE INSERT OR UPDATE ON public.datara_award_categories FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();

DROP TRIGGER IF EXISTS trg_datara_awardees_actor ON public.datara_awardees;
CREATE TRIGGER trg_datara_awardees_actor BEFORE INSERT OR UPDATE ON public.datara_awardees FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();

DROP TRIGGER IF EXISTS trg_datara_artists_actor ON public.datara_artists;
CREATE TRIGGER trg_datara_artists_actor BEFORE INSERT OR UPDATE ON public.datara_artists FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();

DROP TRIGGER IF EXISTS trg_datara_admins_audit ON public.datara_admins;
CREATE TRIGGER trg_datara_admins_audit AFTER INSERT OR UPDATE OR DELETE ON public.datara_admins FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();

DROP TRIGGER IF EXISTS trg_datara_site_settings_audit ON public.datara_site_settings;
CREATE TRIGGER trg_datara_site_settings_audit AFTER INSERT OR UPDATE OR DELETE ON public.datara_site_settings FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();

DROP TRIGGER IF EXISTS trg_datara_events_audit ON public.datara_events;
CREATE TRIGGER trg_datara_events_audit AFTER INSERT OR UPDATE OR DELETE ON public.datara_events FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();

DROP TRIGGER IF EXISTS trg_datara_schedules_audit ON public.datara_schedules;
CREATE TRIGGER trg_datara_schedules_audit AFTER INSERT OR UPDATE OR DELETE ON public.datara_schedules FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();

DROP TRIGGER IF EXISTS trg_datara_announcements_audit ON public.datara_announcements;
CREATE TRIGGER trg_datara_announcements_audit AFTER INSERT OR UPDATE OR DELETE ON public.datara_announcements FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();

DROP TRIGGER IF EXISTS trg_datara_partners_audit ON public.datara_partners;
CREATE TRIGGER trg_datara_partners_audit AFTER INSERT OR UPDATE OR DELETE ON public.datara_partners FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();

DROP TRIGGER IF EXISTS trg_datara_gallery_audit ON public.datara_gallery;
CREATE TRIGGER trg_datara_gallery_audit AFTER INSERT OR UPDATE OR DELETE ON public.datara_gallery FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();

DROP TRIGGER IF EXISTS trg_datara_award_categories_audit ON public.datara_award_categories;
CREATE TRIGGER trg_datara_award_categories_audit AFTER INSERT OR UPDATE OR DELETE ON public.datara_award_categories FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();

DROP TRIGGER IF EXISTS trg_datara_awardees_audit ON public.datara_awardees;
CREATE TRIGGER trg_datara_awardees_audit AFTER INSERT OR UPDATE OR DELETE ON public.datara_awardees FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();

DROP TRIGGER IF EXISTS trg_datara_artists_audit ON public.datara_artists;
CREATE TRIGGER trg_datara_artists_audit AFTER INSERT OR UPDATE OR DELETE ON public.datara_artists FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();

DROP TRIGGER IF EXISTS trg_datara_enquiries_audit ON public.datara_enquiries;
CREATE TRIGGER trg_datara_enquiries_audit AFTER INSERT OR UPDATE OR DELETE ON public.datara_enquiries FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();

-- ----------------------------------------------------------------------------
-- 7. INDEXES
-- ----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_datara_settings_public ON public.datara_site_settings(is_public);
CREATE INDEX IF NOT EXISTS idx_datara_events_status_order ON public.datara_events(status, is_featured DESC, display_order ASC);
CREATE INDEX IF NOT EXISTS idx_datara_events_scheduled_due ON public.datara_events(published_at ASC, scheduler_claimed_until ASC) WHERE status = 'scheduled';
CREATE INDEX IF NOT EXISTS idx_datara_events_category ON public.datara_events(category);
CREATE INDEX IF NOT EXISTS idx_datara_schedules_event_start ON public.datara_schedules(event_id, start_at ASC, display_order ASC);
CREATE INDEX IF NOT EXISTS idx_datara_schedules_status ON public.datara_schedules(status);
CREATE INDEX IF NOT EXISTS idx_datara_announcements_feed ON public.datara_announcements(status, is_pinned DESC, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_datara_announcements_scheduled_due ON public.datara_announcements(published_at ASC, scheduler_claimed_until ASC) WHERE status = 'scheduled';
CREATE INDEX IF NOT EXISTS idx_datara_announcements_event ON public.datara_announcements(event_id);
CREATE INDEX IF NOT EXISTS idx_datara_partners_status_order ON public.datara_partners(status, display_order ASC);
CREATE INDEX IF NOT EXISTS idx_datara_gallery_album_status ON public.datara_gallery(status, album_or_category, display_order ASC);
CREATE INDEX IF NOT EXISTS idx_datara_gallery_event ON public.datara_gallery(event_id);
CREATE INDEX IF NOT EXISTS idx_datara_award_cats_status_order ON public.datara_award_categories(status, display_order ASC);
CREATE INDEX IF NOT EXISTS idx_datara_awardees_cat_status ON public.datara_awardees(category_id, status, display_order ASC);
CREATE INDEX IF NOT EXISTS idx_datara_artists_status_order ON public.datara_artists(status, display_order ASC);
CREATE INDEX IF NOT EXISTS idx_datara_artists_event ON public.datara_artists(event_id);
CREATE INDEX IF NOT EXISTS idx_datara_enquiries_type_status ON public.datara_enquiries(enquiry_type, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_datara_enquiries_ip_rate ON public.datara_enquiries(client_ip_hash, created_at DESC) WHERE client_ip_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_datara_enquiries_email_rate ON public.datara_enquiries(client_email_hash, created_at DESC) WHERE client_email_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_datara_audit_logs_created ON public.datara_audit_logs(created_at DESC);

-- ----------------------------------------------------------------------------
-- 8. BASE TABLE GRANTS & ADMIN-ONLY BASE RLS POLICIES
-- ----------------------------------------------------------------------------

REVOKE ALL ON public.datara_admins, public.datara_audit_logs, public.datara_site_settings,
  public.datara_events, public.datara_schedules, public.datara_announcements,
  public.datara_partners, public.datara_gallery, public.datara_award_categories,
  public.datara_awardees, public.datara_artists, public.datara_enquiries
  FROM PUBLIC, anon, authenticated, service_role;

-- Authenticated (DATARA roles only via RLS; ordinary DELTA users see 0 rows)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.datara_admins TO authenticated;
GRANT SELECT ON public.datara_audit_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.datara_site_settings,
  public.datara_events, public.datara_schedules, public.datara_announcements,
  public.datara_partners, public.datara_gallery, public.datara_award_categories,
  public.datara_awardees, public.datara_artists TO authenticated;
GRANT SELECT, UPDATE, DELETE ON public.datara_enquiries TO authenticated;

-- Service Role (minimum per-Edge-Function privileges; NO datara_audit_logs writes)
GRANT SELECT (user_id, role, is_active) ON public.datara_admins TO service_role;

GRANT SELECT (id, client_ip_hash, client_email_hash, created_at),
  INSERT (enquiry_type, name, email, phone, organization_name, subject, sponsorship_interest, message, source_page, client_ip_hash, client_email_hash, status)
  ON public.datara_enquiries TO service_role;

GRANT SELECT (id, status, published_at, poster_bucket, poster_path, scheduler_claim_token, scheduler_claimed_until),
  UPDATE (status, poster_bucket, poster_path, poster_external_url, updated_by, scheduler_claim_token, scheduler_claimed_until)
  ON public.datara_events TO service_role;

GRANT SELECT (id, status, published_at, media_bucket, media_path, attachment_bucket, attachment_path, scheduler_claim_token, scheduler_claimed_until),
  UPDATE (status, media_bucket, media_path, attachment_bucket, attachment_path, updated_by, scheduler_claim_token, scheduler_claimed_until)
  ON public.datara_announcements TO service_role;

GRANT SELECT (id, status, logo_bucket, logo_path),
  UPDATE (logo_bucket, logo_path, logo_external_url, updated_by)
  ON public.datara_partners TO service_role;

GRANT SELECT (id, status, media_bucket, media_path, thumbnail_bucket, thumbnail_path),
  UPDATE (media_bucket, media_path, thumbnail_bucket, thumbnail_path, mime_type, file_size_bytes, width, height, duration_seconds, updated_by)
  ON public.datara_gallery TO service_role;

GRANT SELECT (id, status, badge_bucket, badge_path),
  UPDATE (badge_bucket, badge_path, updated_by)
  ON public.datara_award_categories TO service_role;

GRANT SELECT (id, status, photo_bucket, photo_path),
  UPDATE (photo_bucket, photo_path, updated_by)
  ON public.datara_awardees TO service_role;

GRANT SELECT (id, status, photo_bucket, photo_path, banner_bucket, banner_path),
  UPDATE (photo_bucket, photo_path, banner_bucket, banner_path, updated_by)
  ON public.datara_artists TO service_role;

ALTER TABLE public.datara_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.datara_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.datara_site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.datara_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.datara_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.datara_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.datara_partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.datara_gallery ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.datara_award_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.datara_awardees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.datara_artists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.datara_enquiries ENABLE ROW LEVEL SECURITY;

-- datara_admins
DROP POLICY IF EXISTS "Admins read own or active allowlist" ON public.datara_admins;
CREATE POLICY "Admins read own or active allowlist" ON public.datara_admins
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_datara_role(ARRAY['super_admin', 'admin']));

DROP POLICY IF EXISTS "Super admins manage admins" ON public.datara_admins;
CREATE POLICY "Super admins manage admins" ON public.datara_admins
  FOR ALL TO authenticated
  USING (public.has_datara_role(ARRAY['super_admin']))
  WITH CHECK (public.has_datara_role(ARRAY['super_admin']));

-- datara_audit_logs
DROP POLICY IF EXISTS "Admins read audit logs" ON public.datara_audit_logs;
CREATE POLICY "Admins read audit logs" ON public.datara_audit_logs
  FOR SELECT TO authenticated
  USING (public.has_datara_role(ARRAY['super_admin', 'admin']));

-- datara_site_settings
DROP POLICY IF EXISTS "Admins manage site settings" ON public.datara_site_settings;
CREATE POLICY "Admins manage site settings" ON public.datara_site_settings
  FOR ALL TO authenticated
  USING (public.has_datara_role(ARRAY['super_admin', 'admin']))
  WITH CHECK (public.has_datara_role(ARRAY['super_admin', 'admin']));

DROP POLICY IF EXISTS "Editors read site settings" ON public.datara_site_settings;
CREATE POLICY "Editors read site settings" ON public.datara_site_settings
  FOR SELECT TO authenticated
  USING (public.has_datara_role(ARRAY['editor']) AND is_public = TRUE);

-- datara_events
DROP POLICY IF EXISTS "Admins manage all datara events" ON public.datara_events;
CREATE POLICY "Admins manage all datara events" ON public.datara_events
  FOR ALL TO authenticated
  USING (public.has_datara_role(ARRAY['super_admin', 'admin']))
  WITH CHECK (public.has_datara_role(ARRAY['super_admin', 'admin']));

DROP POLICY IF EXISTS "Editors read datara events" ON public.datara_events;
CREATE POLICY "Editors read datara events" ON public.datara_events
  FOR SELECT TO authenticated USING (public.has_datara_role(ARRAY['editor']));

DROP POLICY IF EXISTS "Editors insert draft events" ON public.datara_events;
CREATE POLICY "Editors insert draft events" ON public.datara_events
  FOR INSERT TO authenticated
  WITH CHECK (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

DROP POLICY IF EXISTS "Editors update draft events" ON public.datara_events;
CREATE POLICY "Editors update draft events" ON public.datara_events
  FOR UPDATE TO authenticated
  USING (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'))
  WITH CHECK (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

-- datara_schedules
DROP POLICY IF EXISTS "Admins manage all datara schedules" ON public.datara_schedules;
CREATE POLICY "Admins manage all datara schedules" ON public.datara_schedules
  FOR ALL TO authenticated
  USING (public.has_datara_role(ARRAY['super_admin', 'admin']))
  WITH CHECK (public.has_datara_role(ARRAY['super_admin', 'admin']));

DROP POLICY IF EXISTS "Editors read datara schedules" ON public.datara_schedules;
CREATE POLICY "Editors read datara schedules" ON public.datara_schedules
  FOR SELECT TO authenticated USING (public.has_datara_role(ARRAY['editor']));

DROP POLICY IF EXISTS "Editors insert draft schedules" ON public.datara_schedules;
CREATE POLICY "Editors insert draft schedules" ON public.datara_schedules
  FOR INSERT TO authenticated
  WITH CHECK (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

DROP POLICY IF EXISTS "Editors update draft schedules" ON public.datara_schedules;
CREATE POLICY "Editors update draft schedules" ON public.datara_schedules
  FOR UPDATE TO authenticated
  USING (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'))
  WITH CHECK (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

-- datara_announcements
DROP POLICY IF EXISTS "Admins manage all datara announcements" ON public.datara_announcements;
CREATE POLICY "Admins manage all datara announcements" ON public.datara_announcements
  FOR ALL TO authenticated
  USING (public.has_datara_role(ARRAY['super_admin', 'admin']))
  WITH CHECK (public.has_datara_role(ARRAY['super_admin', 'admin']));

DROP POLICY IF EXISTS "Editors read datara announcements" ON public.datara_announcements;
CREATE POLICY "Editors read datara announcements" ON public.datara_announcements
  FOR SELECT TO authenticated USING (public.has_datara_role(ARRAY['editor']));

DROP POLICY IF EXISTS "Editors insert draft announcements" ON public.datara_announcements;
CREATE POLICY "Editors insert draft announcements" ON public.datara_announcements
  FOR INSERT TO authenticated
  WITH CHECK (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

DROP POLICY IF EXISTS "Editors update draft announcements" ON public.datara_announcements;
CREATE POLICY "Editors update draft announcements" ON public.datara_announcements
  FOR UPDATE TO authenticated
  USING (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'))
  WITH CHECK (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

-- datara_partners
DROP POLICY IF EXISTS "Admins manage all datara partners" ON public.datara_partners;
CREATE POLICY "Admins manage all datara partners" ON public.datara_partners
  FOR ALL TO authenticated
  USING (public.has_datara_role(ARRAY['super_admin', 'admin']))
  WITH CHECK (public.has_datara_role(ARRAY['super_admin', 'admin']));

DROP POLICY IF EXISTS "Editors read datara partners" ON public.datara_partners;
CREATE POLICY "Editors read datara partners" ON public.datara_partners
  FOR SELECT TO authenticated USING (public.has_datara_role(ARRAY['editor']));

DROP POLICY IF EXISTS "Editors insert draft partners" ON public.datara_partners;
CREATE POLICY "Editors insert draft partners" ON public.datara_partners
  FOR INSERT TO authenticated
  WITH CHECK (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

DROP POLICY IF EXISTS "Editors update draft partners" ON public.datara_partners;
CREATE POLICY "Editors update draft partners" ON public.datara_partners
  FOR UPDATE TO authenticated
  USING (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'))
  WITH CHECK (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

-- datara_gallery
DROP POLICY IF EXISTS "Admins manage all datara gallery" ON public.datara_gallery;
CREATE POLICY "Admins manage all datara gallery" ON public.datara_gallery
  FOR ALL TO authenticated
  USING (public.has_datara_role(ARRAY['super_admin', 'admin']))
  WITH CHECK (public.has_datara_role(ARRAY['super_admin', 'admin']));

DROP POLICY IF EXISTS "Editors read datara gallery" ON public.datara_gallery;
CREATE POLICY "Editors read datara gallery" ON public.datara_gallery
  FOR SELECT TO authenticated USING (public.has_datara_role(ARRAY['editor']));

DROP POLICY IF EXISTS "Editors insert draft gallery" ON public.datara_gallery;
CREATE POLICY "Editors insert draft gallery" ON public.datara_gallery
  FOR INSERT TO authenticated
  WITH CHECK (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

DROP POLICY IF EXISTS "Editors update draft gallery" ON public.datara_gallery;
CREATE POLICY "Editors update draft gallery" ON public.datara_gallery
  FOR UPDATE TO authenticated
  USING (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'))
  WITH CHECK (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

-- datara_award_categories
DROP POLICY IF EXISTS "Admins manage all award categories" ON public.datara_award_categories;
CREATE POLICY "Admins manage all award categories" ON public.datara_award_categories
  FOR ALL TO authenticated
  USING (public.has_datara_role(ARRAY['super_admin', 'admin']))
  WITH CHECK (public.has_datara_role(ARRAY['super_admin', 'admin']));

DROP POLICY IF EXISTS "Editors read award categories" ON public.datara_award_categories;
CREATE POLICY "Editors read award categories" ON public.datara_award_categories
  FOR SELECT TO authenticated USING (public.has_datara_role(ARRAY['editor']));

DROP POLICY IF EXISTS "Editors insert draft award categories" ON public.datara_award_categories;
CREATE POLICY "Editors insert draft award categories" ON public.datara_award_categories
  FOR INSERT TO authenticated
  WITH CHECK (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

DROP POLICY IF EXISTS "Editors update draft award categories" ON public.datara_award_categories;
CREATE POLICY "Editors update draft award categories" ON public.datara_award_categories
  FOR UPDATE TO authenticated
  USING (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'))
  WITH CHECK (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

-- datara_awardees
DROP POLICY IF EXISTS "Admins manage all awardees" ON public.datara_awardees;
CREATE POLICY "Admins manage all awardees" ON public.datara_awardees
  FOR ALL TO authenticated
  USING (public.has_datara_role(ARRAY['super_admin', 'admin']))
  WITH CHECK (public.has_datara_role(ARRAY['super_admin', 'admin']));

DROP POLICY IF EXISTS "Editors read awardees" ON public.datara_awardees;
CREATE POLICY "Editors read awardees" ON public.datara_awardees
  FOR SELECT TO authenticated USING (public.has_datara_role(ARRAY['editor']));

DROP POLICY IF EXISTS "Editors insert draft awardees" ON public.datara_awardees;
CREATE POLICY "Editors insert draft awardees" ON public.datara_awardees
  FOR INSERT TO authenticated
  WITH CHECK (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

DROP POLICY IF EXISTS "Editors update draft awardees" ON public.datara_awardees;
CREATE POLICY "Editors update draft awardees" ON public.datara_awardees
  FOR UPDATE TO authenticated
  USING (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'))
  WITH CHECK (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

-- datara_artists
DROP POLICY IF EXISTS "Admins manage all artists" ON public.datara_artists;
CREATE POLICY "Admins manage all artists" ON public.datara_artists
  FOR ALL TO authenticated
  USING (public.has_datara_role(ARRAY['super_admin', 'admin']))
  WITH CHECK (public.has_datara_role(ARRAY['super_admin', 'admin']));

DROP POLICY IF EXISTS "Editors read artists" ON public.datara_artists;
CREATE POLICY "Editors read artists" ON public.datara_artists
  FOR SELECT TO authenticated USING (public.has_datara_role(ARRAY['editor']));

DROP POLICY IF EXISTS "Editors insert draft artists" ON public.datara_artists;
CREATE POLICY "Editors insert draft artists" ON public.datara_artists
  FOR INSERT TO authenticated
  WITH CHECK (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

DROP POLICY IF EXISTS "Editors update draft artists" ON public.datara_artists;
CREATE POLICY "Editors update draft artists" ON public.datara_artists
  FOR UPDATE TO authenticated
  USING (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'))
  WITH CHECK (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

-- datara_enquiries
DROP POLICY IF EXISTS "Admins manage datara enquiries" ON public.datara_enquiries;
CREATE POLICY "Admins manage datara enquiries" ON public.datara_enquiries
  FOR ALL TO authenticated
  USING (public.has_datara_role(ARRAY['super_admin', 'admin']))
  WITH CHECK (public.has_datara_role(ARRAY['super_admin', 'admin']));

-- ----------------------------------------------------------------------------
-- 9. SECURE PUBLIC READ VIEWS (WITH security_barrier = true, OWNED BY postgres)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE VIEW public.datara_public_site_settings
WITH (security_barrier = true) AS
SELECT setting_key, setting_value, description
FROM public.datara_site_settings
WHERE is_public = TRUE;

CREATE OR REPLACE VIEW public.datara_public_events
WITH (security_barrier = true) AS
SELECT
  id, slug, title, subtitle, category, short_description, description,
  poster_bucket, poster_path, poster_external_url, poster_alt,
  start_at, end_at, date_label, timezone, venue, eligibility,
  registration_url, is_featured, display_order, status, published_at
FROM public.datara_events
WHERE status = 'published'
   OR (
     status = 'scheduled'
     AND published_at IS NOT NULL
     AND published_at <= pg_catalog.now()
     AND poster_bucket IS DISTINCT FROM 'datara-private-staging'
   );

CREATE OR REPLACE VIEW public.datara_public_schedules
WITH (security_barrier = true) AS
SELECT
  s.id, s.event_id, s.title, s.description,
  s.start_at, s.end_at, s.time_label, s.timezone,
  s.venue, s.speaker_or_lead, s.display_order
FROM public.datara_schedules AS s
WHERE s.status = 'published'
  AND (
    s.event_id IS NULL
    OR EXISTS (SELECT 1 FROM public.datara_public_events AS e WHERE e.id = s.event_id)
  );

CREATE OR REPLACE VIEW public.datara_public_announcements
WITH (security_barrier = true) AS
SELECT
  a.id, a.event_id, a.title, a.slug, a.summary, a.body, a.category,
  a.media_bucket, a.media_path, a.media_alt,
  a.attachment_bucket, a.attachment_path, a.external_link,
  a.is_pinned, a.published_at, a.expires_at
FROM public.datara_announcements AS a
WHERE (
    a.status = 'published'
    OR (
      a.status = 'scheduled'
      AND a.published_at IS NOT NULL
      AND a.published_at <= pg_catalog.now()
      AND a.media_bucket IS DISTINCT FROM 'datara-private-staging'
      AND a.attachment_bucket IS DISTINCT FROM 'datara-private-staging'
    )
  )
  AND (a.expires_at IS NULL OR a.expires_at > pg_catalog.now())
  AND (
    a.event_id IS NULL
    OR EXISTS (SELECT 1 FROM public.datara_public_events AS e WHERE e.id = a.event_id)
  );

CREATE OR REPLACE VIEW public.datara_public_partners
WITH (security_barrier = true) AS
SELECT
  id, name, partner_type, tier,
  logo_bucket, logo_path, logo_external_url, logo_alt,
  website_url, description, display_order
FROM public.datara_partners
WHERE status = 'published';

CREATE OR REPLACE VIEW public.datara_public_gallery
WITH (security_barrier = true) AS
SELECT
  g.id, g.event_id, g.title, g.caption, g.alt_text, g.media_type,
  g.album_or_category, g.media_bucket, g.media_path, g.external_media_url,
  g.thumbnail_bucket, g.thumbnail_path, g.mime_type, g.file_size_bytes,
  g.width, g.height, g.duration_seconds, g.is_featured, g.display_order
FROM public.datara_gallery AS g
WHERE g.status = 'published'
  AND g.permission_confirmed = TRUE
  AND (
    g.event_id IS NULL
    OR EXISTS (SELECT 1 FROM public.datara_public_events AS e WHERE e.id = g.event_id)
  );

CREATE OR REPLACE VIEW public.datara_public_award_categories
WITH (security_barrier = true) AS
SELECT id, name, slug, description, badge_bucket, badge_path, display_order
FROM public.datara_award_categories
WHERE status = 'published';

CREATE OR REPLACE VIEW public.datara_public_awardees
WITH (security_barrier = true) AS
SELECT
  w.id, w.category_id, w.name, w.designation_or_role, w.organization,
  w.bio, w.achievement_summary, w.photo_bucket, w.photo_path, w.photo_alt,
  w.edition_year, w.display_order
FROM public.datara_awardees AS w
WHERE w.status = 'published'
  AND EXISTS (SELECT 1 FROM public.datara_public_award_categories AS c WHERE c.id = w.category_id);

CREATE OR REPLACE VIEW public.datara_public_artists
WITH (security_barrier = true) AS
SELECT
  a.id, a.event_id, a.name, a.stage_name, a.genre_or_role, a.bio,
  a.photo_bucket, a.photo_path, a.photo_alt,
  a.banner_bucket, a.banner_path,
  a.performance_start_at, a.performance_end_at, a.venue,
  a.social_links, a.is_headliner, a.display_order
FROM public.datara_artists AS a
WHERE a.status = 'published'
  AND (
    a.event_id IS NULL
    OR EXISTS (SELECT 1 FROM public.datara_public_events AS e WHERE e.id = a.event_id)
  );

ALTER VIEW public.datara_public_site_settings OWNER TO postgres;
ALTER VIEW public.datara_public_events OWNER TO postgres;
ALTER VIEW public.datara_public_schedules OWNER TO postgres;
ALTER VIEW public.datara_public_announcements OWNER TO postgres;
ALTER VIEW public.datara_public_partners OWNER TO postgres;
ALTER VIEW public.datara_public_gallery OWNER TO postgres;
ALTER VIEW public.datara_public_award_categories OWNER TO postgres;
ALTER VIEW public.datara_public_awardees OWNER TO postgres;
ALTER VIEW public.datara_public_artists OWNER TO postgres;

REVOKE ALL ON public.datara_public_site_settings, public.datara_public_events,
  public.datara_public_schedules, public.datara_public_announcements,
  public.datara_public_partners, public.datara_public_gallery,
  public.datara_public_award_categories, public.datara_public_awardees,
  public.datara_public_artists FROM PUBLIC, anon, authenticated, service_role;

GRANT SELECT ON public.datara_public_site_settings, public.datara_public_events,
  public.datara_public_schedules, public.datara_public_announcements,
  public.datara_public_partners, public.datara_public_gallery,
  public.datara_public_award_categories, public.datara_public_awardees,
  public.datara_public_artists TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 10. TWO-BUCKET STORAGE VALIDATION, SAFE CREATION & ZERO-LISTING RLS
-- Public retrieval uses standard object URLs (/object/public/datara-public-media/...)
-- without Supabase Image Transformations, keeping bucket enumeration disabled.
-- ----------------------------------------------------------------------------

DO $$
DECLARE
  v_expected_mimes CONSTANT TEXT[] := ARRAY[
    'image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'application/pdf'
  ];
  v_expected_limit CONSTANT BIGINT := 52428800;
  v_bucket RECORD;
BEGIN
  SELECT id, public, file_size_limit, allowed_mime_types
  INTO v_bucket
  FROM storage.buckets
  WHERE id = 'datara-public-media';

  IF NOT FOUND THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES ('datara-public-media', 'datara-public-media', TRUE, v_expected_limit, v_expected_mimes);
  ELSE
    IF v_bucket.public IS DISTINCT FROM TRUE
       OR v_bucket.file_size_limit IS DISTINCT FROM v_expected_limit
       OR NOT (COALESCE(v_bucket.allowed_mime_types, ARRAY[]::TEXT[]) @> v_expected_mimes
               AND v_expected_mimes @> COALESCE(v_bucket.allowed_mime_types, ARRAY[]::TEXT[])) THEN
      RAISE EXCEPTION 'Migration aborted: existing storage bucket "datara-public-media" has conflicting security/size/MIME settings.';
    END IF;
  END IF;

  SELECT id, public, file_size_limit, allowed_mime_types
  INTO v_bucket
  FROM storage.buckets
  WHERE id = 'datara-private-staging';

  IF NOT FOUND THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES ('datara-private-staging', 'datara-private-staging', FALSE, v_expected_limit, v_expected_mimes);
  ELSE
    IF v_bucket.public IS DISTINCT FROM FALSE
       OR v_bucket.file_size_limit IS DISTINCT FROM v_expected_limit
       OR NOT (COALESCE(v_bucket.allowed_mime_types, ARRAY[]::TEXT[]) @> v_expected_mimes
               AND v_expected_mimes @> COALESCE(v_bucket.allowed_mime_types, ARRAY[]::TEXT[])) THEN
      RAISE EXCEPTION 'Migration aborted: existing storage bucket "datara-private-staging" has conflicting privacy/size/MIME settings.';
    END IF;
  END IF;
END;
$$;

DROP POLICY IF EXISTS "Datara public media admin select" ON storage.objects;
DROP POLICY IF EXISTS "Datara staging admin select" ON storage.objects;

CREATE POLICY "Datara public media admin select" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'datara-public-media' AND public.is_datara_admin());

CREATE POLICY "Datara staging admin select" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'datara-private-staging' AND public.is_datara_admin());
