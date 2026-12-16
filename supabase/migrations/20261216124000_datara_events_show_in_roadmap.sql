-- Add show_in_roadmap flag to datara_events and expose it through datara_public_events.

BEGIN;

ALTER TABLE public.datara_events
  ADD COLUMN IF NOT EXISTS show_in_roadmap BOOLEAN NOT NULL DEFAULT true;

CREATE OR REPLACE VIEW public.datara_public_events
WITH (security_barrier = true) AS
SELECT
  id, slug, title, subtitle, category, short_description, description,
  poster_bucket, poster_path, poster_external_url, poster_alt,
  start_at, end_at, date_label, timezone, venue, eligibility,
  registration_url, is_featured, display_order, status, published_at,
  additional_details,
  landscape_banner_bucket, landscape_banner_path, landscape_banner_external_url, landscape_banner_alt,
  portrait_banner_bucket, portrait_banner_path, portrait_banner_external_url, portrait_banner_alt,
  show_in_roadmap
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
