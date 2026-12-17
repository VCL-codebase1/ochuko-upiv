-- Public suspicious-report submission. The API role receives only this bounded function:
-- no direct access to reports, cases, idempotency records or audit events.
ALTER TABLE ochuko.consumer_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE ochuko.investigation_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE ochuko.idempotency_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE ochuko.audit_events ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION ochuko.submit_public_report(p_key text, p_hash bytea, p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, ochuko
AS $$
DECLARE
  v_existing ochuko.idempotency_records%ROWTYPE;
  v_report_id uuid;
  v_report_ref text;
  v_case_ref text;
  v_response jsonb;
  v_description text;
  v_permission boolean;
BEGIN
  IF p_key IS NULL OR length(p_key) < 16 OR length(p_key) > 128
     OR p_hash IS NULL OR octet_length(p_hash) <> 32
     OR p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
    RAISE EXCEPTION 'invalid_idempotency' USING ERRCODE = '22023';
  END IF;

  v_description := nullif(btrim(p_payload ->> 'description'), '');
  IF v_description IS NULL OR length(v_description) > 5000 THEN
    RAISE EXCEPTION 'invalid_report' USING ERRCODE = '22023';
  END IF;
  v_permission := COALESCE(
    NULLIF(p_payload ->> 'locationPermissionGranted', '')::boolean, false);

  SELECT * INTO v_existing
  FROM ochuko.idempotency_records
  WHERE principal_id IS NULL AND organization_id IS NULL
    AND idempotency_key = p_key
  FOR UPDATE;

  IF FOUND THEN
    IF v_existing.request_hash <> p_hash THEN
      RAISE EXCEPTION 'idempotency_conflict' USING ERRCODE = '23P01';
    END IF;
    IF v_existing.state = 'completed' AND v_existing.response_body IS NOT NULL THEN
      RETURN v_existing.response_body;
    END IF;
  END IF;

  v_report_id := gen_random_uuid();
  v_report_ref := 'RPT-' || upper(replace(gen_random_uuid()::text, '-', ''));
  v_case_ref := 'CASE-' || upper(replace(gen_random_uuid()::text, '-', ''));

  INSERT INTO ochuko.consumer_reports(
    id, report_reference, product_id, description, purchase_location, seller_name,
    seller_address, contact_email, contact_phone, location,
    location_permission_granted, source_channel, status)
  VALUES (
    v_report_id, v_report_ref, (p_payload ->> 'productId')::uuid, v_description,
    nullif(btrim(p_payload ->> 'purchaseLocation'), ''),
    nullif(btrim(p_payload ->> 'sellerName'), ''),
    nullif(btrim(p_payload ->> 'sellerAddress'), ''),
    nullif(btrim(p_payload ->> 'contactEmail'), ''),
    nullif(btrim(p_payload ->> 'contactPhone'), ''),
    CASE WHEN v_permission AND p_payload ? 'latitude' AND p_payload ? 'longitude'
      THEN public.ST_SetSRID(
        public.ST_MakePoint(
          (p_payload ->> 'longitude')::double precision,
          (p_payload ->> 'latitude')::double precision), 4326)::public.geography
      ELSE NULL END,
    v_permission, 'public', 'submitted');

  INSERT INTO ochuko.investigation_cases(report_id, case_reference, status)
  VALUES (v_report_id, v_case_ref, 'under_review');

  INSERT INTO ochuko.audit_events(
    actor_type, action, resource_type, resource_id, new_state, request_id)
  VALUES ('public', 'report.submitted', 'consumer_report', v_report_id,
    jsonb_build_object('status', 'submitted'), p_key);

  v_response := jsonb_build_object(
    'reportId', v_report_id,
    'caseReference', v_case_ref,
    'status', 'submitted',
    'receivedAt', now(),
    'message', 'Report received for review');

  IF v_existing.id IS NULL THEN
    INSERT INTO ochuko.idempotency_records(
      principal_id, organization_id, idempotency_key, request_hash,
      response_status, response_body, state, expires_at)
    VALUES (NULL, NULL, p_key, p_hash, 202, v_response, 'completed',
      now() + interval '24 hours');
  ELSE
    UPDATE ochuko.idempotency_records
    SET request_hash = p_hash, response_status = 202, response_body = v_response,
      state = 'completed', expires_at = now() + interval '24 hours'
    WHERE id = v_existing.id;
  END IF;

  RETURN v_response;
END;
$$;

REVOKE ALL ON FUNCTION ochuko.submit_public_report(text, bytea, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ochuko.submit_public_report(text, bytea, jsonb) TO ochuko_app;
