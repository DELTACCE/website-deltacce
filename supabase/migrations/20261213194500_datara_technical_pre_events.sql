BEGIN;

CREATE TABLE IF NOT EXISTS public.datara_technical_pre_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_event_id UUID NOT NULL REFERENCES public.datara_events(id) ON DELETE RESTRICT,
  title VARCHAR(200) NOT NULL
    CHECK (pg_catalog.char_length(pg_catalog.btrim(title)) >= 2),
  slug VARCHAR(120) UNIQUE NOT NULL
    CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  competition_type VARCHAR(100),
  short_description TEXT,
  description TEXT,
  poster_bucket VARCHAR(60)
    CHECK (poster_bucket IS NULL OR poster_bucket IN ('datara-public-media', 'datara-private-staging')),
  poster_path TEXT,
  poster_external_url TEXT
    CHECK (poster_external_url IS NULL OR poster_external_url ~* '^https?://[^\s/$.?#].[^\s]*$'),
  poster_alt VARCHAR(255),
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
  competition_date DATE,
  start_time TIME,
  end_time TIME,
  timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
  venue VARCHAR(255),
  eligibility VARCHAR(255),
  max_team_size INT
    CHECK (max_team_size IS NULL OR (max_team_size >= 1 AND max_team_size <= 50)),
  rules_and_guidelines TEXT,
  participation_instructions TEXT,
  highlights TEXT,
  prize_info TEXT,
  additional_details TEXT,
  registration_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  registration_url TEXT
    CHECK (registration_url IS NULL OR registration_url ~* '^https?://[^\s/$.?#].[^\s]*$'),
  registration_deadline TIMESTAMPTZ,
  registration_instructions TEXT,
  coordinator_name VARCHAR(150),
  coordinator_email VARCHAR(255)
    CHECK (coordinator_email IS NULL OR coordinator_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  coordinator_phone VARCHAR(30)
    CHECK (coordinator_phone IS NULL OR pg_catalog.char_length(pg_catalog.btrim(coordinator_phone)) BETWEEN 7 AND 30),
  display_order INT NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published', 'unpublished', 'archived')),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_datara_tech_pre_events_time_order
    CHECK (end_time IS NULL OR start_time IS NULL OR end_time >= start_time),
  CONSTRAINT chk_datara_tech_pre_events_poster_pair
    CHECK ((poster_bucket IS NULL) = (poster_path IS NULL)),
  CONSTRAINT chk_datara_tech_pre_events_landscape_pair
    CHECK ((landscape_banner_bucket IS NULL) = (landscape_banner_path IS NULL)),
  CONSTRAINT chk_datara_tech_pre_events_portrait_pair
    CHECK ((portrait_banner_bucket IS NULL) = (portrait_banner_path IS NULL)),
  CONSTRAINT chk_datara_tech_pre_events_no_staging_when_published
    CHECK (
      status <> 'published'
      OR (
        poster_bucket IS DISTINCT FROM 'datara-private-staging'
        AND landscape_banner_bucket IS DISTINCT FROM 'datara-private-staging'
        AND portrait_banner_bucket IS DISTINCT FROM 'datara-private-staging'
      )
    )
);

CREATE INDEX IF NOT EXISTS idx_datara_tech_pre_events_parent_order
  ON public.datara_technical_pre_events(parent_event_id, status, display_order ASC, competition_date ASC, start_time ASC);

CREATE INDEX IF NOT EXISTS idx_datara_tech_pre_events_status
  ON public.datara_technical_pre_events(status);

DROP TRIGGER IF EXISTS trg_datara_technical_pre_events_updated_at ON public.datara_technical_pre_events;
CREATE TRIGGER trg_datara_technical_pre_events_updated_at
  BEFORE INSERT OR UPDATE ON public.datara_technical_pre_events
  FOR EACH ROW EXECUTE FUNCTION public.datara_set_updated_at();

DROP TRIGGER IF EXISTS trg_datara_technical_pre_events_actor ON public.datara_technical_pre_events;
CREATE TRIGGER trg_datara_technical_pre_events_actor
  BEFORE INSERT OR UPDATE ON public.datara_technical_pre_events
  FOR EACH ROW EXECUTE FUNCTION public.datara_stamp_actor();

DROP TRIGGER IF EXISTS trg_datara_technical_pre_events_audit ON public.datara_technical_pre_events;
CREATE TRIGGER trg_datara_technical_pre_events_audit
  AFTER INSERT OR UPDATE OR DELETE ON public.datara_technical_pre_events
  FOR EACH ROW EXECUTE FUNCTION public.datara_log_admin_action();

REVOKE ALL ON public.datara_technical_pre_events FROM PUBLIC, anon, authenticated, service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.datara_technical_pre_events TO authenticated;

GRANT SELECT (
  id, status,
  poster_bucket, poster_path,
  landscape_banner_bucket, landscape_banner_path,
  portrait_banner_bucket, portrait_banner_path
),
UPDATE (
  poster_bucket, poster_path, poster_external_url,
  landscape_banner_bucket, landscape_banner_path, landscape_banner_external_url,
  portrait_banner_bucket, portrait_banner_path, portrait_banner_external_url,
  updated_by
) ON public.datara_technical_pre_events TO service_role;

ALTER TABLE public.datara_technical_pre_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage all datara technical pre-events" ON public.datara_technical_pre_events;
CREATE POLICY "Admins manage all datara technical pre-events" ON public.datara_technical_pre_events
  FOR ALL TO authenticated
  USING (public.has_datara_role(ARRAY['super_admin', 'admin']))
  WITH CHECK (public.has_datara_role(ARRAY['super_admin', 'admin']));

DROP POLICY IF EXISTS "Editors read datara technical pre-events" ON public.datara_technical_pre_events;
CREATE POLICY "Editors read datara technical pre-events" ON public.datara_technical_pre_events
  FOR SELECT TO authenticated
  USING (public.has_datara_role(ARRAY['editor']));

DROP POLICY IF EXISTS "Editors insert draft technical pre-events" ON public.datara_technical_pre_events;
CREATE POLICY "Editors insert draft technical pre-events" ON public.datara_technical_pre_events
  FOR INSERT TO authenticated
  WITH CHECK (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

DROP POLICY IF EXISTS "Editors update draft technical pre-events" ON public.datara_technical_pre_events;
CREATE POLICY "Editors update draft technical pre-events" ON public.datara_technical_pre_events
  FOR UPDATE TO authenticated
  USING (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'))
  WITH CHECK (public.has_datara_role(ARRAY['editor']) AND status IN ('draft', 'unpublished'));

CREATE OR REPLACE VIEW public.datara_public_technical_pre_events
WITH (security_barrier = true) AS
SELECT
  c.id,
  c.parent_event_id,
  c.title,
  c.slug,
  c.competition_type,
  c.short_description,
  c.description,
  c.poster_bucket,
  c.poster_path,
  c.poster_external_url,
  c.poster_alt,
  c.landscape_banner_bucket,
  c.landscape_banner_path,
  c.landscape_banner_external_url,
  c.landscape_banner_alt,
  c.portrait_banner_bucket,
  c.portrait_banner_path,
  c.portrait_banner_external_url,
  c.portrait_banner_alt,
  c.competition_date,
  c.start_time,
  c.end_time,
  c.timezone,
  c.venue,
  c.eligibility,
  c.max_team_size,
  c.rules_and_guidelines,
  c.participation_instructions,
  c.highlights,
  c.prize_info,
  c.additional_details,
  c.registration_enabled,
  c.registration_url,
  c.registration_deadline,
  c.registration_instructions,
  c.coordinator_name,
  c.coordinator_email,
  c.coordinator_phone,
  c.display_order
FROM public.datara_technical_pre_events AS c
WHERE c.status = 'published'
  AND c.poster_bucket IS DISTINCT FROM 'datara-private-staging'
  AND c.landscape_banner_bucket IS DISTINCT FROM 'datara-private-staging'
  AND c.portrait_banner_bucket IS DISTINCT FROM 'datara-private-staging'
  AND EXISTS (
    SELECT 1
    FROM public.datara_public_events AS e
    WHERE e.id = c.parent_event_id
  );

ALTER VIEW public.datara_public_technical_pre_events OWNER TO postgres;

REVOKE ALL ON public.datara_public_technical_pre_events FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.datara_public_technical_pre_events TO anon, authenticated;

COMMIT;
