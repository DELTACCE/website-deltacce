-- ============================================================================
-- DATARA '27 — Idempotent Local Development Seed Script
-- ============================================================================
-- Deterministic UUID prefix: 00000000-0000-4027-8000-000000000xxx
-- Safe to run repeatedly against the local Supabase database without creating
-- duplicates or overwriting unrelated DATARA/DELTA content.
--
-- Precondition: Run after applying migrations in `supabase/migrations/`.
-- Storage fixture: Upload `supabase/seed-assets/datara-seed-fixture.png` to
-- `datara-public-media` at `seed/datara-seed-fixture.png` (see supabase/README.md).
-- Cleanup: Use `supabase/seed_datara_cleanup.sql` + `supabase storage rm`.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 0. SEED UUID / KEY COLLISION GUARD (All 5 seeded content tables)
--    Allows idempotent re-runs of previously seeded rows (`created_by IS NULL`
--    and `updated_by IS NULL` with exact matching key/title/slug) while
--    aborting with an explicit exception if any unrelated or admin-owned row
--    collides with deterministic seed UUIDs or slugs.
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_conflict RECORD;
BEGIN
  -- Events (deterministic IDs and slugs)
  WITH expected(id, slug) AS (
    VALUES
      ('00000000-0000-4027-8000-000000000101'::UUID, 'department-day'),
      ('00000000-0000-4027-8000-000000000102'::UUID, 'women-in-excellence'),
      ('00000000-0000-4027-8000-000000000103'::UUID, 'proshow'),
      ('00000000-0000-4027-8000-000000000104'::UUID, 'pre-events'),
      ('00000000-0000-4027-8000-000000000105'::UUID, 'hacknsky'),
      ('00000000-0000-4027-8000-000000000106'::UUID, 'seed-test-event-draft'),
      ('00000000-0000-4027-8000-000000000107'::UUID, 'seed-test-event-unpublished'),
      ('00000000-0000-4027-8000-000000000108'::UUID, 'seed-test-event-archived'),
      ('00000000-0000-4027-8000-000000000109'::UUID, 'seed-test-event-scheduled-due'),
      ('00000000-0000-4027-8000-000000000110'::UUID, 'seed-test-event-scheduled-future')
  )
  SELECT e.id, e.slug AS conflict_key
  INTO v_conflict
  FROM public.datara_events AS e
  LEFT JOIN expected AS exp ON exp.id = e.id
  WHERE (
      e.id IN (SELECT id FROM expected)
      AND (e.slug IS DISTINCT FROM exp.slug OR e.created_by IS NOT NULL OR e.updated_by IS NOT NULL)
    )
    OR (
      e.slug IN (SELECT slug FROM expected)
      AND e.id IS DISTINCT FROM (SELECT id FROM expected WHERE slug = e.slug)
    )
  LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'Seed aborted: unrelated datara_events record (id=%, slug=%) conflicts with deterministic DATARA seed keys.', v_conflict.id, v_conflict.conflict_key;
  END IF;

  -- Schedules (deterministic IDs and titles)
  WITH expected(id, title) AS (
    VALUES
      ('00000000-0000-4027-8000-000000000201'::UUID, 'DATARA ''27 Official Launch'),
      ('00000000-0000-4027-8000-000000000202'::UUID, 'Technical Pre-Events Begin'),
      ('00000000-0000-4027-8000-000000000203'::UUID, 'Internal Hackathon Qualifier'),
      ('00000000-0000-4027-8000-000000000204'::UUID, 'Curtain Raiser'),
      ('00000000-0000-4027-8000-000000000205'::UUID, 'Department Day & DISHA ''27 (Women in Excellence)'),
      ('00000000-0000-4027-8000-000000000206'::UUID, 'Pro Show — Live Musical Performance'),
      ('00000000-0000-4027-8000-000000000207'::UUID, 'HACKnSKY — Innovation Beyond Boundaries'),
      ('00000000-0000-4027-8000-000000000208'::UUID, 'SEED TEST SCHEDULE — Draft Entry'),
      ('00000000-0000-4027-8000-000000000209'::UUID, 'SEED TEST SCHEDULE — Unpublished Entry'),
      ('00000000-0000-4027-8000-000000000210'::UUID, 'SEED TEST SCHEDULE — Archived Entry')
  )
  SELECT s.id, s.title AS conflict_key
  INTO v_conflict
  FROM public.datara_schedules AS s
  LEFT JOIN expected AS exp ON exp.id = s.id
  WHERE s.id IN (SELECT id FROM expected)
    AND (s.title IS DISTINCT FROM exp.title OR s.created_by IS NOT NULL OR s.updated_by IS NOT NULL)
  LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'Seed aborted: unrelated datara_schedules record (id=%, title=%) conflicts with deterministic DATARA seed IDs.', v_conflict.id, v_conflict.conflict_key;
  END IF;

  -- Announcements (deterministic IDs and slugs)
  WITH expected(id, slug) AS (
    VALUES
      ('00000000-0000-4027-8000-000000000301'::UUID, 'datara-27-official-dates-announced'),
      ('00000000-0000-4027-8000-000000000302'::UUID, 'technical-pre-events-commence-15-december-2026'),
      ('00000000-0000-4027-8000-000000000303'::UUID, 'seed-test-announcement-draft'),
      ('00000000-0000-4027-8000-000000000304'::UUID, 'seed-test-announcement-scheduled-future'),
      ('00000000-0000-4027-8000-000000000305'::UUID, 'seed-test-announcement-scheduled-due'),
      ('00000000-0000-4027-8000-000000000306'::UUID, 'seed-test-announcement-archived'),
      ('00000000-0000-4027-8000-000000000307'::UUID, 'seed-test-announcement-expired')
  )
  SELECT a.id, a.slug AS conflict_key
  INTO v_conflict
  FROM public.datara_announcements AS a
  LEFT JOIN expected AS exp ON exp.id = a.id
  WHERE (
      a.id IN (SELECT id FROM expected)
      AND (a.slug IS DISTINCT FROM exp.slug OR a.created_by IS NOT NULL OR a.updated_by IS NOT NULL)
    )
    OR (
      a.slug IN (SELECT slug FROM expected)
      AND a.id IS DISTINCT FROM (SELECT id FROM expected WHERE slug = a.slug)
    )
  LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'Seed aborted: unrelated datara_announcements record (id=%, slug=%) conflicts with deterministic DATARA seed keys.', v_conflict.id, v_conflict.conflict_key;
  END IF;

  -- Partners (deterministic IDs and names)
  WITH expected(id, name) AS (
    VALUES
      ('00000000-0000-4027-8000-000000000401'::UUID, 'SEED TEST PARTNER — Published Partner Fixture'),
      ('00000000-0000-4027-8000-000000000402'::UUID, 'SEED TEST PARTNER — Draft Sponsor Fixture'),
      ('00000000-0000-4027-8000-000000000403'::UUID, 'SEED TEST PARTNER — Archived Community Fixture')
  )
  SELECT p.id, p.name AS conflict_key
  INTO v_conflict
  FROM public.datara_partners AS p
  LEFT JOIN expected AS exp ON exp.id = p.id
  WHERE p.id IN (SELECT id FROM expected)
    AND (p.name IS DISTINCT FROM exp.name OR p.created_by IS NOT NULL OR p.updated_by IS NOT NULL)
  LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'Seed aborted: unrelated datara_partners record (id=%, name=%) conflicts with deterministic DATARA seed IDs.', v_conflict.id, v_conflict.conflict_key;
  END IF;

  -- Gallery (deterministic IDs and titles)
  WITH expected(id, title) AS (
    VALUES
      ('00000000-0000-4027-8000-000000000501'::UUID, 'SEED TEST GALLERY — Confirmed Published Fixture'),
      ('00000000-0000-4027-8000-000000000502'::UUID, 'SEED TEST GALLERY — Unconfirmed Published Fixture'),
      ('00000000-0000-4027-8000-000000000503'::UUID, 'SEED TEST GALLERY — Draft Fixture')
  )
  SELECT g.id, g.title AS conflict_key
  INTO v_conflict
  FROM public.datara_gallery AS g
  LEFT JOIN expected AS exp ON exp.id = g.id
  WHERE g.id IN (SELECT id FROM expected)
    AND (g.title IS DISTINCT FROM exp.title OR g.created_by IS NOT NULL OR g.updated_by IS NOT NULL)
  LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'Seed aborted: unrelated datara_gallery record (id=%, title=%) conflicts with deterministic DATARA seed IDs.', v_conflict.id, v_conflict.conflict_key;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 1. EVENTS (10 deterministic records across all 5 DB visibility states)
--    - 5 published flagship/programme events matching frontend/src/datara/data/events.js
--    - 1 draft, 1 unpublished, 1 archived, 1 scheduled-due, 1 scheduled-future
-- ----------------------------------------------------------------------------
INSERT INTO public.datara_events (
  id,
  slug,
  title,
  subtitle,
  category,
  short_description,
  description,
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
  published_at
)
VALUES
  (
    '00000000-0000-4027-8000-000000000101',
    'department-day',
    'Department Day',
    'Celebrating Our Journey.',
    'main_event',
    'A celebration of departmental excellence, achievements and future aspirations, bringing together students, faculty and distinguished guests.',
    '10 AM – 1 PM · Christ College of Engineering. A celebration of departmental excellence, achievements and future aspirations, bringing together students, faculty and distinguished guests.',
    '2027-01-16 10:00:00+05:30',
    '2027-01-16 13:00:00+05:30',
    '16 January 2027',
    'Asia/Kolkata',
    'Christ College of Engineering',
    NULL,
    NULL,
    TRUE,
    1,
    'published',
    '2026-12-10 09:00:00+05:30'
  ),
  (
    '00000000-0000-4027-8000-000000000102',
    'women-in-excellence',
    'DISHA ''27 — Women in Excellence',
    'Women in Excellence.',
    'award_ceremony',
    'Honouring inspiring women for their remarkable achievements, leadership and contributions across diverse professional fields.',
    '5 Award Categories · During Department Day (10:00 AM – 1:00 PM) at Christ College of Engineering. Honouring inspiring women for their remarkable achievements, leadership and contributions across diverse professional fields.',
    '2027-01-16 10:00:00+05:30',
    '2027-01-16 13:00:00+05:30',
    '16 January 2027',
    'Asia/Kolkata',
    'Christ College of Engineering',
    NULL,
    NULL,
    TRUE,
    2,
    'published',
    '2026-12-10 09:00:00+05:30'
  ),
  (
    '00000000-0000-4027-8000-000000000103',
    'proshow',
    'Pro Show',
    'Feel the Energy.',
    'entertainment',
    'An electrifying live musical experience celebrating creativity, entertainment and the vibrant spirit of DATARA ’27.',
    '2 PM – 3:30 PM · Live Musical Performance at Christ College of Engineering. An electrifying live musical experience celebrating creativity, entertainment and the vibrant spirit of DATARA ’27.',
    '2027-01-16 14:00:00+05:30',
    '2027-01-16 15:30:00+05:30',
    '16 January 2027',
    'Asia/Kolkata',
    'Christ College of Engineering',
    NULL,
    NULL,
    TRUE,
    3,
    'published',
    '2026-12-10 09:00:00+05:30'
  ),
  (
    '00000000-0000-4027-8000-000000000104',
    'pre-events',
    'Technical Pre-Events',
    'The Build-Up to DATARA ''27.',
    'pre_event',
    'Technical competitions, collaborative challenges and innovation-driven pre-events leading up to DATARA ’27 Main Day.',
    '15 December 2026 Onwards · Technical competitions, collaborative challenges and innovation-driven pre-events leading up to DATARA ’27 Main Day.',
    '2026-12-15 00:00:00+05:30',
    NULL,
    '15 December 2026 onwards',
    'Asia/Kolkata',
    'To Be Announced',
    NULL,
    NULL,
    TRUE,
    4,
    'published',
    '2026-12-10 09:00:00+05:30'
  ),
  (
    '00000000-0000-4027-8000-000000000105',
    'hacknsky',
    'HACKnSKY',
    'Innovation Beyond Boundaries.',
    'main_event',
    'A national-level overnight destination hackathon featuring a signature cable-car final phase.',
    '20 Teams · 2 Destinations · ₹50,000 Prize Pool. A national-level overnight destination hackathon featuring a signature cable-car final phase at Riveredge Resort & Sky Storm.',
    '2027-01-22 00:00:00+05:30',
    '2027-01-23 23:59:59+05:30',
    '22–23 January 2027',
    'Asia/Kolkata',
    'Riveredge Resort & Sky Storm',
    NULL,
    'https://www.hacknsky.in/',
    TRUE,
    5,
    'published',
    '2026-12-10 09:00:00+05:30'
  ),
  (
    '00000000-0000-4027-8000-000000000106',
    'seed-test-event-draft',
    'SEED TEST EVENT — Draft State',
    'Internal visibility verification fixture',
    'general',
    'Seed fixture verifying draft events remain hidden from public views.',
    NULL,
    NULL,
    NULL,
    'To Be Announced',
    'Asia/Kolkata',
    'To Be Announced',
    NULL,
    NULL,
    FALSE,
    91,
    'draft',
    NULL
  ),
  (
    '00000000-0000-4027-8000-000000000107',
    'seed-test-event-unpublished',
    'SEED TEST EVENT — Unpublished State',
    'Internal visibility verification fixture',
    'general',
    'Seed fixture verifying unpublished events remain hidden from public views.',
    NULL,
    NULL,
    NULL,
    'To Be Announced',
    'Asia/Kolkata',
    'To Be Announced',
    NULL,
    NULL,
    FALSE,
    92,
    'unpublished',
    NULL
  ),
  (
    '00000000-0000-4027-8000-000000000108',
    'seed-test-event-archived',
    'SEED TEST EVENT — Archived State',
    'Internal visibility verification fixture',
    'general',
    'Seed fixture verifying archived events remain hidden from public views.',
    NULL,
    NULL,
    NULL,
    'To Be Announced',
    'Asia/Kolkata',
    'To Be Announced',
    NULL,
    NULL,
    FALSE,
    93,
    'archived',
    NULL
  ),
  (
    '00000000-0000-4027-8000-000000000109',
    'seed-test-event-scheduled-due',
    'SEED TEST EVENT — Scheduled Due',
    'Internal visibility verification fixture',
    'general',
    'Seed fixture verifying due scheduled events become visible in datara_public_events.',
    NULL,
    NULL,
    NULL,
    'To Be Announced',
    'Asia/Kolkata',
    'To Be Announced',
    NULL,
    NULL,
    FALSE,
    94,
    'scheduled',
    NOW() - INTERVAL '2 hours'
  ),
  (
    '00000000-0000-4027-8000-000000000110',
    'seed-test-event-scheduled-future',
    'SEED TEST EVENT — Scheduled Future',
    'Internal visibility verification fixture',
    'general',
    'Seed fixture verifying future scheduled events remain hidden until published_at.',
    NULL,
    NULL,
    NULL,
    'To Be Announced',
    'Asia/Kolkata',
    'To Be Announced',
    NULL,
    NULL,
    FALSE,
    95,
    'scheduled',
    NOW() + INTERVAL '7 days'
  )
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug,
  title = EXCLUDED.title,
  subtitle = EXCLUDED.subtitle,
  category = EXCLUDED.category,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  start_at = EXCLUDED.start_at,
  end_at = EXCLUDED.end_at,
  date_label = EXCLUDED.date_label,
  timezone = EXCLUDED.timezone,
  venue = EXCLUDED.venue,
  eligibility = EXCLUDED.eligibility,
  registration_url = EXCLUDED.registration_url,
  is_featured = EXCLUDED.is_featured,
  display_order = EXCLUDED.display_order,
  status = EXCLUDED.status,
  published_at = EXCLUDED.published_at;

-- ----------------------------------------------------------------------------
-- 2. SCHEDULES (10 deterministic records)
--    - 7 published entries copied from frontend/src/datara/data/schedule.js
--      (4 linked to published events, 3 standalone with event_id = NULL)
--    - 1 draft, 1 unpublished, 1 archived
-- ----------------------------------------------------------------------------
INSERT INTO public.datara_schedules (
  id,
  event_id,
  title,
  description,
  start_at,
  end_at,
  time_label,
  timezone,
  venue,
  speaker_or_lead,
  display_order,
  status
)
VALUES
  (
    '00000000-0000-4027-8000-000000000201',
    NULL,
    'DATARA ''27 Official Launch',
    'Official launch of DATARA ’27 — Data Science Department Fest 2027.',
    NULL,
    NULL,
    '14 December 2026 · To Be Announced',
    'Asia/Kolkata',
    'Christ College of Engineering (Autonomous), Irinjalakuda',
    NULL,
    1,
    'published'
  ),
  (
    '00000000-0000-4027-8000-000000000202',
    '00000000-0000-4027-8000-000000000104',
    'Technical Pre-Events Begin',
    'Technical competitions, collaborative challenges and innovation-driven pre-events.',
    NULL,
    NULL,
    '15 December 2026 onwards · To Be Announced',
    'Asia/Kolkata',
    'To Be Announced',
    NULL,
    2,
    'published'
  ),
  (
    '00000000-0000-4027-8000-000000000203',
    NULL,
    'Internal Hackathon Qualifier',
    'Internal qualifier round leading into HACKnSKY.',
    NULL,
    NULL,
    '09 January 2027 · To Be Announced',
    'Asia/Kolkata',
    'Christ College of Engineering (Autonomous), Irinjalakuda',
    NULL,
    3,
    'published'
  ),
  (
    '00000000-0000-4027-8000-000000000204',
    NULL,
    'Curtain Raiser',
    'Official Curtain Raiser leading up to DATARA ''27 Main Day.',
    NULL,
    NULL,
    '14 January 2027 · To Be Announced',
    'Asia/Kolkata',
    'Christ College of Engineering (Autonomous), Irinjalakuda',
    NULL,
    4,
    'published'
  ),
  (
    '00000000-0000-4027-8000-000000000205',
    '00000000-0000-4027-8000-000000000101',
    'Department Day & DISHA ''27 (Women in Excellence)',
    'Celebrating departmental excellence and honouring inspiring women across 5 award categories.',
    '2027-01-16 10:00:00+05:30',
    '2027-01-16 13:00:00+05:30',
    '10:00 AM – 1:00 PM',
    'Asia/Kolkata',
    'Christ College of Engineering',
    NULL,
    5,
    'published'
  ),
  (
    '00000000-0000-4027-8000-000000000206',
    '00000000-0000-4027-8000-000000000103',
    'Pro Show — Live Musical Performance',
    'An electrifying live musical experience celebrating creativity, entertainment and the vibrant spirit of DATARA ’27.',
    '2027-01-16 14:00:00+05:30',
    '2027-01-16 15:30:00+05:30',
    '2:00 PM – 3:30 PM',
    'Asia/Kolkata',
    'Christ College of Engineering',
    NULL,
    6,
    'published'
  ),
  (
    '00000000-0000-4027-8000-000000000207',
    '00000000-0000-4027-8000-000000000105',
    'HACKnSKY — Innovation Beyond Boundaries',
    'National-level overnight destination hackathon featuring 20 teams across 2 destinations, ₹50,000 prize pool, and a signature cable-car final phase.',
    NULL,
    NULL,
    '22–23 January 2027 · Overnight',
    'Asia/Kolkata',
    'Riveredge Resort & Sky Storm',
    NULL,
    7,
    'published'
  ),
  (
    '00000000-0000-4027-8000-000000000208',
    NULL,
    'SEED TEST SCHEDULE — Draft Entry',
    'Seed fixture verifying draft schedules remain hidden from public views.',
    NULL,
    NULL,
    'To Be Announced',
    'Asia/Kolkata',
    'To Be Announced',
    NULL,
    91,
    'draft'
  ),
  (
    '00000000-0000-4027-8000-000000000209',
    '00000000-0000-4027-8000-000000000101',
    'SEED TEST SCHEDULE — Unpublished Entry',
    'Seed fixture verifying unpublished schedules remain hidden from public views.',
    NULL,
    NULL,
    'To Be Announced',
    'Asia/Kolkata',
    'Christ College of Engineering',
    NULL,
    92,
    'unpublished'
  ),
  (
    '00000000-0000-4027-8000-000000000210',
    NULL,
    'SEED TEST SCHEDULE — Archived Entry',
    'Seed fixture verifying archived schedules remain hidden from public views.',
    NULL,
    NULL,
    'To Be Announced',
    'Asia/Kolkata',
    'To Be Announced',
    NULL,
    93,
    'archived'
  )
ON CONFLICT (id) DO UPDATE SET
  event_id = EXCLUDED.event_id,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  start_at = EXCLUDED.start_at,
  end_at = EXCLUDED.end_at,
  time_label = EXCLUDED.time_label,
  timezone = EXCLUDED.timezone,
  venue = EXCLUDED.venue,
  speaker_or_lead = EXCLUDED.speaker_or_lead,
  display_order = EXCLUDED.display_order,
  status = EXCLUDED.status;

-- ----------------------------------------------------------------------------
-- 3. ANNOUNCEMENTS (7 deterministic records)
--    - 2 published entries copied from frontend/src/datara/data/announcements.js
--      (1 pinned, 1 unpinned)
--    - 1 draft, 1 scheduled-future, 1 scheduled-due, 1 archived, 1 expired
-- ----------------------------------------------------------------------------
INSERT INTO public.datara_announcements (
  id,
  event_id,
  title,
  slug,
  summary,
  body,
  category,
  is_pinned,
  status,
  published_at,
  expires_at
)
VALUES
  (
    '00000000-0000-4027-8000-000000000301',
    NULL,
    'DATARA ''27 Official Dates Announced',
    'datara-27-official-dates-announced',
    'DATARA ''27 runs from 14 December 2026 to 23 January 2027, with Main Day on 16 January 2027.',
    'DATARA ''27 runs from 14 December 2026 to 23 January 2027, with Main Day on 16 January 2027.',
    'important_notice',
    TRUE,
    'published',
    '2026-12-10 09:00:00+05:30',
    NULL
  ),
  (
    '00000000-0000-4027-8000-000000000302',
    '00000000-0000-4027-8000-000000000104',
    'Technical Pre-events Commence 15 December 2026',
    'technical-pre-events-commence-15-december-2026',
    'Individual pre-event details, venues, and registration links will be published here as they are confirmed.',
    'Individual pre-event details, venues, and registration links will be published here as they are confirmed.',
    'event_update',
    FALSE,
    'published',
    '2026-12-10 09:00:00+05:30',
    NULL
  ),
  (
    '00000000-0000-4027-8000-000000000303',
    NULL,
    'SEED TEST ANNOUNCEMENT — Draft State',
    'seed-test-announcement-draft',
    'Seed fixture verifying draft announcements remain hidden from public views.',
    'Seed fixture verifying draft announcements remain hidden from public views.',
    'general',
    FALSE,
    'draft',
    NULL,
    NULL
  ),
  (
    '00000000-0000-4027-8000-000000000304',
    NULL,
    'SEED TEST ANNOUNCEMENT — Scheduled Future',
    'seed-test-announcement-scheduled-future',
    'Seed fixture verifying future scheduled announcements stay hidden until published_at.',
    'Seed fixture verifying future scheduled announcements stay hidden until published_at.',
    'schedule_update',
    FALSE,
    'scheduled',
    NOW() + INTERVAL '7 days',
    NULL
  ),
  (
    '00000000-0000-4027-8000-000000000305',
    NULL,
    'SEED TEST ANNOUNCEMENT — Scheduled Due',
    'seed-test-announcement-scheduled-due',
    'Seed fixture verifying due scheduled announcements appear in datara_public_announcements.',
    'Seed fixture verifying due scheduled announcements appear in datara_public_announcements.',
    'general',
    FALSE,
    'scheduled',
    NOW() - INTERVAL '2 hours',
    NULL
  ),
  (
    '00000000-0000-4027-8000-000000000306',
    NULL,
    'SEED TEST ANNOUNCEMENT — Archived State',
    'seed-test-announcement-archived',
    'Seed fixture verifying archived announcements remain hidden from public views.',
    'Seed fixture verifying archived announcements remain hidden from public views.',
    'general',
    FALSE,
    'archived',
    '2026-12-01 09:00:00+05:30',
    NULL
  ),
  (
    '00000000-0000-4027-8000-000000000307',
    NULL,
    'SEED TEST ANNOUNCEMENT — Expired Notice',
    'seed-test-announcement-expired',
    'Seed fixture verifying published announcements with expires_at in the past remain hidden.',
    'Seed fixture verifying published announcements with expires_at in the past remain hidden.',
    'registration',
    FALSE,
    'published',
    NOW() - INTERVAL '3 days',
    NOW() - INTERVAL '1 hour'
  )
ON CONFLICT (id) DO UPDATE SET
  event_id = EXCLUDED.event_id,
  title = EXCLUDED.title,
  slug = EXCLUDED.slug,
  summary = EXCLUDED.summary,
  body = EXCLUDED.body,
  category = EXCLUDED.category,
  is_pinned = EXCLUDED.is_pinned,
  status = EXCLUDED.status,
  published_at = EXCLUDED.published_at,
  expires_at = EXCLUDED.expires_at;

-- ----------------------------------------------------------------------------
-- 4. PARTNERS (Exactly 3 SEED TEST PARTNER records: published, draft, archived)
-- ----------------------------------------------------------------------------
INSERT INTO public.datara_partners (
  id,
  name,
  partner_type,
  tier,
  logo_alt,
  description,
  display_order,
  status
)
VALUES
  (
    '00000000-0000-4027-8000-000000000401',
    'SEED TEST PARTNER — Published Partner Fixture',
    'partner',
    'Seed Test Tier',
    'Placeholder logo description for SEED TEST PARTNER published fixture',
    'Synthetic seed fixture verifying published partner visibility.',
    1,
    'published'
  ),
  (
    '00000000-0000-4027-8000-000000000402',
    'SEED TEST PARTNER — Draft Sponsor Fixture',
    'sponsor',
    'Seed Test Tier',
    'Placeholder logo description for SEED TEST PARTNER draft fixture',
    'Synthetic seed fixture verifying draft partners remain hidden.',
    2,
    'draft'
  ),
  (
    '00000000-0000-4027-8000-000000000403',
    'SEED TEST PARTNER — Archived Community Fixture',
    'community',
    'Seed Test Tier',
    'Placeholder logo description for SEED TEST PARTNER archived fixture',
    'Synthetic seed fixture verifying archived partners remain hidden.',
    3,
    'archived'
  )
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  partner_type = EXCLUDED.partner_type,
  tier = EXCLUDED.tier,
  logo_alt = EXCLUDED.logo_alt,
  description = EXCLUDED.description,
  display_order = EXCLUDED.display_order,
  status = EXCLUDED.status;

-- ----------------------------------------------------------------------------
-- 5. GALLERY (3 deterministic records pointing to local PNG seed fixture)
--    - 1 published with permission_confirmed = TRUE (visible)
--    - 1 published with permission_confirmed = FALSE (hidden by view)
--    - 1 draft (hidden by view)
--    Requires `supabase/seed-assets/datara-seed-fixture.png` uploaded to
--    `datara-public-media` at `seed/datara-seed-fixture.png`.
-- ----------------------------------------------------------------------------
INSERT INTO public.datara_gallery (
  id,
  event_id,
  title,
  caption,
  alt_text,
  media_type,
  album_or_category,
  media_bucket,
  media_path,
  mime_type,
  file_size_bytes,
  width,
  height,
  permission_confirmed,
  is_featured,
  display_order,
  status
)
VALUES
  (
    '00000000-0000-4027-8000-000000000501',
    '00000000-0000-4027-8000-000000000101',
    'SEED TEST GALLERY — Confirmed Published Fixture',
    'Approved seed fixture linked to Department Day.',
    'DATARA 27 geometric seed fixture graphic in purple, yellow, and magenta',
    'image',
    'seed-verification',
    'datara-public-media',
    'seed/datara-seed-fixture.png',
    'image/png',
    420,
    64,
    64,
    TRUE,
    TRUE,
    1,
    'published'
  ),
  (
    '00000000-0000-4027-8000-000000000502',
    '00000000-0000-4027-8000-000000000101',
    'SEED TEST GALLERY — Unconfirmed Published Fixture',
    'Published record with permission_confirmed = FALSE (must stay hidden in datara_public_gallery).',
    'DATARA 27 seed fixture graphic awaiting permission confirmation',
    'image',
    'seed-verification',
    'datara-public-media',
    'seed/datara-seed-fixture.png',
    'image/png',
    420,
    64,
    64,
    FALSE,
    FALSE,
    2,
    'published'
  ),
  (
    '00000000-0000-4027-8000-000000000503',
    NULL,
    'SEED TEST GALLERY — Draft Fixture',
    'Draft gallery record (must stay hidden in datara_public_gallery).',
    'DATARA 27 draft seed fixture graphic',
    'image',
    'seed-verification',
    'datara-public-media',
    'seed/datara-seed-fixture.png',
    'image/png',
    420,
    64,
    64,
    TRUE,
    FALSE,
    3,
    'draft'
  )
ON CONFLICT (id) DO UPDATE SET
  event_id = EXCLUDED.event_id,
  title = EXCLUDED.title,
  caption = EXCLUDED.caption,
  alt_text = EXCLUDED.alt_text,
  media_type = EXCLUDED.media_type,
  album_or_category = EXCLUDED.album_or_category,
  media_bucket = EXCLUDED.media_bucket,
  media_path = EXCLUDED.media_path,
  mime_type = EXCLUDED.mime_type,
  file_size_bytes = EXCLUDED.file_size_bytes,
  width = EXCLUDED.width,
  height = EXCLUDED.height,
  permission_confirmed = EXCLUDED.permission_confirmed,
  is_featured = EXCLUDED.is_featured,
  display_order = EXCLUDED.display_order,
  status = EXCLUDED.status;

COMMIT;
