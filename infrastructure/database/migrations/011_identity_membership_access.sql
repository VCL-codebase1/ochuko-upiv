-- Bounded membership/permission lookup for protected organization-scoped reads.
CREATE FUNCTION ochuko.identity_membership_access(p_session uuid, p_user uuid, p_org uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, ochuko
AS $$
  SELECT CASE
    WHEN NOT EXISTS (
      SELECT 1 FROM ochuko.identity_sessions s
      JOIN ochuko.app_users u ON u.id = s.user_id
      WHERE s.id = p_session AND s.user_id = p_user
        AND s.revoked_at IS NULL AND s.expires_at > now() AND u.status = 'active'
    ) THEN NULL
    ELSE jsonb_build_object(
      'principalId', p_user,
      'organizationId', p_org,
      'active', EXISTS (
        SELECT 1 FROM ochuko.organization_memberships m
        WHERE m.organization_id = p_org AND m.user_id = p_user AND m.status = 'active'
      ),
      'permissions', COALESCE((
        SELECT jsonb_agg(DISTINCT p.code ORDER BY p.code)
        FROM ochuko.organization_memberships m
        JOIN ochuko.membership_roles mr ON mr.membership_id = m.id
        JOIN ochuko.role_permissions rp ON rp.role_id = mr.role_id
        JOIN ochuko.permissions p ON p.id = rp.permission_id
        WHERE m.organization_id = p_org AND m.user_id = p_user AND m.status = 'active'
      ), '[]'::jsonb)
    )
  END;
$$;

REVOKE ALL ON FUNCTION ochuko.identity_membership_access(uuid, uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ochuko.identity_membership_access(uuid, uuid, uuid) TO ochuko_app;

-- Least-privilege read for mounted organization profile endpoint.
GRANT SELECT (id, legal_name, display_name, organization_type, onboarding_status, registration_number, country_code, evidence_level, created_at, updated_at)
ON ochuko.organizations TO ochuko_app;
