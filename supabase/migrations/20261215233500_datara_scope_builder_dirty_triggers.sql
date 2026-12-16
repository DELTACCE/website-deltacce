BEGIN;

-- Scope Builder dirty-page tracking so metadata-only updates (updated_by,
-- updated_at, created_by, created_at — e.g. ON DELETE SET NULL when an Auth
-- user is removed) do not falsely mark published Event Builder pages dirty,
-- while preserving INSERT, DELETE, and all content/media/order UPDATE checks.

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

REVOKE ALL ON FUNCTION public.datara_mark_event_page_dirty_from_child()
  FROM PUBLIC, anon, authenticated, service_role;

COMMIT;
