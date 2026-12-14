-- Single verified organization scope for the preparatory profile query.
-- Identity discovery/multi-organization permissions require separate BE-1 integration.
ALTER TABLE ochuko.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE ochuko.organizations FORCE ROW LEVEL SECURITY;
CREATE POLICY organization_profile_tenant_read ON ochuko.organizations
FOR SELECT TO ochuko_app USING (id = ochuko.app_current_organization_id());
-- No production table/column grants or write policies are introduced.
