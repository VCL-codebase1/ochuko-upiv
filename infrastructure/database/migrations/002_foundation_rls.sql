-- Local implementation of the v1.1 design note. The referenced upstream patch was not supplied.
ALTER TABLE ochuko.evidence_documents FORCE ROW LEVEL SECURITY;
ALTER TABLE ochuko.products FORCE ROW LEVEL SECURITY;
ALTER TABLE ochuko.production_batches FORCE ROW LEVEL SECURITY;
ALTER TABLE ochuko.serialization_jobs FORCE ROW LEVEL SECURITY;
ALTER TABLE ochuko.serialized_items FORCE ROW LEVEL SECURITY;
ALTER TABLE ochuko.aggregation_units FORCE ROW LEVEL SECURITY;
ALTER TABLE ochuko.import_consignments FORCE ROW LEVEL SECURITY;
ALTER TABLE ochuko.impact_metrics FORCE ROW LEVEL SECURITY;

REVOKE ALL ON SCHEMA ochuko FROM PUBLIC;
GRANT USAGE ON SCHEMA ochuko TO ochuko_app;
