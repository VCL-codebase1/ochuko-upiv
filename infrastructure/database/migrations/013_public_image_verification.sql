-- Bounded idempotency gate for public image verification. Authoritative decoding and
-- verification remain unavailable, so the service fails closed with 503. The API role
-- receives no direct access to idempotency records.
CREATE FUNCTION ochuko.verify_image_request(
  p_key text, p_hash bytea, p_document uuid, p_locale text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, ochuko
AS $$
DECLARE
  v_existing ochuko.idempotency_records%ROWTYPE;
BEGIN
  IF p_key IS NULL OR length(p_key) < 16 OR length(p_key) > 128
     OR p_hash IS NULL OR octet_length(p_hash) <> 32
     OR p_document IS NULL OR p_locale IS NULL
     OR p_locale NOT IN ('en', 'pcm', 'yo', 'ha', 'ig') THEN
    RAISE EXCEPTION 'invalid_verification_request' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_existing
  FROM ochuko.idempotency_records
  WHERE principal_id IS NULL AND organization_id IS NULL
    AND idempotency_key = p_key
  FOR UPDATE;

  IF FOUND THEN
    IF v_existing.request_hash <> p_hash THEN
      RAISE EXCEPTION 'idempotency_conflict' USING ERRCODE = '23P01';
    END IF;
    RETURN;
  END IF;

  INSERT INTO ochuko.idempotency_records(
    principal_id, organization_id, idempotency_key, request_hash,
    response_status, response_body, state, expires_at)
  VALUES (NULL, NULL, p_key, p_hash, 503,
    jsonb_build_object('status', 'verification_unavailable',
      'statusLabel', 'Verification unavailable'),
    'completed', now() + interval '24 hours');
END;
$$;

REVOKE ALL ON FUNCTION ochuko.verify_image_request(text, bytea, uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ochuko.verify_image_request(text, bytea, uuid, text) TO ochuko_app;
