-- ============================================================================
-- DATARA '27 — Atomic Rate-Limited Enquiry Submission RPC
-- Replaces direct service_role table writes with a transactional, deadlock-free
-- SECURITY DEFINER submission function enforcing IP and email rate limits.
-- Preserves all existing authenticated admin grants and RLS policies.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.datara_submit_enquiry(
  p_enquiry_type TEXT,
  p_name TEXT,
  p_email TEXT,
  p_phone TEXT,
  p_organization_name TEXT,
  p_subject TEXT,
  p_sponsorship_interest TEXT,
  p_message TEXT,
  p_source_page TEXT,
  p_client_ip_hash TEXT,
  p_client_email_hash TEXT
)
RETURNS TABLE (
  accepted BOOLEAN,
  rate_limited BOOLEAN,
  enquiry_id UUID,
  submitted_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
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
$$;

ALTER FUNCTION public.datara_submit_enquiry(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT
) OWNER TO postgres;

REVOKE ALL ON FUNCTION public.datara_submit_enquiry(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.datara_submit_enquiry(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT
) TO service_role;

-- Remove direct column-level SELECT/INSERT grants from service_role so
-- public.datara_submit_enquiry is the sole public submission path.
REVOKE ALL ON public.datara_enquiries FROM service_role;
