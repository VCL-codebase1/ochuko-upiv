-- Bounded identity context lookup for GET /v1/auth/context. No direct table grants.
CREATE FUNCTION ochuko.identity_auth_context(p_session uuid, p_user uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, ochuko
AS $$
  SELECT jsonb_build_object(
    'subjectId', u.id,
    'displayName', u.display_name,
    'mfaRequired', (s.mfa_verified_at IS NULL),
    'memberships', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'organizationId', m.organization_id,
        'organizationName', COALESCE(o.display_name, o.legal_name),
        'roles', COALESCE((
          SELECT jsonb_agg(r.code ORDER BY r.code)
          FROM ochuko.membership_roles mr
          JOIN ochuko.roles r ON r.id = mr.role_id
          WHERE mr.membership_id = m.id
        ), '[]'::jsonb),
        'facilityIds', COALESCE((
          SELECT jsonb_agg(mf.facility_id ORDER BY mf.facility_id)
          FROM ochuko.membership_facilities mf
          WHERE mf.membership_id = m.id
        ), '[]'::jsonb)
      ) ORDER BY m.created_at, m.id)
      FROM ochuko.organization_memberships m
      JOIN ochuko.organizations o ON o.id = m.organization_id
      WHERE m.user_id = u.id AND m.status = 'active'
    ), '[]'::jsonb)
  )
  FROM ochuko.identity_sessions s
  JOIN ochuko.app_users u ON u.id = s.user_id
  WHERE s.id = p_session
    AND s.user_id = p_user
    AND s.revoked_at IS NULL
    AND s.expires_at > now()
    AND u.status = 'active';
$$;

REVOKE ALL ON FUNCTION ochuko.identity_auth_context(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ochuko.identity_auth_context(uuid, uuid) TO ochuko_app;
