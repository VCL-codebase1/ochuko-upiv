-- Identity sessions are deliberately outside tenant RLS. Only narrow functions are callable by the API role.
CREATE TABLE ochuko.identity_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES ochuko.app_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  mfa_verified_at timestamptz,
  CHECK (expires_at > created_at)
);
CREATE INDEX identity_sessions_user_active ON ochuko.identity_sessions(user_id,expires_at) WHERE revoked_at IS NULL;
CREATE TABLE ochuko.identity_refresh_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES ochuko.identity_sessions(id) ON DELETE CASCADE,
  token_digest bytea NOT NULL UNIQUE CHECK (octet_length(token_digest)=32),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  CHECK (expires_at > created_at)
);
CREATE INDEX identity_refresh_tokens_session ON ochuko.identity_refresh_tokens(session_id);
ALTER TABLE ochuko.identity_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE ochuko.identity_refresh_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ochuko.identity_sessions,ochuko.identity_refresh_tokens FROM PUBLIC,ochuko_app;

CREATE FUNCTION ochuko.identity_session_active(p_session uuid,p_user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path=pg_catalog,ochuko AS $$
  SELECT EXISTS(SELECT 1 FROM ochuko.identity_sessions s
    JOIN ochuko.app_users u ON u.id=s.user_id
    WHERE s.id=p_session AND s.user_id=p_user AND s.revoked_at IS NULL
      AND s.expires_at>now() AND u.status='active')
$$;
REVOKE ALL ON FUNCTION ochuko.identity_session_active(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ochuko.identity_session_active(uuid,uuid) TO ochuko_app;

-- Return an outcome instead of throwing on reuse: the revocation must commit.
CREATE FUNCTION ochuko.identity_rotate_refresh(p_old bytea,p_new bytea,p_new_expires timestamptz)
RETURNS TABLE(outcome text,session_id uuid,user_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,ochuko AS $$
DECLARE t ochuko.identity_refresh_tokens%ROWTYPE;
DECLARE s ochuko.identity_sessions%ROWTYPE;
BEGIN
  IF p_old IS NULL OR p_new IS NULL OR p_new_expires IS NULL
    OR octet_length(p_old)<>32 OR octet_length(p_new)<>32 OR p_old=p_new THEN
    RETURN QUERY SELECT 'invalid'::text,NULL::uuid,NULL::uuid; RETURN;
  END IF;
  SELECT * INTO t FROM ochuko.identity_refresh_tokens WHERE token_digest=p_old FOR UPDATE;
  IF NOT FOUND THEN
    RETURN QUERY SELECT 'invalid'::text,NULL::uuid,NULL::uuid; RETURN;
  END IF;
  SELECT * INTO s FROM ochuko.identity_sessions WHERE id=t.session_id FOR UPDATE;
  IF t.consumed_at IS NOT NULL THEN
    UPDATE ochuko.identity_sessions SET revoked_at=COALESCE(revoked_at,now()) WHERE id=s.id;
    RETURN QUERY SELECT 'reused'::text,s.id,s.user_id; RETURN;
  END IF;
  IF s.revoked_at IS NOT NULL OR s.expires_at<=now() OR t.expires_at<=now()
    OR NOT EXISTS(SELECT 1 FROM ochuko.app_users u WHERE u.id=s.user_id AND u.status='active') THEN
    RETURN QUERY SELECT 'invalid'::text,NULL::uuid,NULL::uuid; RETURN;
  END IF;
  IF p_new_expires<=now() OR p_new_expires>s.expires_at THEN
    RETURN QUERY SELECT 'invalid'::text,NULL::uuid,NULL::uuid; RETURN;
  END IF;
  UPDATE ochuko.identity_refresh_tokens SET consumed_at=now() WHERE id=t.id;
  INSERT INTO ochuko.identity_refresh_tokens(session_id,token_digest,expires_at)
    VALUES(s.id,p_new,p_new_expires);
  RETURN QUERY SELECT 'rotated'::text,s.id,s.user_id;
END $$;
REVOKE ALL ON FUNCTION ochuko.identity_rotate_refresh(bytea,bytea,timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ochuko.identity_rotate_refresh(bytea,bytea,timestamptz) TO ochuko_app;

CREATE FUNCTION ochuko.identity_revoke_session(p_session uuid,p_user uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,ochuko AS $$
BEGIN
  UPDATE ochuko.identity_sessions SET revoked_at=COALESCE(revoked_at,now())
    WHERE id=p_session AND user_id=p_user AND revoked_at IS NULL;
  RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION ochuko.identity_revoke_session(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ochuko.identity_revoke_session(uuid,uuid) TO ochuko_app;
