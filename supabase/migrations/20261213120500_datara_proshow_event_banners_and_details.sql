BEGIN;

ALTER TABLE public.datara_events
  ADD COLUMN IF NOT EXISTS additional_details TEXT,
  ADD COLUMN IF NOT EXISTS landscape_banner_bucket VARCHAR(60),
  ADD COLUMN IF NOT EXISTS landscape_banner_path TEXT,
  ADD COLUMN IF NOT EXISTS landscape_banner_external_url TEXT,
  ADD COLUMN IF NOT EXISTS landscape_banner_alt VARCHAR(255),
  ADD COLUMN IF NOT EXISTS portrait_banner_bucket VARCHAR(60),
  ADD COLUMN IF NOT EXISTS portrait_banner_path TEXT,
  ADD COLUMN IF NOT EXISTS portrait_banner_external_url TEXT,
  ADD COLUMN IF NOT EXISTS portrait_banner_alt VARCHAR(255);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'datara_events_landscape_banner_bucket_check'
      AND conrelid = 'public.datara_events'::regclass
  ) THEN
    ALTER TABLE public.datara_events
      ADD CONSTRAINT datara_events_landscape_banner_bucket_check
      CHECK (
        landscape_banner_bucket IS NULL
        OR landscape_banner_bucket IN ('datara-public-media', 'datara-private-staging')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'chk_datara_events_landscape_banner_pair'
      AND conrelid = 'public.datara_events'::regclass
  ) THEN
    ALTER TABLE public.datara_events
      ADD CONSTRAINT chk_datara_events_landscape_banner_pair
      CHECK ((landscape_banner_bucket IS NULL) = (landscape_banner_path IS NULL));
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'datara_events_landscape_banner_external_url_check'
      AND conrelid = 'public.datara_events'::regclass
  ) THEN
    ALTER TABLE public.datara_events
      ADD CONSTRAINT datara_events_landscape_banner_external_url_check
      CHECK (
        landscape_banner_external_url IS NULL
        OR landscape_banner_external_url ~* '^https?://[^\s/$.?#].[^\s]*$'
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'chk_datara_events_landscape_no_staging_when_published'
      AND conrelid = 'public.datara_events'::regclass
  ) THEN
    ALTER TABLE public.datara_events
      ADD CONSTRAINT chk_datara_events_landscape_no_staging_when_published
      CHECK (
        status <> 'published'
        OR landscape_banner_bucket IS DISTINCT FROM 'datara-private-staging'
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'datara_events_portrait_banner_bucket_check'
      AND conrelid = 'public.datara_events'::regclass
  ) THEN
    ALTER TABLE public.datara_events
      ADD CONSTRAINT datara_events_portrait_banner_bucket_check
      CHECK (
        portrait_banner_bucket IS NULL
        OR portrait_banner_bucket IN ('datara-public-media', 'datara-private-staging')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'chk_datara_events_portrait_banner_pair'
      AND conrelid = 'public.datara_events'::regclass
  ) THEN
    ALTER TABLE public.datara_events
      ADD CONSTRAINT chk_datara_events_portrait_banner_pair
      CHECK ((portrait_banner_bucket IS NULL) = (portrait_banner_path IS NULL));
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'datara_events_portrait_banner_external_url_check'
      AND conrelid = 'public.datara_events'::regclass
  ) THEN
    ALTER TABLE public.datara_events
      ADD CONSTRAINT datara_events_portrait_banner_external_url_check
      CHECK (
        portrait_banner_external_url IS NULL
        OR portrait_banner_external_url ~* '^https?://[^\s/$.?#].[^\s]*$'
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'chk_datara_events_portrait_no_staging_when_published'
      AND conrelid = 'public.datara_events'::regclass
  ) THEN
    ALTER TABLE public.datara_events
      ADD CONSTRAINT chk_datara_events_portrait_no_staging_when_published
      CHECK (
        status <> 'published'
        OR portrait_banner_bucket IS DISTINCT FROM 'datara-private-staging'
      );
  END IF;
END $$;

GRANT SELECT (
  landscape_banner_bucket,
  landscape_banner_path,
  portrait_banner_bucket,
  portrait_banner_path
),
UPDATE (
  landscape_banner_bucket,
  landscape_banner_path,
  landscape_banner_external_url,
  portrait_banner_bucket,
  portrait_banner_path,
  portrait_banner_external_url
) ON public.datara_events TO service_role;

CREATE OR REPLACE VIEW public.datara_public_events
WITH (security_barrier = true) AS
SELECT
  id, slug, title, subtitle, category, short_description, description,
  poster_bucket, poster_path, poster_external_url, poster_alt,
  start_at, end_at, date_label, timezone, venue, eligibility,
  registration_url, is_featured, display_order, status, published_at,
  additional_details,
  landscape_banner_bucket, landscape_banner_path, landscape_banner_external_url, landscape_banner_alt,
  portrait_banner_bucket, portrait_banner_path, portrait_banner_external_url, portrait_banner_alt
FROM public.datara_events
WHERE status = 'published'
   OR (
     status = 'scheduled'
     AND published_at IS NOT NULL
     AND published_at <= pg_catalog.now()
     AND poster_bucket IS DISTINCT FROM 'datara-private-staging'
     AND landscape_banner_bucket IS DISTINCT FROM 'datara-private-staging'
     AND portrait_banner_bucket IS DISTINCT FROM 'datara-private-staging'
   );

ALTER VIEW public.datara_public_events OWNER TO postgres;
REVOKE ALL ON public.datara_public_events FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.datara_public_events TO anon, authenticated;

COMMIT;
