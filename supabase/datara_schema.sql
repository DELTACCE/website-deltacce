-- ============================================================================
-- DATARA '27 Complete Consolidated Database Schema Snapshot
-- Generated from local PostgreSQL schema (all 7 DATARA migrations applied:
--   20261211155930_datara_initial_schema.sql
--   20261212063245_datara_submit_enquiry_rpc.sql
--   20261213120500_datara_proshow_event_banners_and_details.sql
--   20261213194500_datara_technical_pre_events.sql
--   20261214213500_datara_event_builder.sql
--   20261214233000_datara_builder_custom_media.sql
--   20261215233500_datara_scope_builder_dirty_triggers.sql)
-- Schema-only snapshot: contains no database rows, Auth users, or secrets.
-- Preserves all existing DELTA tables, auth, policies, and buckets.
-- ============================================================================
--
-- PostgreSQL database dump
--


-- Dumped from database version 17.12
-- Dumped by pg_dump version 17.12

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA public;


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


--
-- Name: datara_claim_due_scheduled_announcements(uuid, integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.datara_claim_due_scheduled_announcements(p_claim_token uuid, p_lease_seconds integer DEFAULT 120, p_batch_limit integer DEFAULT 10) RETURNS TABLE(id uuid, status character varying, published_at timestamp with time zone, media_bucket character varying, media_path text, attachment_bucket character varying, attachment_path text, scheduler_claim_token uuid, scheduler_claimed_until timestamp with time zone)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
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


--
-- Name: datara_claim_due_scheduled_events(uuid, integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.datara_claim_due_scheduled_events(p_claim_token uuid, p_lease_seconds integer DEFAULT 120, p_batch_limit integer DEFAULT 10) RETURNS TABLE(id uuid, status character varying, published_at timestamp with time zone, poster_bucket character varying, poster_path text, scheduler_claim_token uuid, scheduler_claimed_until timestamp with time zone)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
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


--
-- Name: datara_current_role(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.datara_current_role() RETURNS text
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  SELECT da.role::TEXT
  FROM public.datara_admins AS da
  WHERE da.user_id = auth.uid()
    AND da.is_active = TRUE
  LIMIT 1;
$$;


--
-- Name: datara_guard_event_page_update(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.datara_guard_event_page_update() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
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


--
-- Name: datara_hydrate_snapshot_custom_media(text, uuid, uuid, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.datara_hydrate_snapshot_custom_media(p_section_type text, p_section_id uuid, p_item_section_id uuid, p_section_data jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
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


--
-- Name: datara_log_admin_action(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.datara_log_admin_action() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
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


--
-- Name: datara_mark_event_page_dirty_from_child(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.datara_mark_event_page_dirty_from_child() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_page_id UUID;
  v_item_id UUID;
BEGIN
  IF COALESCE(pg_catalog.current_setting('datara.publishing_page', TRUE), '') = 'on' THEN
    RETURN NULL;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF (pg_catalog.to_jsonb(NEW) - ARRAY['updated_by', 'updated_at', 'created_by', 'created_at'])
       IS NOT DISTINCT FROM
       (pg_catalog.to_jsonb(OLD) - ARRAY['updated_by', 'updated_at', 'created_by', 'created_at']) THEN
      RETURN NULL;
    END IF;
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


--
-- Name: datara_protect_last_super_admin(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.datara_protect_last_super_admin() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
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


--
-- Name: datara_publish_event_page(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.datara_publish_event_page(p_page_id uuid, p_summary text DEFAULT NULL::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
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


--
-- Name: datara_set_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.datara_set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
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


--
-- Name: datara_stamp_actor(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.datara_stamp_actor() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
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


--
-- Name: datara_submit_enquiry(text, text, text, text, text, text, text, text, text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.datara_submit_enquiry(p_enquiry_type text, p_name text, p_email text, p_phone text, p_organization_name text, p_subject text, p_sponsorship_interest text, p_message text, p_source_page text, p_client_ip_hash text, p_client_email_hash text) RETURNS TABLE(accepted boolean, rate_limited boolean, enquiry_id uuid, submitted_at timestamp with time zone)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
DECLARE
  c_ip_max CONSTANT INT := 5;
  c_ip_window_minutes CONSTANT INT := 15;
  c_email_max CONSTANT INT := 3;
  c_email_window_minutes CONSTANT INT := 60;

  v_now CONSTANT TIMESTAMPTZ := pg_catalog.now();
  v_enquiry_type TEXT;
  v_name TEXT;
  v_email TEXT;
  v_phone TEXT;
  v_organization_name TEXT;
  v_subject TEXT;
  v_sponsorship_interest TEXT;
  v_message TEXT;
  v_source_page TEXT;

  v_ip_lock_key BIGINT;
  v_email_lock_key BIGINT;
  v_lock_1 BIGINT;
  v_lock_2 BIGINT;

  v_ip_count INT := 0;
  v_email_count INT := 0;
  v_created_id UUID;
  v_created_at TIMESTAMPTZ;
BEGIN
  -- 1. Validate caller-supplied server HMAC fingerprints (never generated or echoed here)
  IF p_client_ip_hash IS NULL OR p_client_ip_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid request fingerprint.' USING ERRCODE = '22023';
  END IF;

  IF p_client_email_hash IS NULL OR p_client_email_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid email fingerprint.' USING ERRCODE = '22023';
  END IF;

  -- 2. Normalize and validate enquiry inputs against table constraints
  v_enquiry_type := pg_catalog.btrim(COALESCE(p_enquiry_type, ''));
  v_name := pg_catalog.btrim(COALESCE(p_name, ''));
  v_email := pg_catalog.lower(pg_catalog.btrim(COALESCE(p_email, '')));
  v_phone := NULLIF(pg_catalog.btrim(COALESCE(p_phone, '')), '');
  v_organization_name := NULLIF(pg_catalog.btrim(COALESCE(p_organization_name, '')), '');
  v_subject := NULLIF(pg_catalog.btrim(COALESCE(p_subject, '')), '');
  v_sponsorship_interest := NULLIF(pg_catalog.btrim(COALESCE(p_sponsorship_interest, '')), '');
  v_message := pg_catalog.btrim(COALESCE(p_message, ''));

  v_source_page := CASE
    WHEN pg_catalog.btrim(COALESCE(p_source_page, '')) IN ('/datara', '/datara/contact', '/datara/partners')
      THEN pg_catalog.btrim(p_source_page)
    ELSE NULL
  END;

  IF v_enquiry_type NOT IN ('contact', 'sponsorship') THEN
    RAISE EXCEPTION 'Invalid enquiry type.' USING ERRCODE = '22023';
  END IF;

  IF pg_catalog.char_length(v_name) < 2 OR pg_catalog.char_length(v_name) > 120 THEN
    RAISE EXCEPTION 'Name must be between 2 and 120 characters.' USING ERRCODE = '22023';
  END IF;

  IF pg_catalog.char_length(v_email) = 0
     OR pg_catalog.char_length(v_email) > 255
     OR v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'A valid email address (max 255 characters) is required.' USING ERRCODE = '22023';
  END IF;

  IF v_phone IS NOT NULL
     AND (pg_catalog.char_length(v_phone) < 7 OR pg_catalog.char_length(v_phone) > 30) THEN
    RAISE EXCEPTION 'Phone number must be between 7 and 30 characters when provided.' USING ERRCODE = '22023';
  END IF;

  IF v_subject IS NOT NULL AND pg_catalog.char_length(v_subject) > 200 THEN
    RAISE EXCEPTION 'Subject must not exceed 200 characters.' USING ERRCODE = '22023';
  END IF;

  IF v_organization_name IS NOT NULL AND pg_catalog.char_length(v_organization_name) > 200 THEN
    RAISE EXCEPTION 'Organization name must not exceed 200 characters.' USING ERRCODE = '22023';
  END IF;

  IF v_sponsorship_interest IS NOT NULL AND pg_catalog.char_length(v_sponsorship_interest) > 150 THEN
    RAISE EXCEPTION 'Sponsorship interest must not exceed 150 characters.' USING ERRCODE = '22023';
  END IF;

  IF v_enquiry_type = 'sponsorship'
     AND (v_organization_name IS NULL OR pg_catalog.char_length(v_organization_name) < 2) THEN
    RAISE EXCEPTION 'Organization name of at least 2 characters is required for sponsorship enquiries.' USING ERRCODE = '22023';
  END IF;

  IF pg_catalog.char_length(v_message) < 10 OR pg_catalog.char_length(v_message) > 4000 THEN
    RAISE EXCEPTION 'Message must be between 10 and 4000 characters.' USING ERRCODE = '22023';
  END IF;

  -- 3. Deterministic transaction-scoped advisory locks on IP & email hashes
  v_ip_lock_key := pg_catalog.hashtextextended('datara:enquiry:ip:' || p_client_ip_hash, 202702);
  v_email_lock_key := pg_catalog.hashtextextended('datara:enquiry:email:' || p_client_email_hash, 202702);

  v_lock_1 := LEAST(v_ip_lock_key, v_email_lock_key);
  v_lock_2 := GREATEST(v_ip_lock_key, v_email_lock_key);

  PERFORM pg_catalog.pg_advisory_xact_lock(v_lock_1);
  IF v_lock_2 <> v_lock_1 THEN
    PERFORM pg_catalog.pg_advisory_xact_lock(v_lock_2);
  END IF;

  -- 4. Atomic rate-limit checks using partial hash indexes
  SELECT pg_catalog.count(*)::INT
  INTO v_ip_count
  FROM public.datara_enquiries AS e
  WHERE e.client_ip_hash = p_client_ip_hash
    AND e.client_ip_hash IS NOT NULL
    AND e.created_at >= (v_now - pg_catalog.make_interval(mins => c_ip_window_minutes));

  IF v_ip_count >= c_ip_max THEN
    RETURN QUERY SELECT FALSE, TRUE, NULL::UUID, NULL::TIMESTAMPTZ;
    RETURN;
  END IF;

  SELECT pg_catalog.count(*)::INT
  INTO v_email_count
  FROM public.datara_enquiries AS e
  WHERE e.client_email_hash = p_client_email_hash
    AND e.client_email_hash IS NOT NULL
    AND e.created_at >= (v_now - pg_catalog.make_interval(mins => c_email_window_minutes));

  IF v_email_count >= c_email_max THEN
    RETURN QUERY SELECT FALSE, TRUE, NULL::UUID, NULL::TIMESTAMPTZ;
    RETURN;
  END IF;

  -- 5. Insert enquiry inside the same locked transaction with server-enforced status = 'new'
  INSERT INTO public.datara_enquiries AS e (
    enquiry_type,
    name,
    email,
    phone,
    organization_name,
    subject,
    sponsorship_interest,
    message,
    source_page,
    client_ip_hash,
    client_email_hash,
    status
  ) VALUES (
    v_enquiry_type,
    v_name,
    v_email,
    v_phone,
    v_organization_name,
    v_subject,
    v_sponsorship_interest,
    v_message,
    v_source_page,
    p_client_ip_hash,
    p_client_email_hash,
    'new'
  )
  RETURNING e.id, e.created_at
  INTO v_created_id, v_created_at;

  RETURN QUERY SELECT TRUE, FALSE, v_created_id, v_created_at;
END;
$_$;


--
-- Name: datara_sync_event_section_item_page_id(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.datara_sync_event_section_item_page_id() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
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


--
-- Name: datara_unpublish_event_page(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.datara_unpublish_event_page(p_page_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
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


--
-- Name: has_datara_role(text[]); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.has_datara_role(allowed_roles text[]) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  SELECT COALESCE(public.datara_current_role() = ANY(allowed_roles), FALSE);
$$;


--
-- Name: is_datara_admin(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_datara_admin() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  SELECT public.datara_current_role() IS NOT NULL;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: datara_admins; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.datara_admins (
    user_id uuid NOT NULL,
    email character varying(255) NOT NULL,
    full_name character varying(150) NOT NULL,
    role character varying(30) DEFAULT 'editor'::character varying NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_by uuid,
    updated_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT datara_admins_role_check CHECK (((role)::text = ANY ((ARRAY['super_admin'::character varying, 'admin'::character varying, 'editor'::character varying])::text[])))
);


--
-- Name: datara_announcements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.datara_announcements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    event_id uuid,
    title character varying(220) NOT NULL,
    slug character varying(150),
    summary text,
    body text NOT NULL,
    category character varying(40) DEFAULT 'general'::character varying NOT NULL,
    media_bucket character varying(60),
    media_path text,
    media_alt character varying(255),
    attachment_bucket character varying(60),
    attachment_path text,
    external_link text,
    is_pinned boolean DEFAULT false NOT NULL,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    published_at timestamp with time zone,
    expires_at timestamp with time zone,
    scheduler_claim_token uuid,
    scheduler_claimed_until timestamp with time zone,
    created_by uuid,
    updated_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_datara_ann_att_pair CHECK (((attachment_bucket IS NULL) = (attachment_path IS NULL))),
    CONSTRAINT chk_datara_ann_lease_pair CHECK (((scheduler_claim_token IS NULL) = (scheduler_claimed_until IS NULL))),
    CONSTRAINT chk_datara_ann_media_pair CHECK (((media_bucket IS NULL) = (media_path IS NULL))),
    CONSTRAINT chk_datara_ann_no_staging_when_published CHECK ((((status)::text <> 'published'::text) OR (((media_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text) AND ((attachment_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text)))),
    CONSTRAINT datara_announcements_attachment_bucket_check CHECK (((attachment_bucket IS NULL) OR ((attachment_bucket)::text = ANY ((ARRAY['datara-public-media'::character varying, 'datara-private-staging'::character varying])::text[])))),
    CONSTRAINT datara_announcements_category_check CHECK (((category)::text = ANY ((ARRAY['general'::character varying, 'schedule_update'::character varying, 'event_update'::character varying, 'registration'::character varying, 'important_notice'::character varying])::text[]))),
    CONSTRAINT datara_announcements_external_link_check CHECK (((external_link IS NULL) OR (external_link ~* '^https?://[^\s/$.?#].[^\s]*$'::text))),
    CONSTRAINT datara_announcements_media_bucket_check CHECK (((media_bucket IS NULL) OR ((media_bucket)::text = ANY ((ARRAY['datara-public-media'::character varying, 'datara-private-staging'::character varying])::text[])))),
    CONSTRAINT datara_announcements_status_check CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'unpublished'::character varying, 'scheduled'::character varying, 'archived'::character varying])::text[])))
);


--
-- Name: datara_artists; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.datara_artists (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    event_id uuid,
    name character varying(200) NOT NULL,
    stage_name character varying(200),
    genre_or_role character varying(150),
    bio text,
    photo_bucket character varying(60),
    photo_path text,
    photo_alt character varying(255),
    banner_bucket character varying(60),
    banner_path text,
    performance_start_at timestamp with time zone,
    performance_end_at timestamp with time zone,
    venue character varying(255),
    access_notes text,
    social_links jsonb DEFAULT '{}'::jsonb NOT NULL,
    is_headliner boolean DEFAULT true NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    created_by uuid,
    updated_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_datara_artist_banner_pair CHECK (((banner_bucket IS NULL) = (banner_path IS NULL))),
    CONSTRAINT chk_datara_artist_no_staging_when_published CHECK ((((status)::text <> 'published'::text) OR (((photo_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text) AND ((banner_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text)))),
    CONSTRAINT chk_datara_artist_photo_pair CHECK (((photo_bucket IS NULL) = (photo_path IS NULL))),
    CONSTRAINT chk_datara_artists_time_order CHECK (((performance_end_at IS NULL) OR (performance_start_at IS NULL) OR (performance_end_at >= performance_start_at))),
    CONSTRAINT datara_artists_banner_bucket_check CHECK (((banner_bucket IS NULL) OR ((banner_bucket)::text = ANY ((ARRAY['datara-public-media'::character varying, 'datara-private-staging'::character varying])::text[])))),
    CONSTRAINT datara_artists_photo_bucket_check CHECK (((photo_bucket IS NULL) OR ((photo_bucket)::text = ANY ((ARRAY['datara-public-media'::character varying, 'datara-private-staging'::character varying])::text[])))),
    CONSTRAINT datara_artists_social_links_check CHECK ((jsonb_typeof(social_links) = 'object'::text)),
    CONSTRAINT datara_artists_status_check CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'unpublished'::character varying, 'archived'::character varying])::text[])))
);


--
-- Name: datara_audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.datara_audit_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    actor_user_id uuid,
    actor_role character varying(30),
    action character varying(20) NOT NULL,
    table_name character varying(80) NOT NULL,
    record_id uuid,
    changed_fields jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT datara_audit_logs_action_check CHECK (((action)::text = ANY ((ARRAY['INSERT'::character varying, 'UPDATE'::character varying, 'DELETE'::character varying])::text[])))
);


--
-- Name: datara_award_categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.datara_award_categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(200) NOT NULL,
    slug character varying(120) NOT NULL,
    description text,
    badge_bucket character varying(60),
    badge_path text,
    display_order integer DEFAULT 0 NOT NULL,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    created_by uuid,
    updated_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_datara_award_cat_no_staging_when_published CHECK ((((status)::text <> 'published'::text) OR ((badge_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text))),
    CONSTRAINT chk_datara_award_cat_pair CHECK (((badge_bucket IS NULL) = (badge_path IS NULL))),
    CONSTRAINT datara_award_categories_badge_bucket_check CHECK (((badge_bucket IS NULL) OR ((badge_bucket)::text = ANY ((ARRAY['datara-public-media'::character varying, 'datara-private-staging'::character varying])::text[])))),
    CONSTRAINT datara_award_categories_slug_check CHECK (((slug)::text ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'::text)),
    CONSTRAINT datara_award_categories_status_check CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'unpublished'::character varying, 'archived'::character varying])::text[])))
);


--
-- Name: datara_awardees; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.datara_awardees (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    category_id uuid NOT NULL,
    name character varying(200) NOT NULL,
    designation_or_role character varying(200),
    organization character varying(200),
    bio text,
    achievement_summary text,
    photo_bucket character varying(60),
    photo_path text,
    photo_alt character varying(255),
    edition_year integer DEFAULT 2027 NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    created_by uuid,
    updated_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_datara_awardee_no_staging_when_published CHECK ((((status)::text <> 'published'::text) OR ((photo_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text))),
    CONSTRAINT chk_datara_awardee_pair CHECK (((photo_bucket IS NULL) = (photo_path IS NULL))),
    CONSTRAINT datara_awardees_photo_bucket_check CHECK (((photo_bucket IS NULL) OR ((photo_bucket)::text = ANY ((ARRAY['datara-public-media'::character varying, 'datara-private-staging'::character varying])::text[])))),
    CONSTRAINT datara_awardees_status_check CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'unpublished'::character varying, 'archived'::character varying])::text[])))
);


--
-- Name: datara_builder_custom_media; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.datara_builder_custom_media (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    page_id uuid NOT NULL,
    parent_scope character varying(30) NOT NULL,
    section_id uuid,
    item_section_id uuid,
    section_type character varying(60) NOT NULL,
    item_key character varying(120) NOT NULL,
    slot character varying(40) NOT NULL,
    media_bucket character varying(60),
    media_path text,
    media_external_url text,
    alt_text character varying(255),
    mime_type character varying(100),
    file_size_bytes bigint,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    created_by uuid,
    updated_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_datara_builder_custom_media_no_staging_when_published CHECK ((((status)::text <> 'published'::text) OR ((media_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text))),
    CONSTRAINT chk_datara_builder_custom_media_pair CHECK (((media_bucket IS NULL) = (media_path IS NULL))),
    CONSTRAINT chk_datara_builder_custom_media_parent CHECK (((((parent_scope)::text = 'event_section'::text) AND (section_id IS NOT NULL) AND (item_section_id IS NULL)) OR (((parent_scope)::text = 'event_item_section'::text) AND (item_section_id IS NOT NULL) AND (section_id IS NULL)))),
    CONSTRAINT chk_datara_builder_custom_media_slot_allowlist CHECK (((((section_type)::text = 'artists'::text) AND ((slot)::text = ANY ((ARRAY['photo'::character varying, 'banner'::character varying])::text[]))) OR (((section_type)::text = 'awards'::text) AND ((slot)::text = 'badge'::text)) OR (((section_type)::text = 'awardees'::text) AND ((slot)::text = 'photo'::text)) OR (((section_type)::text = 'gallery'::text) AND ((slot)::text = 'image'::text)) OR (((section_type)::text = 'image_carousel'::text) AND ((slot)::text = 'slide'::text)) OR (((section_type)::text = 'partner_grid'::text) AND ((slot)::text = 'logo'::text)))),
    CONSTRAINT datara_builder_custom_media_file_size_bytes_check CHECK (((file_size_bytes IS NULL) OR (file_size_bytes > 0))),
    CONSTRAINT datara_builder_custom_media_item_key_check CHECK ((char_length(btrim((item_key)::text)) >= 1)),
    CONSTRAINT datara_builder_custom_media_media_bucket_check CHECK (((media_bucket IS NULL) OR ((media_bucket)::text = ANY ((ARRAY['datara-public-media'::character varying, 'datara-private-staging'::character varying])::text[])))),
    CONSTRAINT datara_builder_custom_media_media_external_url_check CHECK (((media_external_url IS NULL) OR (media_external_url ~* '^https?://[^\s/$.?#].[^\s]*$'::text))),
    CONSTRAINT datara_builder_custom_media_parent_scope_check CHECK (((parent_scope)::text = ANY ((ARRAY['event_section'::character varying, 'event_item_section'::character varying])::text[]))),
    CONSTRAINT datara_builder_custom_media_section_type_check CHECK (((section_type)::text = ANY ((ARRAY['artists'::character varying, 'awards'::character varying, 'awardees'::character varying, 'gallery'::character varying, 'image_carousel'::character varying, 'partner_grid'::character varying])::text[]))),
    CONSTRAINT datara_builder_custom_media_status_check CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'unpublished'::character varying, 'archived'::character varying])::text[])))
);


--
-- Name: datara_enquiries; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.datara_enquiries (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    enquiry_type character varying(30) DEFAULT 'contact'::character varying NOT NULL,
    name character varying(120) NOT NULL,
    email character varying(255) NOT NULL,
    phone character varying(30),
    organization_name character varying(200),
    subject character varying(200),
    sponsorship_interest character varying(150),
    message text NOT NULL,
    source_page character varying(120),
    client_ip_hash character varying(64),
    client_email_hash character varying(64),
    status character varying(20) DEFAULT 'new'::character varying NOT NULL,
    admin_notes text,
    handled_by uuid,
    handled_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_datara_sponsorship_org CHECK ((((enquiry_type)::text <> 'sponsorship'::text) OR ((organization_name IS NOT NULL) AND (char_length(TRIM(BOTH FROM organization_name)) >= 2)))),
    CONSTRAINT datara_enquiries_email_check CHECK (((email)::text ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'::text)),
    CONSTRAINT datara_enquiries_enquiry_type_check CHECK (((enquiry_type)::text = ANY ((ARRAY['contact'::character varying, 'sponsorship'::character varying])::text[]))),
    CONSTRAINT datara_enquiries_message_check CHECK (((char_length(TRIM(BOTH FROM message)) >= 10) AND (char_length(TRIM(BOTH FROM message)) <= 4000))),
    CONSTRAINT datara_enquiries_name_check CHECK (((char_length(TRIM(BOTH FROM name)) >= 2) AND (char_length(TRIM(BOTH FROM name)) <= 120))),
    CONSTRAINT datara_enquiries_phone_check CHECK (((phone IS NULL) OR ((char_length(TRIM(BOTH FROM phone)) >= 7) AND (char_length(TRIM(BOTH FROM phone)) <= 30)))),
    CONSTRAINT datara_enquiries_status_check CHECK (((status)::text = ANY ((ARRAY['new'::character varying, 'in_review'::character varying, 'handled'::character varying, 'archived'::character varying])::text[])))
);


--
-- Name: datara_event_item_sections; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.datara_event_item_sections (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    item_id uuid NOT NULL,
    section_type character varying(60) NOT NULL,
    eyebrow character varying(160),
    heading character varying(255),
    subheading character varying(500),
    content text,
    media_bucket character varying(60),
    media_path text,
    media_external_url text,
    media_alt character varying(255),
    layout_config jsonb DEFAULT '{}'::jsonb NOT NULL,
    source_config jsonb DEFAULT '{}'::jsonb NOT NULL,
    section_data jsonb DEFAULT '{}'::jsonb NOT NULL,
    is_visible boolean DEFAULT true NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    created_by uuid,
    updated_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_datara_event_item_sections_media_pair CHECK (((media_bucket IS NULL) = (media_path IS NULL))),
    CONSTRAINT chk_datara_event_item_sections_no_staging_when_published CHECK ((((status)::text <> 'published'::text) OR ((media_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text))),
    CONSTRAINT datara_event_item_sections_layout_config_check CHECK ((jsonb_typeof(layout_config) = 'object'::text)),
    CONSTRAINT datara_event_item_sections_media_bucket_check CHECK (((media_bucket IS NULL) OR ((media_bucket)::text = ANY ((ARRAY['datara-public-media'::character varying, 'datara-private-staging'::character varying])::text[])))),
    CONSTRAINT datara_event_item_sections_media_external_url_check CHECK (((media_external_url IS NULL) OR (media_external_url ~* '^https?://[^\s/$.?#].[^\s]*$'::text))),
    CONSTRAINT datara_event_item_sections_section_data_check CHECK ((jsonb_typeof(section_data) = 'object'::text)),
    CONSTRAINT datara_event_item_sections_section_type_check CHECK (((section_type)::text ~ '^[a-z][a-z0-9_]{1,58}$'::text)),
    CONSTRAINT datara_event_item_sections_source_config_check CHECK ((jsonb_typeof(source_config) = 'object'::text)),
    CONSTRAINT datara_event_item_sections_status_check CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'unpublished'::character varying, 'archived'::character varying])::text[])))
);


--
-- Name: datara_event_page_revisions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.datara_event_page_revisions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    page_id uuid NOT NULL,
    revision_number integer NOT NULL,
    status character varying(20) DEFAULT 'published'::character varying NOT NULL,
    snapshot jsonb NOT NULL,
    summary text,
    published_at timestamp with time zone DEFAULT now() NOT NULL,
    published_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT datara_event_page_revisions_revision_number_check CHECK ((revision_number >= 1)),
    CONSTRAINT datara_event_page_revisions_snapshot_check CHECK (((jsonb_typeof(snapshot) = 'object'::text) AND ((snapshot)::text !~~ '%datara-private-staging%'::text))),
    CONSTRAINT datara_event_page_revisions_status_check CHECK (((status)::text = ANY ((ARRAY['published'::character varying, 'archived'::character varying])::text[])))
);


--
-- Name: datara_event_pages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.datara_event_pages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    event_id uuid NOT NULL,
    page_mode character varying(30) DEFAULT 'builder'::character varying NOT NULL,
    template_key character varying(60),
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    has_unpublished_changes boolean DEFAULT true NOT NULL,
    draft_version integer DEFAULT 1 NOT NULL,
    published_revision_id uuid,
    published_at timestamp with time zone,
    published_by uuid,
    settings jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_by uuid,
    updated_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT datara_event_pages_draft_version_check CHECK ((draft_version >= 1)),
    CONSTRAINT datara_event_pages_page_mode_check CHECK (((page_mode)::text = ANY ((ARRAY['legacy_custom'::character varying, 'builder'::character varying])::text[]))),
    CONSTRAINT datara_event_pages_settings_check CHECK ((jsonb_typeof(settings) = 'object'::text)),
    CONSTRAINT datara_event_pages_status_check CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'unpublished'::character varying])::text[]))),
    CONSTRAINT datara_event_pages_template_key_check CHECK (((template_key IS NULL) OR ((template_key)::text ~ '^[a-z][a-z0-9_]{1,58}$'::text)))
);


--
-- Name: datara_event_section_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.datara_event_section_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    page_id uuid NOT NULL,
    section_id uuid NOT NULL,
    card_type character varying(40) DEFAULT 'standard'::character varying NOT NULL,
    title character varying(200) NOT NULL,
    slug character varying(120),
    subtitle character varying(255),
    short_description text,
    full_description text,
    badge character varying(100),
    icon character varying(60),
    item_date date,
    start_time time without time zone,
    end_time time without time zone,
    timezone character varying(64) DEFAULT 'Asia/Kolkata'::character varying NOT NULL,
    venue character varying(255),
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    image_bucket character varying(60),
    image_path text,
    image_external_url text,
    image_alt character varying(255),
    landscape_banner_bucket character varying(60),
    landscape_banner_path text,
    landscape_banner_external_url text,
    landscape_banner_alt character varying(255),
    portrait_banner_bucket character varying(60),
    portrait_banner_path text,
    portrait_banner_external_url text,
    portrait_banner_alt character varying(255),
    action_type character varying(30) DEFAULT 'none'::character varying NOT NULL,
    action_label character varying(100),
    action_url text,
    action_target_section_id uuid,
    detail_page_enabled boolean DEFAULT false NOT NULL,
    detail_settings jsonb DEFAULT '{}'::jsonb NOT NULL,
    is_visible boolean DEFAULT true NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    source_type character varying(40),
    source_id uuid,
    created_by uuid,
    updated_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_datara_event_items_detail_slug_required CHECK (((NOT detail_page_enabled) OR ((slug IS NOT NULL) AND (char_length(btrim((slug)::text)) >= 1)))),
    CONSTRAINT chk_datara_event_items_image_pair CHECK (((image_bucket IS NULL) = (image_path IS NULL))),
    CONSTRAINT chk_datara_event_items_landscape_pair CHECK (((landscape_banner_bucket IS NULL) = (landscape_banner_path IS NULL))),
    CONSTRAINT chk_datara_event_items_no_staging_when_published CHECK ((((status)::text <> 'published'::text) OR (((image_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text) AND ((landscape_banner_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text) AND ((portrait_banner_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text)))),
    CONSTRAINT chk_datara_event_items_portrait_pair CHECK (((portrait_banner_bucket IS NULL) = (portrait_banner_path IS NULL))),
    CONSTRAINT chk_datara_event_items_time_order CHECK (((end_time IS NULL) OR (start_time IS NULL) OR (end_time >= start_time))),
    CONSTRAINT datara_event_section_items_action_type_check CHECK (((action_type)::text = ANY ((ARRAY['none'::character varying, 'external_url'::character varying, 'section_link'::character varying, 'detail_page'::character varying, 'registration_url'::character varying])::text[]))),
    CONSTRAINT datara_event_section_items_action_url_check CHECK (((action_url IS NULL) OR (action_url ~* '^https?://[^\s/$.?#].[^\s]*$'::text))),
    CONSTRAINT datara_event_section_items_card_type_check CHECK (((card_type)::text ~ '^[a-z][a-z0-9_]{1,38}$'::text)),
    CONSTRAINT datara_event_section_items_detail_settings_check CHECK ((jsonb_typeof(detail_settings) = 'object'::text)),
    CONSTRAINT datara_event_section_items_image_bucket_check CHECK (((image_bucket IS NULL) OR ((image_bucket)::text = ANY ((ARRAY['datara-public-media'::character varying, 'datara-private-staging'::character varying])::text[])))),
    CONSTRAINT datara_event_section_items_image_external_url_check CHECK (((image_external_url IS NULL) OR (image_external_url ~* '^https?://[^\s/$.?#].[^\s]*$'::text))),
    CONSTRAINT datara_event_section_items_landscape_banner_bucket_check CHECK (((landscape_banner_bucket IS NULL) OR ((landscape_banner_bucket)::text = ANY ((ARRAY['datara-public-media'::character varying, 'datara-private-staging'::character varying])::text[])))),
    CONSTRAINT datara_event_section_items_landscape_banner_external_url_check CHECK (((landscape_banner_external_url IS NULL) OR (landscape_banner_external_url ~* '^https?://[^\s/$.?#].[^\s]*$'::text))),
    CONSTRAINT datara_event_section_items_metadata_check CHECK ((jsonb_typeof(metadata) = 'object'::text)),
    CONSTRAINT datara_event_section_items_portrait_banner_bucket_check CHECK (((portrait_banner_bucket IS NULL) OR ((portrait_banner_bucket)::text = ANY ((ARRAY['datara-public-media'::character varying, 'datara-private-staging'::character varying])::text[])))),
    CONSTRAINT datara_event_section_items_portrait_banner_external_url_check CHECK (((portrait_banner_external_url IS NULL) OR (portrait_banner_external_url ~* '^https?://[^\s/$.?#].[^\s]*$'::text))),
    CONSTRAINT datara_event_section_items_slug_check CHECK (((slug IS NULL) OR ((slug)::text ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'::text))),
    CONSTRAINT datara_event_section_items_status_check CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'unpublished'::character varying, 'archived'::character varying])::text[]))),
    CONSTRAINT datara_event_section_items_title_check CHECK ((char_length(btrim((title)::text)) >= 1))
);


--
-- Name: datara_event_sections; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.datara_event_sections (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    page_id uuid NOT NULL,
    section_type character varying(60) NOT NULL,
    eyebrow character varying(160),
    heading character varying(255),
    subheading character varying(500),
    content text,
    media_bucket character varying(60),
    media_path text,
    media_external_url text,
    media_alt character varying(255),
    landscape_banner_bucket character varying(60),
    landscape_banner_path text,
    landscape_banner_external_url text,
    landscape_banner_alt character varying(255),
    portrait_banner_bucket character varying(60),
    portrait_banner_path text,
    portrait_banner_external_url text,
    portrait_banner_alt character varying(255),
    layout_config jsonb DEFAULT '{}'::jsonb NOT NULL,
    source_config jsonb DEFAULT '{}'::jsonb NOT NULL,
    section_data jsonb DEFAULT '{}'::jsonb NOT NULL,
    is_visible boolean DEFAULT true NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    created_by uuid,
    updated_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_datara_event_sections_landscape_pair CHECK (((landscape_banner_bucket IS NULL) = (landscape_banner_path IS NULL))),
    CONSTRAINT chk_datara_event_sections_media_pair CHECK (((media_bucket IS NULL) = (media_path IS NULL))),
    CONSTRAINT chk_datara_event_sections_no_staging_when_published CHECK ((((status)::text <> 'published'::text) OR (((media_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text) AND ((landscape_banner_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text) AND ((portrait_banner_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text)))),
    CONSTRAINT chk_datara_event_sections_portrait_pair CHECK (((portrait_banner_bucket IS NULL) = (portrait_banner_path IS NULL))),
    CONSTRAINT datara_event_sections_landscape_banner_bucket_check CHECK (((landscape_banner_bucket IS NULL) OR ((landscape_banner_bucket)::text = ANY ((ARRAY['datara-public-media'::character varying, 'datara-private-staging'::character varying])::text[])))),
    CONSTRAINT datara_event_sections_landscape_banner_external_url_check CHECK (((landscape_banner_external_url IS NULL) OR (landscape_banner_external_url ~* '^https?://[^\s/$.?#].[^\s]*$'::text))),
    CONSTRAINT datara_event_sections_layout_config_check CHECK ((jsonb_typeof(layout_config) = 'object'::text)),
    CONSTRAINT datara_event_sections_media_bucket_check CHECK (((media_bucket IS NULL) OR ((media_bucket)::text = ANY ((ARRAY['datara-public-media'::character varying, 'datara-private-staging'::character varying])::text[])))),
    CONSTRAINT datara_event_sections_media_external_url_check CHECK (((media_external_url IS NULL) OR (media_external_url ~* '^https?://[^\s/$.?#].[^\s]*$'::text))),
    CONSTRAINT datara_event_sections_portrait_banner_bucket_check CHECK (((portrait_banner_bucket IS NULL) OR ((portrait_banner_bucket)::text = ANY ((ARRAY['datara-public-media'::character varying, 'datara-private-staging'::character varying])::text[])))),
    CONSTRAINT datara_event_sections_portrait_banner_external_url_check CHECK (((portrait_banner_external_url IS NULL) OR (portrait_banner_external_url ~* '^https?://[^\s/$.?#].[^\s]*$'::text))),
    CONSTRAINT datara_event_sections_section_data_check CHECK ((jsonb_typeof(section_data) = 'object'::text)),
    CONSTRAINT datara_event_sections_section_type_check CHECK (((section_type)::text ~ '^[a-z][a-z0-9_]{1,58}$'::text)),
    CONSTRAINT datara_event_sections_source_config_check CHECK ((jsonb_typeof(source_config) = 'object'::text)),
    CONSTRAINT datara_event_sections_status_check CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'unpublished'::character varying, 'archived'::character varying])::text[])))
);


--
-- Name: datara_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.datara_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug character varying(120) NOT NULL,
    title character varying(200) NOT NULL,
    subtitle character varying(255),
    category character varying(40) DEFAULT 'general'::character varying NOT NULL,
    short_description text,
    description text,
    poster_bucket character varying(60),
    poster_path text,
    poster_external_url text,
    poster_alt character varying(255),
    start_at timestamp with time zone,
    end_at timestamp with time zone,
    date_label character varying(120),
    timezone character varying(64) DEFAULT 'Asia/Kolkata'::character varying NOT NULL,
    venue character varying(255),
    eligibility character varying(255),
    registration_url text,
    is_featured boolean DEFAULT false NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    published_at timestamp with time zone,
    scheduler_claim_token uuid,
    scheduler_claimed_until timestamp with time zone,
    created_by uuid,
    updated_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    additional_details text,
    landscape_banner_bucket character varying(60),
    landscape_banner_path text,
    landscape_banner_external_url text,
    landscape_banner_alt character varying(255),
    portrait_banner_bucket character varying(60),
    portrait_banner_path text,
    portrait_banner_external_url text,
    portrait_banner_alt character varying(255),
    CONSTRAINT chk_datara_events_landscape_banner_pair CHECK (((landscape_banner_bucket IS NULL) = (landscape_banner_path IS NULL))),
    CONSTRAINT chk_datara_events_landscape_no_staging_when_published CHECK ((((status)::text <> 'published'::text) OR ((landscape_banner_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text))),
    CONSTRAINT chk_datara_events_lease_pair CHECK (((scheduler_claim_token IS NULL) = (scheduler_claimed_until IS NULL))),
    CONSTRAINT chk_datara_events_media_pair CHECK (((poster_bucket IS NULL) = (poster_path IS NULL))),
    CONSTRAINT chk_datara_events_no_staging_when_published CHECK ((((status)::text <> 'published'::text) OR ((poster_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text))),
    CONSTRAINT chk_datara_events_portrait_banner_pair CHECK (((portrait_banner_bucket IS NULL) = (portrait_banner_path IS NULL))),
    CONSTRAINT chk_datara_events_portrait_no_staging_when_published CHECK ((((status)::text <> 'published'::text) OR ((portrait_banner_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text))),
    CONSTRAINT chk_datara_events_time_order CHECK (((end_at IS NULL) OR (start_at IS NULL) OR (end_at >= start_at))),
    CONSTRAINT datara_events_category_check CHECK (((category)::text = ANY ((ARRAY['main_event'::character varying, 'award_ceremony'::character varying, 'entertainment'::character varying, 'pre_event'::character varying, 'general'::character varying])::text[]))),
    CONSTRAINT datara_events_landscape_banner_bucket_check CHECK (((landscape_banner_bucket IS NULL) OR ((landscape_banner_bucket)::text = ANY ((ARRAY['datara-public-media'::character varying, 'datara-private-staging'::character varying])::text[])))),
    CONSTRAINT datara_events_landscape_banner_external_url_check CHECK (((landscape_banner_external_url IS NULL) OR (landscape_banner_external_url ~* '^https?://[^\s/$.?#].[^\s]*$'::text))),
    CONSTRAINT datara_events_portrait_banner_bucket_check CHECK (((portrait_banner_bucket IS NULL) OR ((portrait_banner_bucket)::text = ANY ((ARRAY['datara-public-media'::character varying, 'datara-private-staging'::character varying])::text[])))),
    CONSTRAINT datara_events_portrait_banner_external_url_check CHECK (((portrait_banner_external_url IS NULL) OR (portrait_banner_external_url ~* '^https?://[^\s/$.?#].[^\s]*$'::text))),
    CONSTRAINT datara_events_poster_bucket_check CHECK (((poster_bucket IS NULL) OR ((poster_bucket)::text = ANY ((ARRAY['datara-public-media'::character varying, 'datara-private-staging'::character varying])::text[])))),
    CONSTRAINT datara_events_poster_external_url_check CHECK (((poster_external_url IS NULL) OR (poster_external_url ~* '^https?://[^\s/$.?#].[^\s]*$'::text))),
    CONSTRAINT datara_events_registration_url_check CHECK (((registration_url IS NULL) OR (registration_url ~* '^https?://[^\s/$.?#].[^\s]*$'::text))),
    CONSTRAINT datara_events_slug_check CHECK (((slug)::text ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'::text)),
    CONSTRAINT datara_events_status_check CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'unpublished'::character varying, 'scheduled'::character varying, 'archived'::character varying])::text[])))
);


--
-- Name: datara_gallery; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.datara_gallery (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    event_id uuid,
    title character varying(200) NOT NULL,
    caption text,
    alt_text character varying(255) NOT NULL,
    media_type character varying(15) DEFAULT 'image'::character varying NOT NULL,
    album_or_category character varying(100) DEFAULT 'general'::character varying NOT NULL,
    media_bucket character varying(60),
    media_path text,
    external_media_url text,
    thumbnail_bucket character varying(60),
    thumbnail_path text,
    mime_type character varying(100),
    file_size_bytes bigint,
    width integer,
    height integer,
    duration_seconds integer,
    permission_confirmed boolean DEFAULT false NOT NULL,
    is_featured boolean DEFAULT false NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    created_by uuid,
    updated_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_datara_gallery_media_pair CHECK (((media_bucket IS NULL) = (media_path IS NULL))),
    CONSTRAINT chk_datara_gallery_media_source CHECK ((((media_bucket IS NOT NULL) AND (media_path IS NOT NULL)) OR (external_media_url IS NOT NULL))),
    CONSTRAINT chk_datara_gallery_no_staging_when_published CHECK ((((status)::text <> 'published'::text) OR (((media_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text) AND ((thumbnail_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text)))),
    CONSTRAINT chk_datara_gallery_thumb_pair CHECK (((thumbnail_bucket IS NULL) = (thumbnail_path IS NULL))),
    CONSTRAINT datara_gallery_duration_seconds_check CHECK (((duration_seconds IS NULL) OR (duration_seconds >= 0))),
    CONSTRAINT datara_gallery_external_media_url_check CHECK (((external_media_url IS NULL) OR (external_media_url ~* '^https?://[^\s/$.?#].[^\s]*$'::text))),
    CONSTRAINT datara_gallery_file_size_bytes_check CHECK (((file_size_bytes IS NULL) OR (file_size_bytes >= 0))),
    CONSTRAINT datara_gallery_height_check CHECK (((height IS NULL) OR (height > 0))),
    CONSTRAINT datara_gallery_media_bucket_check CHECK (((media_bucket IS NULL) OR ((media_bucket)::text = ANY ((ARRAY['datara-public-media'::character varying, 'datara-private-staging'::character varying])::text[])))),
    CONSTRAINT datara_gallery_media_type_check CHECK (((media_type)::text = ANY ((ARRAY['image'::character varying, 'video'::character varying])::text[]))),
    CONSTRAINT datara_gallery_status_check CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'unpublished'::character varying, 'archived'::character varying])::text[]))),
    CONSTRAINT datara_gallery_thumbnail_bucket_check CHECK (((thumbnail_bucket IS NULL) OR ((thumbnail_bucket)::text = ANY ((ARRAY['datara-public-media'::character varying, 'datara-private-staging'::character varying])::text[])))),
    CONSTRAINT datara_gallery_width_check CHECK (((width IS NULL) OR (width > 0)))
);


--
-- Name: datara_partners; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.datara_partners (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(200) NOT NULL,
    partner_type character varying(40) DEFAULT 'partner'::character varying NOT NULL,
    tier character varying(100),
    logo_bucket character varying(60),
    logo_path text,
    logo_external_url text,
    logo_alt character varying(255),
    website_url text,
    description text,
    display_order integer DEFAULT 0 NOT NULL,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    created_by uuid,
    updated_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_datara_partners_logo_pair CHECK (((logo_bucket IS NULL) = (logo_path IS NULL))),
    CONSTRAINT chk_datara_partners_no_staging_when_published CHECK ((((status)::text <> 'published'::text) OR ((logo_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text))),
    CONSTRAINT datara_partners_logo_bucket_check CHECK (((logo_bucket IS NULL) OR ((logo_bucket)::text = ANY ((ARRAY['datara-public-media'::character varying, 'datara-private-staging'::character varying])::text[])))),
    CONSTRAINT datara_partners_logo_external_url_check CHECK (((logo_external_url IS NULL) OR (logo_external_url ~* '^https?://[^\s/$.?#].[^\s]*$'::text))),
    CONSTRAINT datara_partners_partner_type_check CHECK (((partner_type)::text = ANY ((ARRAY['sponsor'::character varying, 'partner'::character varying, 'institutional'::character varying, 'community'::character varying, 'media'::character varying])::text[]))),
    CONSTRAINT datara_partners_status_check CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'unpublished'::character varying, 'archived'::character varying])::text[]))),
    CONSTRAINT datara_partners_website_url_check CHECK (((website_url IS NULL) OR (website_url ~* '^https?://[^\s/$.?#].[^\s]*$'::text)))
);


--
-- Name: datara_public_events; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.datara_public_events WITH (security_barrier='true') AS
 SELECT id,
    slug,
    title,
    subtitle,
    category,
    short_description,
    description,
    poster_bucket,
    poster_path,
    poster_external_url,
    poster_alt,
    start_at,
    end_at,
    date_label,
    timezone,
    venue,
    eligibility,
    registration_url,
    is_featured,
    display_order,
    status,
    published_at,
    additional_details,
    landscape_banner_bucket,
    landscape_banner_path,
    landscape_banner_external_url,
    landscape_banner_alt,
    portrait_banner_bucket,
    portrait_banner_path,
    portrait_banner_external_url,
    portrait_banner_alt
   FROM public.datara_events
  WHERE (((status)::text = 'published'::text) OR (((status)::text = 'scheduled'::text) AND (published_at IS NOT NULL) AND (published_at <= now()) AND ((poster_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text) AND ((landscape_banner_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text) AND ((portrait_banner_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text)));


--
-- Name: datara_public_announcements; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.datara_public_announcements WITH (security_barrier='true') AS
 SELECT id,
    event_id,
    title,
    slug,
    summary,
    body,
    category,
    media_bucket,
    media_path,
    media_alt,
    attachment_bucket,
    attachment_path,
    external_link,
    is_pinned,
    published_at,
    expires_at
   FROM public.datara_announcements a
  WHERE ((((status)::text = 'published'::text) OR (((status)::text = 'scheduled'::text) AND (published_at IS NOT NULL) AND (published_at <= now()) AND ((media_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text) AND ((attachment_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text))) AND ((expires_at IS NULL) OR (expires_at > now())) AND ((event_id IS NULL) OR (EXISTS ( SELECT 1
           FROM public.datara_public_events e
          WHERE (e.id = a.event_id)))));


--
-- Name: datara_public_artists; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.datara_public_artists WITH (security_barrier='true') AS
 SELECT id,
    event_id,
    name,
    stage_name,
    genre_or_role,
    bio,
    photo_bucket,
    photo_path,
    photo_alt,
    banner_bucket,
    banner_path,
    performance_start_at,
    performance_end_at,
    venue,
    social_links,
    is_headliner,
    display_order
   FROM public.datara_artists a
  WHERE (((status)::text = 'published'::text) AND ((event_id IS NULL) OR (EXISTS ( SELECT 1
           FROM public.datara_public_events e
          WHERE (e.id = a.event_id)))));


--
-- Name: datara_public_award_categories; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.datara_public_award_categories WITH (security_barrier='true') AS
 SELECT id,
    name,
    slug,
    description,
    badge_bucket,
    badge_path,
    display_order
   FROM public.datara_award_categories
  WHERE ((status)::text = 'published'::text);


--
-- Name: datara_public_awardees; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.datara_public_awardees WITH (security_barrier='true') AS
 SELECT id,
    category_id,
    name,
    designation_or_role,
    organization,
    bio,
    achievement_summary,
    photo_bucket,
    photo_path,
    photo_alt,
    edition_year,
    display_order
   FROM public.datara_awardees w
  WHERE (((status)::text = 'published'::text) AND (EXISTS ( SELECT 1
           FROM public.datara_public_award_categories c
          WHERE (c.id = w.category_id))));


--
-- Name: datara_public_event_pages; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.datara_public_event_pages WITH (security_barrier='true') AS
 SELECT p.id AS page_id,
    p.event_id,
    e.slug AS event_slug,
    e.title AS event_title,
    p.template_key,
    r.id AS revision_id,
    r.revision_number,
    p.published_at,
    r.snapshot
   FROM ((public.datara_event_pages p
     JOIN public.datara_public_events e ON ((e.id = p.event_id)))
     JOIN public.datara_event_page_revisions r ON (((r.id = p.published_revision_id) AND (r.page_id = p.id))))
  WHERE (((p.status)::text = 'published'::text) AND ((p.page_mode)::text = 'builder'::text) AND ((r.snapshot)::text !~~ '%datara-private-staging%'::text));


--
-- Name: datara_public_gallery; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.datara_public_gallery WITH (security_barrier='true') AS
 SELECT id,
    event_id,
    title,
    caption,
    alt_text,
    media_type,
    album_or_category,
    media_bucket,
    media_path,
    external_media_url,
    thumbnail_bucket,
    thumbnail_path,
    mime_type,
    file_size_bytes,
    width,
    height,
    duration_seconds,
    is_featured,
    display_order
   FROM public.datara_gallery g
  WHERE (((status)::text = 'published'::text) AND (permission_confirmed = true) AND ((event_id IS NULL) OR (EXISTS ( SELECT 1
           FROM public.datara_public_events e
          WHERE (e.id = g.event_id)))));


--
-- Name: datara_public_partners; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.datara_public_partners WITH (security_barrier='true') AS
 SELECT id,
    name,
    partner_type,
    tier,
    logo_bucket,
    logo_path,
    logo_external_url,
    logo_alt,
    website_url,
    description,
    display_order
   FROM public.datara_partners
  WHERE ((status)::text = 'published'::text);


--
-- Name: datara_schedules; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.datara_schedules (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    event_id uuid,
    title character varying(200) NOT NULL,
    description text,
    start_at timestamp with time zone,
    end_at timestamp with time zone,
    time_label character varying(120),
    timezone character varying(64) DEFAULT 'Asia/Kolkata'::character varying NOT NULL,
    venue character varying(255),
    speaker_or_lead character varying(200),
    display_order integer DEFAULT 0 NOT NULL,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    created_by uuid,
    updated_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_datara_schedules_time_order CHECK (((end_at IS NULL) OR (start_at IS NULL) OR (end_at >= start_at))),
    CONSTRAINT datara_schedules_status_check CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'unpublished'::character varying, 'archived'::character varying])::text[])))
);


--
-- Name: datara_public_schedules; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.datara_public_schedules WITH (security_barrier='true') AS
 SELECT id,
    event_id,
    title,
    description,
    start_at,
    end_at,
    time_label,
    timezone,
    venue,
    speaker_or_lead,
    display_order
   FROM public.datara_schedules s
  WHERE (((status)::text = 'published'::text) AND ((event_id IS NULL) OR (EXISTS ( SELECT 1
           FROM public.datara_public_events e
          WHERE (e.id = s.event_id)))));


--
-- Name: datara_site_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.datara_site_settings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    setting_key character varying(100) NOT NULL,
    setting_value jsonb NOT NULL,
    description text,
    is_public boolean DEFAULT false NOT NULL,
    created_by uuid,
    updated_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT datara_site_settings_setting_key_check CHECK (((setting_key)::text ~ '^[a-z0-9]+(?:_[a-z0-9]+)*$'::text))
);


--
-- Name: datara_public_site_settings; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.datara_public_site_settings WITH (security_barrier='true') AS
 SELECT setting_key,
    setting_value,
    description
   FROM public.datara_site_settings
  WHERE (is_public = true);


--
-- Name: datara_technical_pre_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.datara_technical_pre_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    parent_event_id uuid NOT NULL,
    title character varying(200) NOT NULL,
    slug character varying(120) NOT NULL,
    competition_type character varying(100),
    short_description text,
    description text,
    poster_bucket character varying(60),
    poster_path text,
    poster_external_url text,
    poster_alt character varying(255),
    landscape_banner_bucket character varying(60),
    landscape_banner_path text,
    landscape_banner_external_url text,
    landscape_banner_alt character varying(255),
    portrait_banner_bucket character varying(60),
    portrait_banner_path text,
    portrait_banner_external_url text,
    portrait_banner_alt character varying(255),
    competition_date date,
    start_time time without time zone,
    end_time time without time zone,
    timezone character varying(64) DEFAULT 'Asia/Kolkata'::character varying NOT NULL,
    venue character varying(255),
    eligibility character varying(255),
    max_team_size integer,
    rules_and_guidelines text,
    participation_instructions text,
    highlights text,
    prize_info text,
    additional_details text,
    registration_enabled boolean DEFAULT false NOT NULL,
    registration_url text,
    registration_deadline timestamp with time zone,
    registration_instructions text,
    coordinator_name character varying(150),
    coordinator_email character varying(255),
    coordinator_phone character varying(30),
    display_order integer DEFAULT 0 NOT NULL,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    created_by uuid,
    updated_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_datara_tech_pre_events_landscape_pair CHECK (((landscape_banner_bucket IS NULL) = (landscape_banner_path IS NULL))),
    CONSTRAINT chk_datara_tech_pre_events_no_staging_when_published CHECK ((((status)::text <> 'published'::text) OR (((poster_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text) AND ((landscape_banner_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text) AND ((portrait_banner_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text)))),
    CONSTRAINT chk_datara_tech_pre_events_portrait_pair CHECK (((portrait_banner_bucket IS NULL) = (portrait_banner_path IS NULL))),
    CONSTRAINT chk_datara_tech_pre_events_poster_pair CHECK (((poster_bucket IS NULL) = (poster_path IS NULL))),
    CONSTRAINT chk_datara_tech_pre_events_time_order CHECK (((end_time IS NULL) OR (start_time IS NULL) OR (end_time >= start_time))),
    CONSTRAINT datara_technical_pre_events_coordinator_email_check CHECK (((coordinator_email IS NULL) OR ((coordinator_email)::text ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'::text))),
    CONSTRAINT datara_technical_pre_events_coordinator_phone_check CHECK (((coordinator_phone IS NULL) OR ((char_length(btrim((coordinator_phone)::text)) >= 7) AND (char_length(btrim((coordinator_phone)::text)) <= 30)))),
    CONSTRAINT datara_technical_pre_events_landscape_banner_bucket_check CHECK (((landscape_banner_bucket IS NULL) OR ((landscape_banner_bucket)::text = ANY ((ARRAY['datara-public-media'::character varying, 'datara-private-staging'::character varying])::text[])))),
    CONSTRAINT datara_technical_pre_events_landscape_banner_external_url_check CHECK (((landscape_banner_external_url IS NULL) OR (landscape_banner_external_url ~* '^https?://[^\s/$.?#].[^\s]*$'::text))),
    CONSTRAINT datara_technical_pre_events_max_team_size_check CHECK (((max_team_size IS NULL) OR ((max_team_size >= 1) AND (max_team_size <= 50)))),
    CONSTRAINT datara_technical_pre_events_portrait_banner_bucket_check CHECK (((portrait_banner_bucket IS NULL) OR ((portrait_banner_bucket)::text = ANY ((ARRAY['datara-public-media'::character varying, 'datara-private-staging'::character varying])::text[])))),
    CONSTRAINT datara_technical_pre_events_portrait_banner_external_url_check CHECK (((portrait_banner_external_url IS NULL) OR (portrait_banner_external_url ~* '^https?://[^\s/$.?#].[^\s]*$'::text))),
    CONSTRAINT datara_technical_pre_events_poster_bucket_check CHECK (((poster_bucket IS NULL) OR ((poster_bucket)::text = ANY ((ARRAY['datara-public-media'::character varying, 'datara-private-staging'::character varying])::text[])))),
    CONSTRAINT datara_technical_pre_events_poster_external_url_check CHECK (((poster_external_url IS NULL) OR (poster_external_url ~* '^https?://[^\s/$.?#].[^\s]*$'::text))),
    CONSTRAINT datara_technical_pre_events_registration_url_check CHECK (((registration_url IS NULL) OR (registration_url ~* '^https?://[^\s/$.?#].[^\s]*$'::text))),
    CONSTRAINT datara_technical_pre_events_slug_check CHECK (((slug)::text ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'::text)),
    CONSTRAINT datara_technical_pre_events_status_check CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'unpublished'::character varying, 'archived'::character varying])::text[]))),
    CONSTRAINT datara_technical_pre_events_title_check CHECK ((char_length(btrim((title)::text)) >= 2))
);


--
-- Name: datara_public_technical_pre_events; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.datara_public_technical_pre_events WITH (security_barrier='true') AS
 SELECT id,
    parent_event_id,
    title,
    slug,
    competition_type,
    short_description,
    description,
    poster_bucket,
    poster_path,
    poster_external_url,
    poster_alt,
    landscape_banner_bucket,
    landscape_banner_path,
    landscape_banner_external_url,
    landscape_banner_alt,
    portrait_banner_bucket,
    portrait_banner_path,
    portrait_banner_external_url,
    portrait_banner_alt,
    competition_date,
    start_time,
    end_time,
    timezone,
    venue,
    eligibility,
    max_team_size,
    rules_and_guidelines,
    participation_instructions,
    highlights,
    prize_info,
    additional_details,
    registration_enabled,
    registration_url,
    registration_deadline,
    registration_instructions,
    coordinator_name,
    coordinator_email,
    coordinator_phone,
    display_order
   FROM public.datara_technical_pre_events c
  WHERE (((status)::text = 'published'::text) AND ((poster_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text) AND ((landscape_banner_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text) AND ((portrait_banner_bucket)::text IS DISTINCT FROM 'datara-private-staging'::text) AND (EXISTS ( SELECT 1
           FROM public.datara_public_events e
          WHERE (e.id = c.parent_event_id))));


--
-- Name: datara_admins datara_admins_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_admins
    ADD CONSTRAINT datara_admins_email_key UNIQUE (email);


--
-- Name: datara_admins datara_admins_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_admins
    ADD CONSTRAINT datara_admins_pkey PRIMARY KEY (user_id);


--
-- Name: datara_announcements datara_announcements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_announcements
    ADD CONSTRAINT datara_announcements_pkey PRIMARY KEY (id);


--
-- Name: datara_announcements datara_announcements_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_announcements
    ADD CONSTRAINT datara_announcements_slug_key UNIQUE (slug);


--
-- Name: datara_artists datara_artists_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_artists
    ADD CONSTRAINT datara_artists_pkey PRIMARY KEY (id);


--
-- Name: datara_audit_logs datara_audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_audit_logs
    ADD CONSTRAINT datara_audit_logs_pkey PRIMARY KEY (id);


--
-- Name: datara_award_categories datara_award_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_award_categories
    ADD CONSTRAINT datara_award_categories_pkey PRIMARY KEY (id);


--
-- Name: datara_award_categories datara_award_categories_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_award_categories
    ADD CONSTRAINT datara_award_categories_slug_key UNIQUE (slug);


--
-- Name: datara_awardees datara_awardees_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_awardees
    ADD CONSTRAINT datara_awardees_pkey PRIMARY KEY (id);


--
-- Name: datara_builder_custom_media datara_builder_custom_media_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_builder_custom_media
    ADD CONSTRAINT datara_builder_custom_media_pkey PRIMARY KEY (id);


--
-- Name: datara_enquiries datara_enquiries_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_enquiries
    ADD CONSTRAINT datara_enquiries_pkey PRIMARY KEY (id);


--
-- Name: datara_event_item_sections datara_event_item_sections_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_event_item_sections
    ADD CONSTRAINT datara_event_item_sections_pkey PRIMARY KEY (id);


--
-- Name: datara_event_page_revisions datara_event_page_revisions_page_id_revision_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_event_page_revisions
    ADD CONSTRAINT datara_event_page_revisions_page_id_revision_number_key UNIQUE (page_id, revision_number);


--
-- Name: datara_event_page_revisions datara_event_page_revisions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_event_page_revisions
    ADD CONSTRAINT datara_event_page_revisions_pkey PRIMARY KEY (id);


--
-- Name: datara_event_pages datara_event_pages_event_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_event_pages
    ADD CONSTRAINT datara_event_pages_event_id_key UNIQUE (event_id);


--
-- Name: datara_event_pages datara_event_pages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_event_pages
    ADD CONSTRAINT datara_event_pages_pkey PRIMARY KEY (id);


--
-- Name: datara_event_section_items datara_event_section_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_event_section_items
    ADD CONSTRAINT datara_event_section_items_pkey PRIMARY KEY (id);


--
-- Name: datara_event_sections datara_event_sections_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_event_sections
    ADD CONSTRAINT datara_event_sections_pkey PRIMARY KEY (id);


--
-- Name: datara_events datara_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_events
    ADD CONSTRAINT datara_events_pkey PRIMARY KEY (id);


--
-- Name: datara_events datara_events_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_events
    ADD CONSTRAINT datara_events_slug_key UNIQUE (slug);


--
-- Name: datara_gallery datara_gallery_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_gallery
    ADD CONSTRAINT datara_gallery_pkey PRIMARY KEY (id);


--
-- Name: datara_partners datara_partners_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_partners
    ADD CONSTRAINT datara_partners_pkey PRIMARY KEY (id);


--
-- Name: datara_schedules datara_schedules_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_schedules
    ADD CONSTRAINT datara_schedules_pkey PRIMARY KEY (id);


--
-- Name: datara_site_settings datara_site_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_site_settings
    ADD CONSTRAINT datara_site_settings_pkey PRIMARY KEY (id);


--
-- Name: datara_site_settings datara_site_settings_setting_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_site_settings
    ADD CONSTRAINT datara_site_settings_setting_key_key UNIQUE (setting_key);


--
-- Name: datara_technical_pre_events datara_technical_pre_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_technical_pre_events
    ADD CONSTRAINT datara_technical_pre_events_pkey PRIMARY KEY (id);


--
-- Name: datara_technical_pre_events datara_technical_pre_events_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_technical_pre_events
    ADD CONSTRAINT datara_technical_pre_events_slug_key UNIQUE (slug);


--
-- Name: idx_datara_announcements_event; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_announcements_event ON public.datara_announcements USING btree (event_id);


--
-- Name: idx_datara_announcements_feed; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_announcements_feed ON public.datara_announcements USING btree (status, is_pinned DESC, published_at DESC);


--
-- Name: idx_datara_announcements_scheduled_due; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_announcements_scheduled_due ON public.datara_announcements USING btree (published_at, scheduler_claimed_until) WHERE ((status)::text = 'scheduled'::text);


--
-- Name: idx_datara_artists_event; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_artists_event ON public.datara_artists USING btree (event_id);


--
-- Name: idx_datara_artists_status_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_artists_status_order ON public.datara_artists USING btree (status, display_order);


--
-- Name: idx_datara_audit_logs_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_audit_logs_created ON public.datara_audit_logs USING btree (created_at DESC);


--
-- Name: idx_datara_award_cats_status_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_award_cats_status_order ON public.datara_award_categories USING btree (status, display_order);


--
-- Name: idx_datara_awardees_cat_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_awardees_cat_status ON public.datara_awardees USING btree (category_id, status, display_order);


--
-- Name: idx_datara_builder_custom_media_bucket_path; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_builder_custom_media_bucket_path ON public.datara_builder_custom_media USING btree (media_bucket, media_path) WHERE ((media_bucket IS NOT NULL) AND (media_path IS NOT NULL));


--
-- Name: idx_datara_builder_custom_media_page; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_builder_custom_media_page ON public.datara_builder_custom_media USING btree (page_id, section_type);


--
-- Name: idx_datara_enquiries_email_rate; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_enquiries_email_rate ON public.datara_enquiries USING btree (client_email_hash, created_at DESC) WHERE (client_email_hash IS NOT NULL);


--
-- Name: idx_datara_enquiries_ip_rate; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_enquiries_ip_rate ON public.datara_enquiries USING btree (client_ip_hash, created_at DESC) WHERE (client_ip_hash IS NOT NULL);


--
-- Name: idx_datara_enquiries_type_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_enquiries_type_status ON public.datara_enquiries USING btree (enquiry_type, status, created_at DESC);


--
-- Name: idx_datara_event_item_sections_item_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_event_item_sections_item_order ON public.datara_event_item_sections USING btree (item_id, display_order, created_at);


--
-- Name: idx_datara_event_item_sections_single_hero; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_datara_event_item_sections_single_hero ON public.datara_event_item_sections USING btree (item_id) WHERE ((section_type)::text = 'hero'::text);


--
-- Name: idx_datara_event_page_revisions_page_rev; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_event_page_revisions_page_rev ON public.datara_event_page_revisions USING btree (page_id, revision_number DESC);


--
-- Name: idx_datara_event_pages_event_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_event_pages_event_status ON public.datara_event_pages USING btree (event_id, status, page_mode);


--
-- Name: idx_datara_event_section_items_page_slug_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_datara_event_section_items_page_slug_unique ON public.datara_event_section_items USING btree (page_id, slug) WHERE ((slug IS NOT NULL) AND (detail_page_enabled = true));


--
-- Name: idx_datara_event_section_items_section_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_event_section_items_section_order ON public.datara_event_section_items USING btree (section_id, display_order, created_at);


--
-- Name: idx_datara_event_sections_page_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_event_sections_page_order ON public.datara_event_sections USING btree (page_id, display_order, created_at);


--
-- Name: idx_datara_event_sections_single_hero; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_datara_event_sections_single_hero ON public.datara_event_sections USING btree (page_id) WHERE ((section_type)::text = 'hero'::text);


--
-- Name: idx_datara_events_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_events_category ON public.datara_events USING btree (category);


--
-- Name: idx_datara_events_scheduled_due; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_events_scheduled_due ON public.datara_events USING btree (published_at, scheduler_claimed_until) WHERE ((status)::text = 'scheduled'::text);


--
-- Name: idx_datara_events_status_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_events_status_order ON public.datara_events USING btree (status, is_featured DESC, display_order);


--
-- Name: idx_datara_gallery_album_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_gallery_album_status ON public.datara_gallery USING btree (status, album_or_category, display_order);


--
-- Name: idx_datara_gallery_event; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_gallery_event ON public.datara_gallery USING btree (event_id);


--
-- Name: idx_datara_partners_status_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_partners_status_order ON public.datara_partners USING btree (status, display_order);


--
-- Name: idx_datara_schedules_event_start; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_schedules_event_start ON public.datara_schedules USING btree (event_id, start_at, display_order);


--
-- Name: idx_datara_schedules_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_schedules_status ON public.datara_schedules USING btree (status);


--
-- Name: idx_datara_settings_public; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_settings_public ON public.datara_site_settings USING btree (is_public);


--
-- Name: idx_datara_tech_pre_events_parent_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_tech_pre_events_parent_order ON public.datara_technical_pre_events USING btree (parent_event_id, status, display_order, competition_date, start_time);


--
-- Name: idx_datara_tech_pre_events_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datara_tech_pre_events_status ON public.datara_technical_pre_events USING btree (status);


--
-- Name: uq_datara_builder_custom_media_item_sec_item_slot; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_datara_builder_custom_media_item_sec_item_slot ON public.datara_builder_custom_media USING btree (item_section_id, item_key, slot) WHERE (item_section_id IS NOT NULL);


--
-- Name: uq_datara_builder_custom_media_sec_item_slot; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_datara_builder_custom_media_sec_item_slot ON public.datara_builder_custom_media USING btree (section_id, item_key, slot) WHERE (section_id IS NOT NULL);


--
-- Name: datara_admins trg_datara_admins_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_admins_actor BEFORE INSERT OR UPDATE ON public.datara_admins FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();


--
-- Name: datara_admins trg_datara_admins_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_admins_audit AFTER INSERT OR DELETE OR UPDATE ON public.datara_admins FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();


--
-- Name: datara_admins trg_datara_admins_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_admins_updated_at BEFORE INSERT OR UPDATE ON public.datara_admins FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();


--
-- Name: datara_announcements trg_datara_announcements_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_announcements_actor BEFORE INSERT OR UPDATE ON public.datara_announcements FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();


--
-- Name: datara_announcements trg_datara_announcements_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_announcements_audit AFTER INSERT OR DELETE OR UPDATE ON public.datara_announcements FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();


--
-- Name: datara_announcements trg_datara_announcements_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_announcements_updated_at BEFORE INSERT OR UPDATE ON public.datara_announcements FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();


--
-- Name: datara_artists trg_datara_artists_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_artists_actor BEFORE INSERT OR UPDATE ON public.datara_artists FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();


--
-- Name: datara_artists trg_datara_artists_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_artists_audit AFTER INSERT OR DELETE OR UPDATE ON public.datara_artists FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();


--
-- Name: datara_artists trg_datara_artists_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_artists_updated_at BEFORE INSERT OR UPDATE ON public.datara_artists FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();


--
-- Name: datara_award_categories trg_datara_award_categories_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_award_categories_actor BEFORE INSERT OR UPDATE ON public.datara_award_categories FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();


--
-- Name: datara_award_categories trg_datara_award_categories_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_award_categories_audit AFTER INSERT OR DELETE OR UPDATE ON public.datara_award_categories FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();


--
-- Name: datara_award_categories trg_datara_award_categories_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_award_categories_updated_at BEFORE INSERT OR UPDATE ON public.datara_award_categories FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();


--
-- Name: datara_awardees trg_datara_awardees_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_awardees_actor BEFORE INSERT OR UPDATE ON public.datara_awardees FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();


--
-- Name: datara_awardees trg_datara_awardees_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_awardees_audit AFTER INSERT OR DELETE OR UPDATE ON public.datara_awardees FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();


--
-- Name: datara_awardees trg_datara_awardees_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_awardees_updated_at BEFORE INSERT OR UPDATE ON public.datara_awardees FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();


--
-- Name: datara_builder_custom_media trg_datara_builder_custom_media_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_builder_custom_media_actor BEFORE INSERT OR UPDATE ON public.datara_builder_custom_media FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();


--
-- Name: datara_builder_custom_media trg_datara_builder_custom_media_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_builder_custom_media_audit AFTER INSERT OR DELETE OR UPDATE ON public.datara_builder_custom_media FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();


--
-- Name: datara_builder_custom_media trg_datara_builder_custom_media_dirty; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_builder_custom_media_dirty AFTER INSERT OR DELETE OR UPDATE ON public.datara_builder_custom_media FOR EACH ROW EXECUTE FUNCTION public.datara_mark_event_page_dirty_from_child();


--
-- Name: datara_builder_custom_media trg_datara_builder_custom_media_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_builder_custom_media_updated_at BEFORE INSERT OR UPDATE ON public.datara_builder_custom_media FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();


--
-- Name: datara_enquiries trg_datara_enquiries_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_enquiries_audit AFTER INSERT OR DELETE OR UPDATE ON public.datara_enquiries FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();


--
-- Name: datara_enquiries trg_datara_enquiries_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_enquiries_updated_at BEFORE INSERT OR UPDATE ON public.datara_enquiries FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();


--
-- Name: datara_event_item_sections trg_datara_event_item_sections_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_event_item_sections_actor BEFORE INSERT OR UPDATE ON public.datara_event_item_sections FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();


--
-- Name: datara_event_item_sections trg_datara_event_item_sections_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_event_item_sections_audit AFTER INSERT OR DELETE OR UPDATE ON public.datara_event_item_sections FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();


--
-- Name: datara_event_item_sections trg_datara_event_item_sections_dirty; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_event_item_sections_dirty AFTER INSERT OR DELETE OR UPDATE ON public.datara_event_item_sections FOR EACH ROW EXECUTE FUNCTION public.datara_mark_event_page_dirty_from_child();


--
-- Name: datara_event_item_sections trg_datara_event_item_sections_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_event_item_sections_updated_at BEFORE INSERT OR UPDATE ON public.datara_event_item_sections FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();


--
-- Name: datara_event_page_revisions trg_datara_event_page_revisions_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_event_page_revisions_audit AFTER INSERT OR DELETE OR UPDATE ON public.datara_event_page_revisions FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();


--
-- Name: datara_event_pages trg_datara_event_pages_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_event_pages_actor BEFORE INSERT OR UPDATE ON public.datara_event_pages FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();


--
-- Name: datara_event_pages trg_datara_event_pages_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_event_pages_audit AFTER INSERT OR DELETE OR UPDATE ON public.datara_event_pages FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();


--
-- Name: datara_event_pages trg_datara_event_pages_guard; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_event_pages_guard BEFORE UPDATE ON public.datara_event_pages FOR EACH ROW EXECUTE FUNCTION public.datara_guard_event_page_update();


--
-- Name: datara_event_pages trg_datara_event_pages_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_event_pages_updated_at BEFORE INSERT OR UPDATE ON public.datara_event_pages FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();


--
-- Name: datara_event_section_items trg_datara_event_section_items_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_event_section_items_actor BEFORE INSERT OR UPDATE ON public.datara_event_section_items FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();


--
-- Name: datara_event_section_items trg_datara_event_section_items_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_event_section_items_audit AFTER INSERT OR DELETE OR UPDATE ON public.datara_event_section_items FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();


--
-- Name: datara_event_section_items trg_datara_event_section_items_dirty; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_event_section_items_dirty AFTER INSERT OR DELETE OR UPDATE ON public.datara_event_section_items FOR EACH ROW EXECUTE FUNCTION public.datara_mark_event_page_dirty_from_child();


--
-- Name: datara_event_section_items trg_datara_event_section_items_sync_page; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_event_section_items_sync_page BEFORE INSERT OR UPDATE OF section_id, page_id ON public.datara_event_section_items FOR EACH ROW EXECUTE FUNCTION public.datara_sync_event_section_item_page_id();


--
-- Name: datara_event_section_items trg_datara_event_section_items_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_event_section_items_updated_at BEFORE INSERT OR UPDATE ON public.datara_event_section_items FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();


--
-- Name: datara_event_sections trg_datara_event_sections_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_event_sections_actor BEFORE INSERT OR UPDATE ON public.datara_event_sections FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();


--
-- Name: datara_event_sections trg_datara_event_sections_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_event_sections_audit AFTER INSERT OR DELETE OR UPDATE ON public.datara_event_sections FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();


--
-- Name: datara_event_sections trg_datara_event_sections_dirty; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_event_sections_dirty AFTER INSERT OR DELETE OR UPDATE ON public.datara_event_sections FOR EACH ROW EXECUTE FUNCTION public.datara_mark_event_page_dirty_from_child();


--
-- Name: datara_event_sections trg_datara_event_sections_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_event_sections_updated_at BEFORE INSERT OR UPDATE ON public.datara_event_sections FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();


--
-- Name: datara_events trg_datara_events_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_events_actor BEFORE INSERT OR UPDATE ON public.datara_events FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();


--
-- Name: datara_events trg_datara_events_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_events_audit AFTER INSERT OR DELETE OR UPDATE ON public.datara_events FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();


--
-- Name: datara_events trg_datara_events_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_events_updated_at BEFORE INSERT OR UPDATE ON public.datara_events FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();


--
-- Name: datara_gallery trg_datara_gallery_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_gallery_actor BEFORE INSERT OR UPDATE ON public.datara_gallery FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();


--
-- Name: datara_gallery trg_datara_gallery_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_gallery_audit AFTER INSERT OR DELETE OR UPDATE ON public.datara_gallery FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();


--
-- Name: datara_gallery trg_datara_gallery_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_gallery_updated_at BEFORE INSERT OR UPDATE ON public.datara_gallery FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();


--
-- Name: datara_partners trg_datara_partners_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_partners_actor BEFORE INSERT OR UPDATE ON public.datara_partners FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();


--
-- Name: datara_partners trg_datara_partners_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_partners_audit AFTER INSERT OR DELETE OR UPDATE ON public.datara_partners FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();


--
-- Name: datara_partners trg_datara_partners_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_partners_updated_at BEFORE INSERT OR UPDATE ON public.datara_partners FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();


--
-- Name: datara_admins trg_datara_protect_last_super_admin; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_protect_last_super_admin BEFORE INSERT OR DELETE OR UPDATE ON public.datara_admins FOR EACH ROW EXECUTE FUNCTION public.datara_protect_last_super_admin();


--
-- Name: datara_schedules trg_datara_schedules_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_schedules_actor BEFORE INSERT OR UPDATE ON public.datara_schedules FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();


--
-- Name: datara_schedules trg_datara_schedules_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_schedules_audit AFTER INSERT OR DELETE OR UPDATE ON public.datara_schedules FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();


--
-- Name: datara_schedules trg_datara_schedules_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_schedules_updated_at BEFORE INSERT OR UPDATE ON public.datara_schedules FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();


--
-- Name: datara_site_settings trg_datara_site_settings_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_site_settings_actor BEFORE INSERT OR UPDATE ON public.datara_site_settings FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();


--
-- Name: datara_site_settings trg_datara_site_settings_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_site_settings_audit AFTER INSERT OR DELETE OR UPDATE ON public.datara_site_settings FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();


--
-- Name: datara_site_settings trg_datara_site_settings_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_site_settings_updated_at BEFORE INSERT OR UPDATE ON public.datara_site_settings FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();


--
-- Name: datara_technical_pre_events trg_datara_technical_pre_events_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_technical_pre_events_actor BEFORE INSERT OR UPDATE ON public.datara_technical_pre_events FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();


--
-- Name: datara_technical_pre_events trg_datara_technical_pre_events_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_technical_pre_events_audit AFTER INSERT OR DELETE OR UPDATE ON public.datara_technical_pre_events FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();


--
-- Name: datara_technical_pre_events trg_datara_technical_pre_events_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_datara_technical_pre_events_updated_at BEFORE INSERT OR UPDATE ON public.datara_technical_pre_events FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();


--
-- Name: datara_admins datara_admins_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_admins
    ADD CONSTRAINT datara_admins_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_admins datara_admins_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_admins
    ADD CONSTRAINT datara_admins_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_admins datara_admins_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_admins
    ADD CONSTRAINT datara_admins_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: datara_announcements datara_announcements_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_announcements
    ADD CONSTRAINT datara_announcements_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_announcements datara_announcements_event_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_announcements
    ADD CONSTRAINT datara_announcements_event_id_fkey FOREIGN KEY (event_id) REFERENCES public.datara_events(id) ON DELETE RESTRICT;


--
-- Name: datara_announcements datara_announcements_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_announcements
    ADD CONSTRAINT datara_announcements_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_artists datara_artists_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_artists
    ADD CONSTRAINT datara_artists_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_artists datara_artists_event_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_artists
    ADD CONSTRAINT datara_artists_event_id_fkey FOREIGN KEY (event_id) REFERENCES public.datara_events(id) ON DELETE RESTRICT;


--
-- Name: datara_artists datara_artists_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_artists
    ADD CONSTRAINT datara_artists_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_award_categories datara_award_categories_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_award_categories
    ADD CONSTRAINT datara_award_categories_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_award_categories datara_award_categories_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_award_categories
    ADD CONSTRAINT datara_award_categories_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_awardees datara_awardees_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_awardees
    ADD CONSTRAINT datara_awardees_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.datara_award_categories(id) ON DELETE RESTRICT;


--
-- Name: datara_awardees datara_awardees_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_awardees
    ADD CONSTRAINT datara_awardees_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_awardees datara_awardees_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_awardees
    ADD CONSTRAINT datara_awardees_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_builder_custom_media datara_builder_custom_media_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_builder_custom_media
    ADD CONSTRAINT datara_builder_custom_media_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_builder_custom_media datara_builder_custom_media_item_section_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_builder_custom_media
    ADD CONSTRAINT datara_builder_custom_media_item_section_id_fkey FOREIGN KEY (item_section_id) REFERENCES public.datara_event_item_sections(id) ON DELETE CASCADE;


--
-- Name: datara_builder_custom_media datara_builder_custom_media_page_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_builder_custom_media
    ADD CONSTRAINT datara_builder_custom_media_page_id_fkey FOREIGN KEY (page_id) REFERENCES public.datara_event_pages(id) ON DELETE CASCADE;


--
-- Name: datara_builder_custom_media datara_builder_custom_media_section_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_builder_custom_media
    ADD CONSTRAINT datara_builder_custom_media_section_id_fkey FOREIGN KEY (section_id) REFERENCES public.datara_event_sections(id) ON DELETE CASCADE;


--
-- Name: datara_builder_custom_media datara_builder_custom_media_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_builder_custom_media
    ADD CONSTRAINT datara_builder_custom_media_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_enquiries datara_enquiries_handled_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_enquiries
    ADD CONSTRAINT datara_enquiries_handled_by_fkey FOREIGN KEY (handled_by) REFERENCES public.datara_admins(user_id) ON DELETE SET NULL;


--
-- Name: datara_event_item_sections datara_event_item_sections_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_event_item_sections
    ADD CONSTRAINT datara_event_item_sections_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_event_item_sections datara_event_item_sections_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_event_item_sections
    ADD CONSTRAINT datara_event_item_sections_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.datara_event_section_items(id) ON DELETE CASCADE;


--
-- Name: datara_event_item_sections datara_event_item_sections_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_event_item_sections
    ADD CONSTRAINT datara_event_item_sections_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_event_page_revisions datara_event_page_revisions_page_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_event_page_revisions
    ADD CONSTRAINT datara_event_page_revisions_page_id_fkey FOREIGN KEY (page_id) REFERENCES public.datara_event_pages(id) ON DELETE CASCADE;


--
-- Name: datara_event_page_revisions datara_event_page_revisions_published_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_event_page_revisions
    ADD CONSTRAINT datara_event_page_revisions_published_by_fkey FOREIGN KEY (published_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_event_pages datara_event_pages_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_event_pages
    ADD CONSTRAINT datara_event_pages_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_event_pages datara_event_pages_event_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_event_pages
    ADD CONSTRAINT datara_event_pages_event_id_fkey FOREIGN KEY (event_id) REFERENCES public.datara_events(id) ON DELETE CASCADE;


--
-- Name: datara_event_pages datara_event_pages_published_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_event_pages
    ADD CONSTRAINT datara_event_pages_published_by_fkey FOREIGN KEY (published_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_event_pages datara_event_pages_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_event_pages
    ADD CONSTRAINT datara_event_pages_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_event_section_items datara_event_section_items_action_target_section_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_event_section_items
    ADD CONSTRAINT datara_event_section_items_action_target_section_id_fkey FOREIGN KEY (action_target_section_id) REFERENCES public.datara_event_sections(id) ON DELETE SET NULL;


--
-- Name: datara_event_section_items datara_event_section_items_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_event_section_items
    ADD CONSTRAINT datara_event_section_items_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_event_section_items datara_event_section_items_page_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_event_section_items
    ADD CONSTRAINT datara_event_section_items_page_id_fkey FOREIGN KEY (page_id) REFERENCES public.datara_event_pages(id) ON DELETE CASCADE;


--
-- Name: datara_event_section_items datara_event_section_items_section_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_event_section_items
    ADD CONSTRAINT datara_event_section_items_section_id_fkey FOREIGN KEY (section_id) REFERENCES public.datara_event_sections(id) ON DELETE CASCADE;


--
-- Name: datara_event_section_items datara_event_section_items_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_event_section_items
    ADD CONSTRAINT datara_event_section_items_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_event_sections datara_event_sections_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_event_sections
    ADD CONSTRAINT datara_event_sections_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_event_sections datara_event_sections_page_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_event_sections
    ADD CONSTRAINT datara_event_sections_page_id_fkey FOREIGN KEY (page_id) REFERENCES public.datara_event_pages(id) ON DELETE CASCADE;


--
-- Name: datara_event_sections datara_event_sections_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_event_sections
    ADD CONSTRAINT datara_event_sections_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_events datara_events_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_events
    ADD CONSTRAINT datara_events_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_events datara_events_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_events
    ADD CONSTRAINT datara_events_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_gallery datara_gallery_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_gallery
    ADD CONSTRAINT datara_gallery_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_gallery datara_gallery_event_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_gallery
    ADD CONSTRAINT datara_gallery_event_id_fkey FOREIGN KEY (event_id) REFERENCES public.datara_events(id) ON DELETE RESTRICT;


--
-- Name: datara_gallery datara_gallery_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_gallery
    ADD CONSTRAINT datara_gallery_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_partners datara_partners_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_partners
    ADD CONSTRAINT datara_partners_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_partners datara_partners_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_partners
    ADD CONSTRAINT datara_partners_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_schedules datara_schedules_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_schedules
    ADD CONSTRAINT datara_schedules_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_schedules datara_schedules_event_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_schedules
    ADD CONSTRAINT datara_schedules_event_id_fkey FOREIGN KEY (event_id) REFERENCES public.datara_events(id) ON DELETE RESTRICT;


--
-- Name: datara_schedules datara_schedules_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_schedules
    ADD CONSTRAINT datara_schedules_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_site_settings datara_site_settings_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_site_settings
    ADD CONSTRAINT datara_site_settings_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_site_settings datara_site_settings_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_site_settings
    ADD CONSTRAINT datara_site_settings_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_technical_pre_events datara_technical_pre_events_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_technical_pre_events
    ADD CONSTRAINT datara_technical_pre_events_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_technical_pre_events datara_technical_pre_events_parent_event_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_technical_pre_events
    ADD CONSTRAINT datara_technical_pre_events_parent_event_id_fkey FOREIGN KEY (parent_event_id) REFERENCES public.datara_events(id) ON DELETE RESTRICT;


--
-- Name: datara_technical_pre_events datara_technical_pre_events_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_technical_pre_events
    ADD CONSTRAINT datara_technical_pre_events_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: datara_event_pages fk_datara_event_pages_published_revision; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datara_event_pages
    ADD CONSTRAINT fk_datara_event_pages_published_revision FOREIGN KEY (published_revision_id) REFERENCES public.datara_event_page_revisions(id) ON DELETE SET NULL;


--
-- Name: datara_artists Admins manage all artists; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage all artists" ON public.datara_artists TO authenticated USING (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text])) WITH CHECK (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text]));


--
-- Name: datara_award_categories Admins manage all award categories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage all award categories" ON public.datara_award_categories TO authenticated USING (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text])) WITH CHECK (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text]));


--
-- Name: datara_awardees Admins manage all awardees; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage all awardees" ON public.datara_awardees TO authenticated USING (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text])) WITH CHECK (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text]));


--
-- Name: datara_announcements Admins manage all datara announcements; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage all datara announcements" ON public.datara_announcements TO authenticated USING (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text])) WITH CHECK (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text]));


--
-- Name: datara_builder_custom_media Admins manage all datara builder custom media; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage all datara builder custom media" ON public.datara_builder_custom_media TO authenticated USING (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text])) WITH CHECK (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text]));


--
-- Name: datara_event_item_sections Admins manage all datara event item sections; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage all datara event item sections" ON public.datara_event_item_sections TO authenticated USING (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text])) WITH CHECK (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text]));


--
-- Name: datara_event_pages Admins manage all datara event pages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage all datara event pages" ON public.datara_event_pages TO authenticated USING (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text])) WITH CHECK (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text]));


--
-- Name: datara_event_section_items Admins manage all datara event section items; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage all datara event section items" ON public.datara_event_section_items TO authenticated USING (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text])) WITH CHECK (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text]));


--
-- Name: datara_event_sections Admins manage all datara event sections; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage all datara event sections" ON public.datara_event_sections TO authenticated USING (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text])) WITH CHECK (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text]));


--
-- Name: datara_events Admins manage all datara events; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage all datara events" ON public.datara_events TO authenticated USING (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text])) WITH CHECK (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text]));


--
-- Name: datara_gallery Admins manage all datara gallery; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage all datara gallery" ON public.datara_gallery TO authenticated USING (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text])) WITH CHECK (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text]));


--
-- Name: datara_partners Admins manage all datara partners; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage all datara partners" ON public.datara_partners TO authenticated USING (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text])) WITH CHECK (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text]));


--
-- Name: datara_schedules Admins manage all datara schedules; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage all datara schedules" ON public.datara_schedules TO authenticated USING (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text])) WITH CHECK (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text]));


--
-- Name: datara_technical_pre_events Admins manage all datara technical pre-events; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage all datara technical pre-events" ON public.datara_technical_pre_events TO authenticated USING (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text])) WITH CHECK (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text]));


--
-- Name: datara_enquiries Admins manage datara enquiries; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage datara enquiries" ON public.datara_enquiries TO authenticated USING (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text])) WITH CHECK (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text]));


--
-- Name: datara_site_settings Admins manage site settings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage site settings" ON public.datara_site_settings TO authenticated USING (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text])) WITH CHECK (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text]));


--
-- Name: datara_audit_logs Admins read audit logs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins read audit logs" ON public.datara_audit_logs FOR SELECT TO authenticated USING (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text]));


--
-- Name: datara_admins Admins read own or active allowlist; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins read own or active allowlist" ON public.datara_admins FOR SELECT TO authenticated USING (((user_id = auth.uid()) OR public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text])));


--
-- Name: datara_event_page_revisions Authorized admins read event page revisions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authorized admins read event page revisions" ON public.datara_event_page_revisions FOR SELECT TO authenticated USING (public.has_datara_role(ARRAY['super_admin'::text, 'admin'::text, 'editor'::text]));


--
-- Name: datara_builder_custom_media Editors delete draft builder custom media; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors delete draft builder custom media" ON public.datara_builder_custom_media FOR DELETE TO authenticated USING ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_event_item_sections Editors delete draft event item sections; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors delete draft event item sections" ON public.datara_event_item_sections FOR DELETE TO authenticated USING ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_event_section_items Editors delete draft event section items; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors delete draft event section items" ON public.datara_event_section_items FOR DELETE TO authenticated USING ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_event_sections Editors delete draft event sections; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors delete draft event sections" ON public.datara_event_sections FOR DELETE TO authenticated USING ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_announcements Editors insert draft announcements; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors insert draft announcements" ON public.datara_announcements FOR INSERT TO authenticated WITH CHECK ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_artists Editors insert draft artists; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors insert draft artists" ON public.datara_artists FOR INSERT TO authenticated WITH CHECK ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_award_categories Editors insert draft award categories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors insert draft award categories" ON public.datara_award_categories FOR INSERT TO authenticated WITH CHECK ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_awardees Editors insert draft awardees; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors insert draft awardees" ON public.datara_awardees FOR INSERT TO authenticated WITH CHECK ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_builder_custom_media Editors insert draft builder custom media; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors insert draft builder custom media" ON public.datara_builder_custom_media FOR INSERT TO authenticated WITH CHECK ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_event_item_sections Editors insert draft event item sections; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors insert draft event item sections" ON public.datara_event_item_sections FOR INSERT TO authenticated WITH CHECK ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_event_pages Editors insert draft event pages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors insert draft event pages" ON public.datara_event_pages FOR INSERT TO authenticated WITH CHECK ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[])) AND (published_revision_id IS NULL)));


--
-- Name: datara_event_section_items Editors insert draft event section items; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors insert draft event section items" ON public.datara_event_section_items FOR INSERT TO authenticated WITH CHECK ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_event_sections Editors insert draft event sections; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors insert draft event sections" ON public.datara_event_sections FOR INSERT TO authenticated WITH CHECK ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_events Editors insert draft events; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors insert draft events" ON public.datara_events FOR INSERT TO authenticated WITH CHECK ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_gallery Editors insert draft gallery; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors insert draft gallery" ON public.datara_gallery FOR INSERT TO authenticated WITH CHECK ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_partners Editors insert draft partners; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors insert draft partners" ON public.datara_partners FOR INSERT TO authenticated WITH CHECK ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_schedules Editors insert draft schedules; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors insert draft schedules" ON public.datara_schedules FOR INSERT TO authenticated WITH CHECK ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_technical_pre_events Editors insert draft technical pre-events; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors insert draft technical pre-events" ON public.datara_technical_pre_events FOR INSERT TO authenticated WITH CHECK ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_artists Editors read artists; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors read artists" ON public.datara_artists FOR SELECT TO authenticated USING (public.has_datara_role(ARRAY['editor'::text]));


--
-- Name: datara_award_categories Editors read award categories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors read award categories" ON public.datara_award_categories FOR SELECT TO authenticated USING (public.has_datara_role(ARRAY['editor'::text]));


--
-- Name: datara_awardees Editors read awardees; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors read awardees" ON public.datara_awardees FOR SELECT TO authenticated USING (public.has_datara_role(ARRAY['editor'::text]));


--
-- Name: datara_announcements Editors read datara announcements; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors read datara announcements" ON public.datara_announcements FOR SELECT TO authenticated USING (public.has_datara_role(ARRAY['editor'::text]));


--
-- Name: datara_builder_custom_media Editors read datara builder custom media; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors read datara builder custom media" ON public.datara_builder_custom_media FOR SELECT TO authenticated USING (public.has_datara_role(ARRAY['editor'::text]));


--
-- Name: datara_event_item_sections Editors read datara event item sections; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors read datara event item sections" ON public.datara_event_item_sections FOR SELECT TO authenticated USING (public.has_datara_role(ARRAY['editor'::text]));


--
-- Name: datara_event_pages Editors read datara event pages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors read datara event pages" ON public.datara_event_pages FOR SELECT TO authenticated USING (public.has_datara_role(ARRAY['editor'::text]));


--
-- Name: datara_event_section_items Editors read datara event section items; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors read datara event section items" ON public.datara_event_section_items FOR SELECT TO authenticated USING (public.has_datara_role(ARRAY['editor'::text]));


--
-- Name: datara_event_sections Editors read datara event sections; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors read datara event sections" ON public.datara_event_sections FOR SELECT TO authenticated USING (public.has_datara_role(ARRAY['editor'::text]));


--
-- Name: datara_events Editors read datara events; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors read datara events" ON public.datara_events FOR SELECT TO authenticated USING (public.has_datara_role(ARRAY['editor'::text]));


--
-- Name: datara_gallery Editors read datara gallery; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors read datara gallery" ON public.datara_gallery FOR SELECT TO authenticated USING (public.has_datara_role(ARRAY['editor'::text]));


--
-- Name: datara_partners Editors read datara partners; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors read datara partners" ON public.datara_partners FOR SELECT TO authenticated USING (public.has_datara_role(ARRAY['editor'::text]));


--
-- Name: datara_schedules Editors read datara schedules; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors read datara schedules" ON public.datara_schedules FOR SELECT TO authenticated USING (public.has_datara_role(ARRAY['editor'::text]));


--
-- Name: datara_technical_pre_events Editors read datara technical pre-events; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors read datara technical pre-events" ON public.datara_technical_pre_events FOR SELECT TO authenticated USING (public.has_datara_role(ARRAY['editor'::text]));


--
-- Name: datara_site_settings Editors read site settings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors read site settings" ON public.datara_site_settings FOR SELECT TO authenticated USING ((public.has_datara_role(ARRAY['editor'::text]) AND (is_public = true)));


--
-- Name: datara_announcements Editors update draft announcements; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors update draft announcements" ON public.datara_announcements FOR UPDATE TO authenticated USING ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[])))) WITH CHECK ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_artists Editors update draft artists; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors update draft artists" ON public.datara_artists FOR UPDATE TO authenticated USING ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[])))) WITH CHECK ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_award_categories Editors update draft award categories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors update draft award categories" ON public.datara_award_categories FOR UPDATE TO authenticated USING ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[])))) WITH CHECK ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_awardees Editors update draft awardees; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors update draft awardees" ON public.datara_awardees FOR UPDATE TO authenticated USING ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[])))) WITH CHECK ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_builder_custom_media Editors update draft builder custom media; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors update draft builder custom media" ON public.datara_builder_custom_media FOR UPDATE TO authenticated USING ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[])))) WITH CHECK ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_event_item_sections Editors update draft event item sections; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors update draft event item sections" ON public.datara_event_item_sections FOR UPDATE TO authenticated USING ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[])))) WITH CHECK ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_event_pages Editors update draft event pages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors update draft event pages" ON public.datara_event_pages FOR UPDATE TO authenticated USING ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[])))) WITH CHECK ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_event_section_items Editors update draft event section items; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors update draft event section items" ON public.datara_event_section_items FOR UPDATE TO authenticated USING ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[])))) WITH CHECK ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_event_sections Editors update draft event sections; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors update draft event sections" ON public.datara_event_sections FOR UPDATE TO authenticated USING ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[])))) WITH CHECK ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_events Editors update draft events; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors update draft events" ON public.datara_events FOR UPDATE TO authenticated USING ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[])))) WITH CHECK ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_gallery Editors update draft gallery; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors update draft gallery" ON public.datara_gallery FOR UPDATE TO authenticated USING ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[])))) WITH CHECK ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_partners Editors update draft partners; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors update draft partners" ON public.datara_partners FOR UPDATE TO authenticated USING ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[])))) WITH CHECK ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_schedules Editors update draft schedules; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors update draft schedules" ON public.datara_schedules FOR UPDATE TO authenticated USING ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[])))) WITH CHECK ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_technical_pre_events Editors update draft technical pre-events; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editors update draft technical pre-events" ON public.datara_technical_pre_events FOR UPDATE TO authenticated USING ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[])))) WITH CHECK ((public.has_datara_role(ARRAY['editor'::text]) AND ((status)::text = ANY ((ARRAY['draft'::character varying, 'unpublished'::character varying])::text[]))));


--
-- Name: datara_admins Super admins manage admins; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Super admins manage admins" ON public.datara_admins TO authenticated USING (public.has_datara_role(ARRAY['super_admin'::text])) WITH CHECK (public.has_datara_role(ARRAY['super_admin'::text]));


--
-- Name: datara_admins; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.datara_admins ENABLE ROW LEVEL SECURITY;

--
-- Name: datara_announcements; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.datara_announcements ENABLE ROW LEVEL SECURITY;

--
-- Name: datara_artists; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.datara_artists ENABLE ROW LEVEL SECURITY;

--
-- Name: datara_audit_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.datara_audit_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: datara_award_categories; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.datara_award_categories ENABLE ROW LEVEL SECURITY;

--
-- Name: datara_awardees; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.datara_awardees ENABLE ROW LEVEL SECURITY;

--
-- Name: datara_builder_custom_media; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.datara_builder_custom_media ENABLE ROW LEVEL SECURITY;

--
-- Name: datara_enquiries; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.datara_enquiries ENABLE ROW LEVEL SECURITY;

--
-- Name: datara_event_item_sections; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.datara_event_item_sections ENABLE ROW LEVEL SECURITY;

--
-- Name: datara_event_page_revisions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.datara_event_page_revisions ENABLE ROW LEVEL SECURITY;

--
-- Name: datara_event_pages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.datara_event_pages ENABLE ROW LEVEL SECURITY;

--
-- Name: datara_event_section_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.datara_event_section_items ENABLE ROW LEVEL SECURITY;

--
-- Name: datara_event_sections; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.datara_event_sections ENABLE ROW LEVEL SECURITY;

--
-- Name: datara_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.datara_events ENABLE ROW LEVEL SECURITY;

--
-- Name: datara_gallery; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.datara_gallery ENABLE ROW LEVEL SECURITY;

--
-- Name: datara_partners; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.datara_partners ENABLE ROW LEVEL SECURITY;

--
-- Name: datara_schedules; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.datara_schedules ENABLE ROW LEVEL SECURITY;

--
-- Name: datara_site_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.datara_site_settings ENABLE ROW LEVEL SECURITY;

--
-- Name: datara_technical_pre_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.datara_technical_pre_events ENABLE ROW LEVEL SECURITY;

--
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: -
--

GRANT USAGE ON SCHEMA public TO postgres;
GRANT USAGE ON SCHEMA public TO anon;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;


--
-- Name: FUNCTION datara_claim_due_scheduled_announcements(p_claim_token uuid, p_lease_seconds integer, p_batch_limit integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.datara_claim_due_scheduled_announcements(p_claim_token uuid, p_lease_seconds integer, p_batch_limit integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.datara_claim_due_scheduled_announcements(p_claim_token uuid, p_lease_seconds integer, p_batch_limit integer) TO service_role;


--
-- Name: FUNCTION datara_claim_due_scheduled_events(p_claim_token uuid, p_lease_seconds integer, p_batch_limit integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.datara_claim_due_scheduled_events(p_claim_token uuid, p_lease_seconds integer, p_batch_limit integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.datara_claim_due_scheduled_events(p_claim_token uuid, p_lease_seconds integer, p_batch_limit integer) TO service_role;


--
-- Name: FUNCTION datara_current_role(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.datara_current_role() FROM PUBLIC;
GRANT ALL ON FUNCTION public.datara_current_role() TO authenticated;
GRANT ALL ON FUNCTION public.datara_current_role() TO service_role;


--
-- Name: FUNCTION datara_guard_event_page_update(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.datara_guard_event_page_update() FROM PUBLIC;


--
-- Name: FUNCTION datara_hydrate_snapshot_custom_media(p_section_type text, p_section_id uuid, p_item_section_id uuid, p_section_data jsonb); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.datara_hydrate_snapshot_custom_media(p_section_type text, p_section_id uuid, p_item_section_id uuid, p_section_data jsonb) FROM PUBLIC;


--
-- Name: FUNCTION datara_log_admin_action(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.datara_log_admin_action() FROM PUBLIC;


--
-- Name: FUNCTION datara_mark_event_page_dirty_from_child(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.datara_mark_event_page_dirty_from_child() FROM PUBLIC;


--
-- Name: FUNCTION datara_protect_last_super_admin(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.datara_protect_last_super_admin() FROM PUBLIC;


--
-- Name: FUNCTION datara_publish_event_page(p_page_id uuid, p_summary text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.datara_publish_event_page(p_page_id uuid, p_summary text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.datara_publish_event_page(p_page_id uuid, p_summary text) TO authenticated;


--
-- Name: FUNCTION datara_set_updated_at(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.datara_set_updated_at() FROM PUBLIC;


--
-- Name: FUNCTION datara_stamp_actor(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.datara_stamp_actor() FROM PUBLIC;


--
-- Name: FUNCTION datara_submit_enquiry(p_enquiry_type text, p_name text, p_email text, p_phone text, p_organization_name text, p_subject text, p_sponsorship_interest text, p_message text, p_source_page text, p_client_ip_hash text, p_client_email_hash text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.datara_submit_enquiry(p_enquiry_type text, p_name text, p_email text, p_phone text, p_organization_name text, p_subject text, p_sponsorship_interest text, p_message text, p_source_page text, p_client_ip_hash text, p_client_email_hash text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.datara_submit_enquiry(p_enquiry_type text, p_name text, p_email text, p_phone text, p_organization_name text, p_subject text, p_sponsorship_interest text, p_message text, p_source_page text, p_client_ip_hash text, p_client_email_hash text) TO service_role;


--
-- Name: FUNCTION datara_sync_event_section_item_page_id(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.datara_sync_event_section_item_page_id() FROM PUBLIC;


--
-- Name: FUNCTION datara_unpublish_event_page(p_page_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.datara_unpublish_event_page(p_page_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.datara_unpublish_event_page(p_page_id uuid) TO authenticated;


--
-- Name: FUNCTION has_datara_role(allowed_roles text[]); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.has_datara_role(allowed_roles text[]) FROM PUBLIC;
GRANT ALL ON FUNCTION public.has_datara_role(allowed_roles text[]) TO authenticated;
GRANT ALL ON FUNCTION public.has_datara_role(allowed_roles text[]) TO service_role;


--
-- Name: FUNCTION is_datara_admin(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.is_datara_admin() FROM PUBLIC;
GRANT ALL ON FUNCTION public.is_datara_admin() TO authenticated;
GRANT ALL ON FUNCTION public.is_datara_admin() TO service_role;


--
-- Name: TABLE datara_admins; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.datara_admins TO authenticated;


--
-- Name: COLUMN datara_admins.user_id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(user_id) ON TABLE public.datara_admins TO service_role;


--
-- Name: COLUMN datara_admins.role; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(role) ON TABLE public.datara_admins TO service_role;


--
-- Name: COLUMN datara_admins.is_active; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(is_active) ON TABLE public.datara_admins TO service_role;


--
-- Name: TABLE datara_announcements; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.datara_announcements TO authenticated;


--
-- Name: COLUMN datara_announcements.id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(id) ON TABLE public.datara_announcements TO service_role;


--
-- Name: COLUMN datara_announcements.media_bucket; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(media_bucket),UPDATE(media_bucket) ON TABLE public.datara_announcements TO service_role;


--
-- Name: COLUMN datara_announcements.media_path; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(media_path),UPDATE(media_path) ON TABLE public.datara_announcements TO service_role;


--
-- Name: COLUMN datara_announcements.attachment_bucket; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(attachment_bucket),UPDATE(attachment_bucket) ON TABLE public.datara_announcements TO service_role;


--
-- Name: COLUMN datara_announcements.attachment_path; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(attachment_path),UPDATE(attachment_path) ON TABLE public.datara_announcements TO service_role;


--
-- Name: COLUMN datara_announcements.status; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(status),UPDATE(status) ON TABLE public.datara_announcements TO service_role;


--
-- Name: COLUMN datara_announcements.published_at; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(published_at) ON TABLE public.datara_announcements TO service_role;


--
-- Name: COLUMN datara_announcements.scheduler_claim_token; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(scheduler_claim_token),UPDATE(scheduler_claim_token) ON TABLE public.datara_announcements TO service_role;


--
-- Name: COLUMN datara_announcements.scheduler_claimed_until; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(scheduler_claimed_until),UPDATE(scheduler_claimed_until) ON TABLE public.datara_announcements TO service_role;


--
-- Name: COLUMN datara_announcements.updated_by; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(updated_by) ON TABLE public.datara_announcements TO service_role;


--
-- Name: TABLE datara_artists; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.datara_artists TO authenticated;


--
-- Name: COLUMN datara_artists.id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(id) ON TABLE public.datara_artists TO service_role;


--
-- Name: COLUMN datara_artists.photo_bucket; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(photo_bucket),UPDATE(photo_bucket) ON TABLE public.datara_artists TO service_role;


--
-- Name: COLUMN datara_artists.photo_path; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(photo_path),UPDATE(photo_path) ON TABLE public.datara_artists TO service_role;


--
-- Name: COLUMN datara_artists.banner_bucket; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(banner_bucket),UPDATE(banner_bucket) ON TABLE public.datara_artists TO service_role;


--
-- Name: COLUMN datara_artists.banner_path; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(banner_path),UPDATE(banner_path) ON TABLE public.datara_artists TO service_role;


--
-- Name: COLUMN datara_artists.status; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(status) ON TABLE public.datara_artists TO service_role;


--
-- Name: COLUMN datara_artists.updated_by; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(updated_by) ON TABLE public.datara_artists TO service_role;


--
-- Name: TABLE datara_audit_logs; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.datara_audit_logs TO authenticated;


--
-- Name: TABLE datara_award_categories; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.datara_award_categories TO authenticated;


--
-- Name: COLUMN datara_award_categories.id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(id) ON TABLE public.datara_award_categories TO service_role;


--
-- Name: COLUMN datara_award_categories.badge_bucket; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(badge_bucket),UPDATE(badge_bucket) ON TABLE public.datara_award_categories TO service_role;


--
-- Name: COLUMN datara_award_categories.badge_path; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(badge_path),UPDATE(badge_path) ON TABLE public.datara_award_categories TO service_role;


--
-- Name: COLUMN datara_award_categories.status; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(status) ON TABLE public.datara_award_categories TO service_role;


--
-- Name: COLUMN datara_award_categories.updated_by; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(updated_by) ON TABLE public.datara_award_categories TO service_role;


--
-- Name: TABLE datara_awardees; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.datara_awardees TO authenticated;


--
-- Name: COLUMN datara_awardees.id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(id) ON TABLE public.datara_awardees TO service_role;


--
-- Name: COLUMN datara_awardees.photo_bucket; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(photo_bucket),UPDATE(photo_bucket) ON TABLE public.datara_awardees TO service_role;


--
-- Name: COLUMN datara_awardees.photo_path; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(photo_path),UPDATE(photo_path) ON TABLE public.datara_awardees TO service_role;


--
-- Name: COLUMN datara_awardees.status; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(status) ON TABLE public.datara_awardees TO service_role;


--
-- Name: COLUMN datara_awardees.updated_by; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(updated_by) ON TABLE public.datara_awardees TO service_role;


--
-- Name: TABLE datara_builder_custom_media; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.datara_builder_custom_media TO authenticated;


--
-- Name: COLUMN datara_builder_custom_media.id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(id) ON TABLE public.datara_builder_custom_media TO service_role;


--
-- Name: COLUMN datara_builder_custom_media.page_id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(page_id) ON TABLE public.datara_builder_custom_media TO service_role;


--
-- Name: COLUMN datara_builder_custom_media.parent_scope; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(parent_scope) ON TABLE public.datara_builder_custom_media TO service_role;


--
-- Name: COLUMN datara_builder_custom_media.section_id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(section_id) ON TABLE public.datara_builder_custom_media TO service_role;


--
-- Name: COLUMN datara_builder_custom_media.item_section_id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(item_section_id) ON TABLE public.datara_builder_custom_media TO service_role;


--
-- Name: COLUMN datara_builder_custom_media.section_type; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(section_type) ON TABLE public.datara_builder_custom_media TO service_role;


--
-- Name: COLUMN datara_builder_custom_media.item_key; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(item_key) ON TABLE public.datara_builder_custom_media TO service_role;


--
-- Name: COLUMN datara_builder_custom_media.slot; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(slot) ON TABLE public.datara_builder_custom_media TO service_role;


--
-- Name: COLUMN datara_builder_custom_media.media_bucket; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(media_bucket),UPDATE(media_bucket) ON TABLE public.datara_builder_custom_media TO service_role;


--
-- Name: COLUMN datara_builder_custom_media.media_path; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(media_path),UPDATE(media_path) ON TABLE public.datara_builder_custom_media TO service_role;


--
-- Name: COLUMN datara_builder_custom_media.mime_type; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(mime_type),UPDATE(mime_type) ON TABLE public.datara_builder_custom_media TO service_role;


--
-- Name: COLUMN datara_builder_custom_media.file_size_bytes; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(file_size_bytes),UPDATE(file_size_bytes) ON TABLE public.datara_builder_custom_media TO service_role;


--
-- Name: COLUMN datara_builder_custom_media.status; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(status) ON TABLE public.datara_builder_custom_media TO service_role;


--
-- Name: COLUMN datara_builder_custom_media.updated_by; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(updated_by) ON TABLE public.datara_builder_custom_media TO service_role;


--
-- Name: TABLE datara_enquiries; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,DELETE,UPDATE ON TABLE public.datara_enquiries TO authenticated;


--
-- Name: TABLE datara_event_item_sections; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.datara_event_item_sections TO authenticated;


--
-- Name: COLUMN datara_event_item_sections.id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(id) ON TABLE public.datara_event_item_sections TO service_role;


--
-- Name: COLUMN datara_event_item_sections.item_id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(item_id) ON TABLE public.datara_event_item_sections TO service_role;


--
-- Name: COLUMN datara_event_item_sections.section_type; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(section_type) ON TABLE public.datara_event_item_sections TO service_role;


--
-- Name: COLUMN datara_event_item_sections.media_bucket; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(media_bucket),UPDATE(media_bucket) ON TABLE public.datara_event_item_sections TO service_role;


--
-- Name: COLUMN datara_event_item_sections.media_path; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(media_path),UPDATE(media_path) ON TABLE public.datara_event_item_sections TO service_role;


--
-- Name: COLUMN datara_event_item_sections.media_external_url; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(media_external_url) ON TABLE public.datara_event_item_sections TO service_role;


--
-- Name: COLUMN datara_event_item_sections.section_data; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(section_data) ON TABLE public.datara_event_item_sections TO service_role;


--
-- Name: COLUMN datara_event_item_sections.is_visible; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(is_visible) ON TABLE public.datara_event_item_sections TO service_role;


--
-- Name: COLUMN datara_event_item_sections.status; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(status) ON TABLE public.datara_event_item_sections TO service_role;


--
-- Name: COLUMN datara_event_item_sections.updated_by; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(updated_by) ON TABLE public.datara_event_item_sections TO service_role;


--
-- Name: TABLE datara_event_page_revisions; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.datara_event_page_revisions TO authenticated;


--
-- Name: COLUMN datara_event_page_revisions.id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(id) ON TABLE public.datara_event_page_revisions TO service_role;


--
-- Name: COLUMN datara_event_page_revisions.page_id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(page_id) ON TABLE public.datara_event_page_revisions TO service_role;


--
-- Name: COLUMN datara_event_page_revisions.status; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(status) ON TABLE public.datara_event_page_revisions TO service_role;


--
-- Name: COLUMN datara_event_page_revisions.snapshot; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(snapshot) ON TABLE public.datara_event_page_revisions TO service_role;


--
-- Name: TABLE datara_event_pages; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.datara_event_pages TO authenticated;


--
-- Name: COLUMN datara_event_pages.id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(id) ON TABLE public.datara_event_pages TO service_role;


--
-- Name: COLUMN datara_event_pages.event_id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(event_id) ON TABLE public.datara_event_pages TO service_role;


--
-- Name: COLUMN datara_event_pages.status; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(status) ON TABLE public.datara_event_pages TO service_role;


--
-- Name: COLUMN datara_event_pages.published_revision_id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(published_revision_id) ON TABLE public.datara_event_pages TO service_role;


--
-- Name: TABLE datara_event_section_items; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.datara_event_section_items TO authenticated;


--
-- Name: COLUMN datara_event_section_items.id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(id) ON TABLE public.datara_event_section_items TO service_role;


--
-- Name: COLUMN datara_event_section_items.page_id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(page_id) ON TABLE public.datara_event_section_items TO service_role;


--
-- Name: COLUMN datara_event_section_items.section_id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(section_id) ON TABLE public.datara_event_section_items TO service_role;


--
-- Name: COLUMN datara_event_section_items.metadata; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(metadata) ON TABLE public.datara_event_section_items TO service_role;


--
-- Name: COLUMN datara_event_section_items.image_bucket; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(image_bucket),UPDATE(image_bucket) ON TABLE public.datara_event_section_items TO service_role;


--
-- Name: COLUMN datara_event_section_items.image_path; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(image_path),UPDATE(image_path) ON TABLE public.datara_event_section_items TO service_role;


--
-- Name: COLUMN datara_event_section_items.image_external_url; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(image_external_url) ON TABLE public.datara_event_section_items TO service_role;


--
-- Name: COLUMN datara_event_section_items.landscape_banner_bucket; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(landscape_banner_bucket),UPDATE(landscape_banner_bucket) ON TABLE public.datara_event_section_items TO service_role;


--
-- Name: COLUMN datara_event_section_items.landscape_banner_path; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(landscape_banner_path),UPDATE(landscape_banner_path) ON TABLE public.datara_event_section_items TO service_role;


--
-- Name: COLUMN datara_event_section_items.landscape_banner_external_url; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(landscape_banner_external_url) ON TABLE public.datara_event_section_items TO service_role;


--
-- Name: COLUMN datara_event_section_items.portrait_banner_bucket; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(portrait_banner_bucket),UPDATE(portrait_banner_bucket) ON TABLE public.datara_event_section_items TO service_role;


--
-- Name: COLUMN datara_event_section_items.portrait_banner_path; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(portrait_banner_path),UPDATE(portrait_banner_path) ON TABLE public.datara_event_section_items TO service_role;


--
-- Name: COLUMN datara_event_section_items.portrait_banner_external_url; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(portrait_banner_external_url) ON TABLE public.datara_event_section_items TO service_role;


--
-- Name: COLUMN datara_event_section_items.detail_settings; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(detail_settings) ON TABLE public.datara_event_section_items TO service_role;


--
-- Name: COLUMN datara_event_section_items.is_visible; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(is_visible) ON TABLE public.datara_event_section_items TO service_role;


--
-- Name: COLUMN datara_event_section_items.status; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(status) ON TABLE public.datara_event_section_items TO service_role;


--
-- Name: COLUMN datara_event_section_items.updated_by; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(updated_by) ON TABLE public.datara_event_section_items TO service_role;


--
-- Name: TABLE datara_event_sections; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.datara_event_sections TO authenticated;


--
-- Name: COLUMN datara_event_sections.id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(id) ON TABLE public.datara_event_sections TO service_role;


--
-- Name: COLUMN datara_event_sections.page_id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(page_id) ON TABLE public.datara_event_sections TO service_role;


--
-- Name: COLUMN datara_event_sections.section_type; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(section_type) ON TABLE public.datara_event_sections TO service_role;


--
-- Name: COLUMN datara_event_sections.media_bucket; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(media_bucket),UPDATE(media_bucket) ON TABLE public.datara_event_sections TO service_role;


--
-- Name: COLUMN datara_event_sections.media_path; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(media_path),UPDATE(media_path) ON TABLE public.datara_event_sections TO service_role;


--
-- Name: COLUMN datara_event_sections.media_external_url; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(media_external_url) ON TABLE public.datara_event_sections TO service_role;


--
-- Name: COLUMN datara_event_sections.landscape_banner_bucket; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(landscape_banner_bucket),UPDATE(landscape_banner_bucket) ON TABLE public.datara_event_sections TO service_role;


--
-- Name: COLUMN datara_event_sections.landscape_banner_path; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(landscape_banner_path),UPDATE(landscape_banner_path) ON TABLE public.datara_event_sections TO service_role;


--
-- Name: COLUMN datara_event_sections.landscape_banner_external_url; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(landscape_banner_external_url) ON TABLE public.datara_event_sections TO service_role;


--
-- Name: COLUMN datara_event_sections.portrait_banner_bucket; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(portrait_banner_bucket),UPDATE(portrait_banner_bucket) ON TABLE public.datara_event_sections TO service_role;


--
-- Name: COLUMN datara_event_sections.portrait_banner_path; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(portrait_banner_path),UPDATE(portrait_banner_path) ON TABLE public.datara_event_sections TO service_role;


--
-- Name: COLUMN datara_event_sections.portrait_banner_external_url; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(portrait_banner_external_url) ON TABLE public.datara_event_sections TO service_role;


--
-- Name: COLUMN datara_event_sections.section_data; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(section_data) ON TABLE public.datara_event_sections TO service_role;


--
-- Name: COLUMN datara_event_sections.is_visible; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(is_visible) ON TABLE public.datara_event_sections TO service_role;


--
-- Name: COLUMN datara_event_sections.status; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(status) ON TABLE public.datara_event_sections TO service_role;


--
-- Name: COLUMN datara_event_sections.updated_by; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(updated_by) ON TABLE public.datara_event_sections TO service_role;


--
-- Name: TABLE datara_events; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.datara_events TO authenticated;


--
-- Name: COLUMN datara_events.id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(id) ON TABLE public.datara_events TO service_role;


--
-- Name: COLUMN datara_events.poster_bucket; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(poster_bucket),UPDATE(poster_bucket) ON TABLE public.datara_events TO service_role;


--
-- Name: COLUMN datara_events.poster_path; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(poster_path),UPDATE(poster_path) ON TABLE public.datara_events TO service_role;


--
-- Name: COLUMN datara_events.poster_external_url; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(poster_external_url) ON TABLE public.datara_events TO service_role;


--
-- Name: COLUMN datara_events.status; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(status),UPDATE(status) ON TABLE public.datara_events TO service_role;


--
-- Name: COLUMN datara_events.published_at; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(published_at) ON TABLE public.datara_events TO service_role;


--
-- Name: COLUMN datara_events.scheduler_claim_token; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(scheduler_claim_token),UPDATE(scheduler_claim_token) ON TABLE public.datara_events TO service_role;


--
-- Name: COLUMN datara_events.scheduler_claimed_until; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(scheduler_claimed_until),UPDATE(scheduler_claimed_until) ON TABLE public.datara_events TO service_role;


--
-- Name: COLUMN datara_events.updated_by; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(updated_by) ON TABLE public.datara_events TO service_role;


--
-- Name: COLUMN datara_events.landscape_banner_bucket; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(landscape_banner_bucket),UPDATE(landscape_banner_bucket) ON TABLE public.datara_events TO service_role;


--
-- Name: COLUMN datara_events.landscape_banner_path; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(landscape_banner_path),UPDATE(landscape_banner_path) ON TABLE public.datara_events TO service_role;


--
-- Name: COLUMN datara_events.landscape_banner_external_url; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(landscape_banner_external_url) ON TABLE public.datara_events TO service_role;


--
-- Name: COLUMN datara_events.portrait_banner_bucket; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(portrait_banner_bucket),UPDATE(portrait_banner_bucket) ON TABLE public.datara_events TO service_role;


--
-- Name: COLUMN datara_events.portrait_banner_path; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(portrait_banner_path),UPDATE(portrait_banner_path) ON TABLE public.datara_events TO service_role;


--
-- Name: COLUMN datara_events.portrait_banner_external_url; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(portrait_banner_external_url) ON TABLE public.datara_events TO service_role;


--
-- Name: TABLE datara_gallery; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.datara_gallery TO authenticated;


--
-- Name: COLUMN datara_gallery.id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(id) ON TABLE public.datara_gallery TO service_role;


--
-- Name: COLUMN datara_gallery.media_bucket; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(media_bucket),UPDATE(media_bucket) ON TABLE public.datara_gallery TO service_role;


--
-- Name: COLUMN datara_gallery.media_path; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(media_path),UPDATE(media_path) ON TABLE public.datara_gallery TO service_role;


--
-- Name: COLUMN datara_gallery.thumbnail_bucket; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(thumbnail_bucket),UPDATE(thumbnail_bucket) ON TABLE public.datara_gallery TO service_role;


--
-- Name: COLUMN datara_gallery.thumbnail_path; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(thumbnail_path),UPDATE(thumbnail_path) ON TABLE public.datara_gallery TO service_role;


--
-- Name: COLUMN datara_gallery.mime_type; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(mime_type) ON TABLE public.datara_gallery TO service_role;


--
-- Name: COLUMN datara_gallery.file_size_bytes; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(file_size_bytes) ON TABLE public.datara_gallery TO service_role;


--
-- Name: COLUMN datara_gallery.width; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(width) ON TABLE public.datara_gallery TO service_role;


--
-- Name: COLUMN datara_gallery.height; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(height) ON TABLE public.datara_gallery TO service_role;


--
-- Name: COLUMN datara_gallery.duration_seconds; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(duration_seconds) ON TABLE public.datara_gallery TO service_role;


--
-- Name: COLUMN datara_gallery.status; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(status) ON TABLE public.datara_gallery TO service_role;


--
-- Name: COLUMN datara_gallery.updated_by; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(updated_by) ON TABLE public.datara_gallery TO service_role;


--
-- Name: TABLE datara_partners; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.datara_partners TO authenticated;


--
-- Name: COLUMN datara_partners.id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(id) ON TABLE public.datara_partners TO service_role;


--
-- Name: COLUMN datara_partners.logo_bucket; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(logo_bucket),UPDATE(logo_bucket) ON TABLE public.datara_partners TO service_role;


--
-- Name: COLUMN datara_partners.logo_path; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(logo_path),UPDATE(logo_path) ON TABLE public.datara_partners TO service_role;


--
-- Name: COLUMN datara_partners.logo_external_url; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(logo_external_url) ON TABLE public.datara_partners TO service_role;


--
-- Name: COLUMN datara_partners.status; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(status) ON TABLE public.datara_partners TO service_role;


--
-- Name: COLUMN datara_partners.updated_by; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(updated_by) ON TABLE public.datara_partners TO service_role;


--
-- Name: TABLE datara_public_events; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.datara_public_events TO anon;
GRANT SELECT ON TABLE public.datara_public_events TO authenticated;


--
-- Name: TABLE datara_public_announcements; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.datara_public_announcements TO anon;
GRANT SELECT ON TABLE public.datara_public_announcements TO authenticated;


--
-- Name: TABLE datara_public_artists; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.datara_public_artists TO anon;
GRANT SELECT ON TABLE public.datara_public_artists TO authenticated;


--
-- Name: TABLE datara_public_award_categories; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.datara_public_award_categories TO anon;
GRANT SELECT ON TABLE public.datara_public_award_categories TO authenticated;


--
-- Name: TABLE datara_public_awardees; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.datara_public_awardees TO anon;
GRANT SELECT ON TABLE public.datara_public_awardees TO authenticated;


--
-- Name: TABLE datara_public_event_pages; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.datara_public_event_pages TO anon;
GRANT SELECT ON TABLE public.datara_public_event_pages TO authenticated;


--
-- Name: TABLE datara_public_gallery; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.datara_public_gallery TO anon;
GRANT SELECT ON TABLE public.datara_public_gallery TO authenticated;


--
-- Name: TABLE datara_public_partners; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.datara_public_partners TO anon;
GRANT SELECT ON TABLE public.datara_public_partners TO authenticated;


--
-- Name: TABLE datara_schedules; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.datara_schedules TO authenticated;


--
-- Name: TABLE datara_public_schedules; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.datara_public_schedules TO anon;
GRANT SELECT ON TABLE public.datara_public_schedules TO authenticated;


--
-- Name: TABLE datara_site_settings; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.datara_site_settings TO authenticated;


--
-- Name: TABLE datara_public_site_settings; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.datara_public_site_settings TO anon;
GRANT SELECT ON TABLE public.datara_public_site_settings TO authenticated;


--
-- Name: TABLE datara_technical_pre_events; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.datara_technical_pre_events TO authenticated;


--
-- Name: COLUMN datara_technical_pre_events.id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(id) ON TABLE public.datara_technical_pre_events TO service_role;


--
-- Name: COLUMN datara_technical_pre_events.poster_bucket; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(poster_bucket),UPDATE(poster_bucket) ON TABLE public.datara_technical_pre_events TO service_role;


--
-- Name: COLUMN datara_technical_pre_events.poster_path; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(poster_path),UPDATE(poster_path) ON TABLE public.datara_technical_pre_events TO service_role;


--
-- Name: COLUMN datara_technical_pre_events.poster_external_url; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(poster_external_url) ON TABLE public.datara_technical_pre_events TO service_role;


--
-- Name: COLUMN datara_technical_pre_events.landscape_banner_bucket; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(landscape_banner_bucket),UPDATE(landscape_banner_bucket) ON TABLE public.datara_technical_pre_events TO service_role;


--
-- Name: COLUMN datara_technical_pre_events.landscape_banner_path; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(landscape_banner_path),UPDATE(landscape_banner_path) ON TABLE public.datara_technical_pre_events TO service_role;


--
-- Name: COLUMN datara_technical_pre_events.landscape_banner_external_url; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(landscape_banner_external_url) ON TABLE public.datara_technical_pre_events TO service_role;


--
-- Name: COLUMN datara_technical_pre_events.portrait_banner_bucket; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(portrait_banner_bucket),UPDATE(portrait_banner_bucket) ON TABLE public.datara_technical_pre_events TO service_role;


--
-- Name: COLUMN datara_technical_pre_events.portrait_banner_path; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(portrait_banner_path),UPDATE(portrait_banner_path) ON TABLE public.datara_technical_pre_events TO service_role;


--
-- Name: COLUMN datara_technical_pre_events.portrait_banner_external_url; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(portrait_banner_external_url) ON TABLE public.datara_technical_pre_events TO service_role;


--
-- Name: COLUMN datara_technical_pre_events.status; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(status) ON TABLE public.datara_technical_pre_events TO service_role;


--
-- Name: COLUMN datara_technical_pre_events.updated_by; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(updated_by) ON TABLE public.datara_technical_pre_events TO service_role;


--
-- Name: TABLE datara_public_technical_pre_events; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.datara_public_technical_pre_events TO anon;
GRANT SELECT ON TABLE public.datara_public_technical_pre_events TO authenticated;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO service_role;


--
-- PostgreSQL database dump complete
--



-- ============================================================================
-- DATARA Storage Buckets & Policies (from 20261211155930_datara_initial_schema.sql)
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'datara-public-media',
  'datara-public-media',
  TRUE,
  52428800,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'datara-private-staging',
  'datara-private-staging',
  FALSE,
  52428800,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Datara public media admin select" ON storage.objects;
CREATE POLICY "Datara public media admin select" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'datara-public-media' AND public.is_datara_admin());

DROP POLICY IF EXISTS "Datara staging admin select" ON storage.objects;
CREATE POLICY "Datara staging admin select" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'datara-private-staging' AND public.is_datara_admin());
