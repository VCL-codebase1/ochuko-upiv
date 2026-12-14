-- Existing FORCE RLS remains authoritative. No new runtime grants or policies.
CREATE INDEX batches_owner_id_page ON ochuko.production_batches(owner_organization_id,id);
CREATE INDEX batches_owner_status_id_page ON ochuko.production_batches(owner_organization_id,status,id);
CREATE INDEX batches_owner_product_id_page ON ochuko.production_batches(owner_organization_id,product_id,id);
