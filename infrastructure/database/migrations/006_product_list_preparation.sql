-- Preparatory read layer only: no HTTP endpoint or production SELECT grants.
ALTER TABLE ochuko.product_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE ochuko.product_versions FORCE ROW LEVEL SECURITY;
CREATE POLICY product_versions_tenant_read ON ochuko.product_versions
FOR SELECT TO ochuko_app USING (
  EXISTS (
    SELECT 1 FROM ochuko.products p
    WHERE p.id = product_id
      AND p.owner_organization_id = ochuko.app_current_organization_id()
  )
);

CREATE INDEX products_owner_id_page ON ochuko.products(owner_organization_id, id);
CREATE INDEX products_owner_status_id_page ON ochuko.products(owner_organization_id, status, id);
-- Existing GTIN and (product_id,version_number) indexes support exact filtering/join.
