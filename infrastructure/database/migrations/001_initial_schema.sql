-- Ochuko initial relational schema
-- Target: PostgreSQL 16+; extensions: pgcrypto, citext, postgis.
-- This migration is a design baseline. Review privileges, retention and partitioning before production.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE SCHEMA IF NOT EXISTS ochuko;
SET search_path = ochuko, public;

CREATE TABLE app_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  identity_provider text NOT NULL,
  identity_subject text NOT NULL,
  email citext,
  phone text,
  display_name text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('invited','active','suspended','disabled')),
  mfa_enrolled boolean NOT NULL DEFAULT false,
  last_authenticated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(identity_provider, identity_subject)
);
CREATE UNIQUE INDEX ux_app_users_email ON app_users(email) WHERE email IS NOT NULL;

CREATE TABLE organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  legal_name text NOT NULL,
  display_name text,
  organization_type text NOT NULL CHECK (organization_type IN ('manufacturer','importer','distributor','retailer','wholesaler','market_association','laboratory','regulator','platform_partner')),
  registration_number text,
  country_code char(2) NOT NULL,
  email citext NOT NULL,
  phone text,
  website text,
  address jsonb NOT NULL,
  onboarding_status text NOT NULL DEFAULT 'draft' CHECK (onboarding_status IN ('draft','submitted','under_review','approved','rejected','suspended','withdrawn')),
  evidence_level smallint NOT NULL DEFAULT 0 CHECK (evidence_level BETWEEN 0 AND 5),
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_organizations_type_status ON organizations(organization_type,onboarding_status);
CREATE INDEX ix_organizations_registration ON organizations(country_code,registration_number);

CREATE TABLE roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  scope_type text NOT NULL CHECK (scope_type IN ('platform','organization','agency','facility','laboratory','consumer')),
  description text,
  privileged boolean NOT NULL DEFAULT false
);
CREATE TABLE permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  description text NOT NULL
);
CREATE TABLE role_permissions (
  role_id uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id uuid NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY(role_id,permission_id)
);
CREATE TABLE organization_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  user_id uuid NOT NULL REFERENCES app_users(id),
  status text NOT NULL DEFAULT 'invited' CHECK (status IN ('invited','active','suspended','revoked')),
  invited_by uuid REFERENCES app_users(id),
  joined_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(organization_id,user_id)
);
CREATE INDEX ix_membership_user_status ON organization_memberships(user_id,status);
CREATE TABLE membership_roles (
  membership_id uuid NOT NULL REFERENCES organization_memberships(id) ON DELETE CASCADE,
  role_id uuid NOT NULL REFERENCES roles(id),
  PRIMARY KEY(membership_id,role_id)
);
CREATE TABLE membership_facilities (
  membership_id uuid NOT NULL REFERENCES organization_memberships(id) ON DELETE CASCADE,
  facility_id uuid NOT NULL,
  PRIMARY KEY(membership_id,facility_id)
);
CREATE TABLE regulatory_agencies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid UNIQUE REFERENCES organizations(id),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  jurisdiction jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','verified','suspended'))
);
CREATE TABLE agency_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES regulatory_agencies(id),
  user_id uuid NOT NULL REFERENCES app_users(id),
  jurisdiction jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','revoked')),
  UNIQUE(agency_id,user_id)
);
CREATE TABLE organization_facilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  name text NOT NULL,
  facility_type text NOT NULL CHECK (facility_type IN ('manufacturing','warehouse','distribution','retail','laboratory','office','other')),
  gln text,
  address jsonb NOT NULL,
  location geography(Point,4326),
  contact_email citext,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(organization_id,name)
);
CREATE INDEX ix_facilities_org ON organization_facilities(organization_id);
CREATE INDEX ix_facilities_location ON organization_facilities USING gist(location);
ALTER TABLE membership_facilities ADD CONSTRAINT fk_membership_facility FOREIGN KEY(facility_id) REFERENCES organization_facilities(id);

CREATE TABLE data_source_registry (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_code text NOT NULL UNIQUE,
  source_name text NOT NULL,
  authority_type text NOT NULL CHECK (authority_type IN ('regulator','laboratory','manufacturer','importer','platform','partner','consumer')),
  source_uri text,
  trust_level text NOT NULL DEFAULT 'unassessed' CHECK (trust_level IN ('unassessed','declared','reviewed','authoritative')),
  freshness_ttl_seconds integer CHECK (freshness_ttl_seconds > 0),
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE evidence_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_organization_id uuid REFERENCES organizations(id),
  uploaded_by uuid REFERENCES app_users(id),
  storage_key text NOT NULL UNIQUE,
  original_file_name text NOT NULL,
  media_type text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0),
  sha256 bytea NOT NULL CHECK (octet_length(sha256)=32),
  purpose text NOT NULL,
  malware_status text NOT NULL DEFAULT 'pending' CHECK (malware_status IN ('pending','clean','quarantined','rejected')),
  access_classification text NOT NULL DEFAULT 'restricted' CHECK (access_classification IN ('public','internal','restricted','highly_restricted')),
  upload_status text NOT NULL DEFAULT 'initiated' CHECK (upload_status IN ('initiated','uploaded','validated','rejected','expired')),
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
CREATE INDEX ix_evidence_tenant ON evidence_documents(tenant_organization_id,created_at DESC);
CREATE TABLE evidence_validation_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  evidence_document_id uuid NOT NULL REFERENCES evidence_documents(id),
  data_source_id uuid REFERENCES data_source_registry(id),
  validation_status text NOT NULL CHECK (validation_status IN ('pending','validated','rejected','expired','revoked')),
  validation_method text NOT NULL,
  issuer_name text,
  source_reference text,
  validated_by uuid REFERENCES app_users(id),
  validated_at timestamptz,
  valid_until timestamptz,
  fresh_until timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_evidence_validation_fresh ON evidence_validation_events(evidence_document_id,fresh_until DESC);

CREATE TABLE product_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id uuid REFERENCES product_categories(id),
  code text NOT NULL UNIQUE,
  name jsonb NOT NULL,
  status text NOT NULL DEFAULT 'active'
);
CREATE TABLE products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_organization_id uuid NOT NULL REFERENCES organizations(id),
  manufacturer_organization_id uuid NOT NULL REFERENCES organizations(id),
  brand_owner_organization_id uuid REFERENCES organizations(id),
  importer_organization_id uuid REFERENCES organizations(id),
  category_id uuid NOT NULL REFERENCES product_categories(id),
  subcategory_id uuid REFERENCES product_categories(id),
  gtin text,
  country_of_origin char(2) NOT NULL,
  current_version integer NOT NULL DEFAULT 1 CHECK(current_version > 0),
  status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','submitted','under_review','approved','rejected','suspended','withdrawn')),
  evidence_level smallint NOT NULL DEFAULT 0 CHECK(evidence_level BETWEEN 0 AND 5),
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_products_owner_status ON products(owner_organization_id,status);
CREATE INDEX ix_products_manufacturer ON products(manufacturer_organization_id);
CREATE INDEX ix_products_gtin ON products(gtin) WHERE gtin IS NOT NULL;
CREATE TABLE product_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id),
  version_number integer NOT NULL CHECK(version_number > 0),
  name text NOT NULL,
  brand text,
  description text,
  packaging jsonb NOT NULL DEFAULT '{}'::jsonb,
  composition jsonb NOT NULL DEFAULT '[]'::jsonb,
  ingredients jsonb NOT NULL DEFAULT '[]'::jsonb,
  allergens jsonb NOT NULL DEFAULT '[]'::jsonb,
  warnings jsonb NOT NULL DEFAULT '[]'::jsonb,
  storage_instructions text,
  usage_instructions text,
  declared_claims jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','submitted','under_review','approved','rejected','superseded')),
  effective_from timestamptz,
  effective_until timestamptz,
  submitted_at timestamptz,
  approved_at timestamptz,
  created_by uuid REFERENCES app_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(product_id,version_number)
);
CREATE INDEX ix_product_versions_current ON product_versions(product_id,status,effective_from DESC);
CREATE TABLE product_regulatory_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id),
  authority_id uuid NOT NULL REFERENCES regulatory_agencies(id),
  data_source_id uuid REFERENCES data_source_registry(id),
  record_type text NOT NULL,
  registration_number text,
  status text NOT NULL CHECK(status IN ('declared','pending_validation','valid','expired','suspended','revoked','rejected')),
  issued_at date,
  valid_from date,
  valid_until date,
  source_reference text NOT NULL,
  validation_method text,
  validated_at timestamptz,
  fresh_until timestamptz,
  evidence_document_id uuid REFERENCES evidence_documents(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_product_regulatory_product ON product_regulatory_records(product_id,status);
CREATE TABLE product_certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id),
  evidence_document_id uuid NOT NULL REFERENCES evidence_documents(id),
  issuer text,
  certificate_type text NOT NULL,
  certificate_number text,
  valid_from date,
  valid_until date,
  validation_status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE product_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id),
  evidence_document_id uuid NOT NULL REFERENCES evidence_documents(id),
  image_type text NOT NULL DEFAULT 'packaging',
  is_public boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0
);

CREATE TABLE production_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_organization_id uuid NOT NULL REFERENCES organizations(id),
  product_id uuid NOT NULL REFERENCES products(id),
  facility_id uuid REFERENCES organization_facilities(id),
  batch_number text NOT NULL,
  manufacture_date date,
  expiry_date date,
  planned_quantity bigint NOT NULL CHECK(planned_quantity > 0),
  status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','submitted','under_review','released','rejected','suspended','closed')),
  quality_released_by uuid REFERENCES app_users(id),
  quality_released_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(owner_organization_id,product_id,batch_number),
  CHECK(expiry_date IS NULL OR manufacture_date IS NULL OR expiry_date >= manufacture_date)
);
CREATE INDEX ix_batches_product_status ON production_batches(product_id,status);
CREATE TABLE import_consignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  importer_organization_id uuid NOT NULL REFERENCES organizations(id),
  manufacturer_organization_id uuid REFERENCES organizations(id),
  product_id uuid NOT NULL REFERENCES products(id),
  reference text NOT NULL,
  shipment_reference text,
  country_of_origin char(2) NOT NULL,
  arrival_date date,
  batch_number text,
  expiry_date date,
  quantity bigint NOT NULL CHECK(quantity > 0),
  unit_of_measure text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','submitted','under_review','approved','rejected','released','closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(importer_organization_id,reference)
);
CREATE INDEX ix_consignments_importer_status ON import_consignments(importer_organization_id,status);

CREATE TABLE signing_key_metadata (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key_id text NOT NULL UNIQUE,
  algorithm text NOT NULL CHECK(algorithm IN ('EdDSA')),
  curve text NOT NULL CHECK(curve IN ('Ed25519')),
  public_jwk jsonb NOT NULL,
  kms_key_reference text NOT NULL,
  key_status text NOT NULL CHECK(key_status IN ('pending','active','retiring','retired','compromised')),
  not_before timestamptz NOT NULL,
  not_after timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  activated_at timestamptz,
  retired_at timestamptz,
  CHECK(NOT (public_jwk ? 'd'))
);
CREATE UNIQUE INDEX ux_one_active_signing_key ON signing_key_metadata(key_status) WHERE key_status='active';

CREATE TABLE serialization_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_organization_id uuid NOT NULL REFERENCES organizations(id),
  product_id uuid NOT NULL REFERENCES products(id),
  batch_id uuid NOT NULL REFERENCES production_batches(id),
  facility_id uuid REFERENCES organization_facilities(id),
  requested_by uuid NOT NULL REFERENCES app_users(id),
  requested_quantity bigint NOT NULL CHECK(requested_quantity > 0),
  generated_quantity bigint NOT NULL DEFAULT 0 CHECK(generated_quantity >= 0),
  exported_quantity bigint NOT NULL DEFAULT 0 CHECK(exported_quantity >= 0),
  printed_quantity bigint NOT NULL DEFAULT 0 CHECK(printed_quantity >= 0),
  applied_quantity bigint NOT NULL DEFAULT 0 CHECK(applied_quantity >= 0),
  rejected_quantity bigint NOT NULL DEFAULT 0 CHECK(rejected_quantity >= 0),
  voided_quantity bigint NOT NULL DEFAULT 0 CHECK(voided_quantity >= 0),
  unused_quantity bigint NOT NULL DEFAULT 0 CHECK(unused_quantity >= 0),
  status text NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','validating','queued','generating','generated','exported','reconciliation_pending','completed','failed','cancelled')),
  idempotency_key text NOT NULL,
  request_hash bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  UNIQUE(owner_organization_id,idempotency_key),
  CHECK(generated_quantity <= requested_quantity)
);
CREATE INDEX ix_serialization_jobs_batch ON serialization_jobs(batch_id,status);
CREATE TABLE serialized_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_organization_id uuid NOT NULL REFERENCES organizations(id),
  product_id uuid NOT NULL REFERENCES products(id),
  batch_id uuid NOT NULL REFERENCES production_batches(id),
  job_id uuid NOT NULL REFERENCES serialization_jobs(id),
  token_digest bytea NOT NULL CHECK(octet_length(token_digest)=32),
  digest_key_version smallint NOT NULL DEFAULT 1,
  signing_key_id text NOT NULL REFERENCES signing_key_metadata(key_id),
  signature_bytes bytea NOT NULL,
  signature_algorithm text NOT NULL DEFAULT 'EdDSA' CHECK(signature_algorithm='EdDSA'),
  lifecycle_state text NOT NULL DEFAULT 'generated' CHECK(lifecycle_state IN ('generated','allocated','printed_applied','quality_released','active','suspended','revoked','retired')),
  lifecycle_version integer NOT NULL DEFAULT 1,
  manufacture_date date,
  expiry_date date,
  activated_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(token_digest),
  CHECK(expiry_date IS NULL OR manufacture_date IS NULL OR expiry_date >= manufacture_date)
);
CREATE INDEX ix_serialized_items_product_batch ON serialized_items(product_id,batch_id);
CREATE INDEX ix_serialized_items_owner_state ON serialized_items(owner_organization_id,lifecycle_state);
CREATE INDEX ix_serialized_items_job ON serialized_items(job_id);
CREATE TABLE item_lifecycle_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  serialized_item_id uuid NOT NULL REFERENCES serialized_items(id),
  from_state text,
  to_state text NOT NULL,
  action text NOT NULL,
  reason text NOT NULL,
  actor_user_id uuid REFERENCES app_users(id),
  evidence_document_ids uuid[] NOT NULL DEFAULT '{}',
  expected_version integer,
  resulting_version integer NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  request_id text,
  UNIQUE(serialized_item_id,resulting_version)
);
CREATE INDEX ix_item_lifecycle_history ON item_lifecycle_events(serialized_item_id,occurred_at DESC);
CREATE TABLE serialization_exports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES serialization_jobs(id),
  partner_organization_id uuid NOT NULL REFERENCES organizations(id),
  export_storage_key text NOT NULL,
  export_format text NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_by uuid NOT NULL REFERENCES app_users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE serialization_reconciliations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES serialization_jobs(id),
  printed_quantity bigint NOT NULL CHECK(printed_quantity>=0),
  applied_quantity bigint NOT NULL CHECK(applied_quantity>=0),
  rejected_quantity bigint NOT NULL CHECK(rejected_quantity>=0),
  voided_quantity bigint NOT NULL CHECK(voided_quantity>=0),
  unused_quantity bigint NOT NULL CHECK(unused_quantity>=0),
  evidence_document_ids uuid[] NOT NULL DEFAULT '{}',
  reconciled_by uuid NOT NULL REFERENCES app_users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE external_identifier_mappings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  serialized_item_id uuid NOT NULL REFERENCES serialized_items(id),
  scheme text NOT NULL,
  external_identifier text NOT NULL,
  validation_status text NOT NULL DEFAULT 'pending' CHECK(validation_status IN ('pending','validated','rejected','revoked')),
  evidence_document_ids uuid[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(scheme,external_identifier)
);
CREATE TABLE aggregation_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_organization_id uuid NOT NULL REFERENCES organizations(id),
  aggregation_identifier text NOT NULL,
  aggregation_type text NOT NULL CHECK(aggregation_type IN ('case','carton','pallet')),
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(owner_organization_id,aggregation_identifier)
);
CREATE TABLE aggregation_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  aggregation_unit_id uuid NOT NULL REFERENCES aggregation_units(id),
  serialized_item_id uuid REFERENCES serialized_items(id),
  child_aggregation_id uuid REFERENCES aggregation_units(id),
  valid_from timestamptz NOT NULL DEFAULT now(),
  valid_until timestamptz,
  CHECK((serialized_item_id IS NOT NULL)::int + (child_aggregation_id IS NOT NULL)::int = 1)
);
CREATE INDEX ix_aggregation_membership_active ON aggregation_memberships(aggregation_unit_id) WHERE valid_until IS NULL;

CREATE TABLE decision_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version text NOT NULL UNIQUE,
  policy_document jsonb NOT NULL,
  status text NOT NULL CHECK(status IN ('draft','approved','active','retired')),
  approved_by uuid REFERENCES app_users(id),
  activated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE verification_projection (
  token_digest bytea PRIMARY KEY CHECK(octet_length(token_digest)=32),
  serialized_item_id uuid NOT NULL UNIQUE REFERENCES serialized_items(id),
  public_record jsonb NOT NULL,
  item_status text NOT NULL,
  product_status text NOT NULL,
  batch_status text NOT NULL,
  active_recall boolean NOT NULL DEFAULT false,
  active_safety_alert boolean NOT NULL DEFAULT false,
  critical_source_checked_at timestamptz NOT NULL,
  critical_source_fresh_until timestamptz NOT NULL,
  source_version bigint NOT NULL,
  projection_version bigint NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_verification_projection_freshness ON verification_projection(critical_source_fresh_until);
CREATE TABLE verification_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_digest bytea,
  outcome text NOT NULL CHECK(outcome IN ('verified','suspicious','confirmed_counterfeit','recalled','expired','unregistered','inactive','revoked','verification_unavailable','invalid_identifier')),
  decision_policy_id uuid REFERENCES decision_policies(id),
  request_id text NOT NULL,
  locale text,
  network_fingerprint bytea,
  coarse_location geography(Point,4326),
  location_permission_granted boolean NOT NULL DEFAULT false,
  client_channel text NOT NULL CHECK(client_channel IN ('mobile','web','sms','api','other')),
  checked_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_verification_events_token_time ON verification_events(token_digest,checked_at DESC);
CREATE INDEX ix_verification_events_time ON verification_events(checked_at DESC);
CREATE TABLE risk_assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  serialized_item_id uuid REFERENCES serialized_items(id),
  assessment_type text NOT NULL,
  risk_level text NOT NULL CHECK(risk_level IN ('none','low','medium','high','unknown')),
  score numeric(6,5),
  explanation jsonb NOT NULL,
  feature_provenance jsonb NOT NULL,
  model_or_rule_version text NOT NULL,
  time_window tstzrange,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE risk_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id uuid REFERENCES risk_assessments(id),
  serialized_item_id uuid REFERENCES serialized_items(id),
  status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','under_review','dismissed','escalated','resolved')),
  disposition text,
  assigned_to uuid REFERENCES app_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);

CREATE TABLE traceability_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_identifier uuid NOT NULL,
  source_system text NOT NULL,
  source_event_identifier text NOT NULL,
  event_type text NOT NULL CHECK(event_type IN ('commissioning','packing','shipping','receiving','dispatch','transfer','sale','dispensing','return','disposal','aggregation','deaggregation')),
  event_time timestamptz NOT NULL,
  source_organization_id uuid REFERENCES organizations(id),
  destination_organization_id uuid REFERENCES organizations(id),
  source_facility_id uuid REFERENCES organization_facilities(id),
  destination_facility_id uuid REFERENCES organization_facilities(id),
  product_id uuid REFERENCES products(id),
  batch_id uuid REFERENCES production_batches(id),
  serialized_item_id uuid REFERENCES serialized_items(id),
  aggregation_unit_id uuid REFERENCES aggregation_units(id),
  quantity numeric(20,4),
  unit_of_measure text,
  location geography(Point,4326),
  actor_user_id uuid REFERENCES app_users(id),
  evidence_document_ids uuid[] NOT NULL DEFAULT '{}',
  event_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  integrity_hash bytea,
  received_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(source_system,source_event_identifier)
);
CREATE INDEX ix_trace_item_time ON traceability_events(serialized_item_id,event_time DESC);
CREATE INDEX ix_trace_batch_time ON traceability_events(batch_id,event_time DESC);
CREATE INDEX ix_trace_org_time ON traceability_events(source_organization_id,event_time DESC);

CREATE TABLE recall_notices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  initiated_by_organization_id uuid REFERENCES organizations(id),
  initiating_agency_id uuid REFERENCES regulatory_agencies(id),
  title text NOT NULL,
  reason text NOT NULL CHECK(reason IN ('safety','quality','contamination','regulatory','other')),
  description text,
  status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','under_review','approved','published','closed','cancelled')),
  effective_at timestamptz NOT NULL,
  published_at timestamptz,
  closed_at timestamptz,
  evidence_document_ids uuid[] NOT NULL DEFAULT '{}',
  created_by uuid NOT NULL REFERENCES app_users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE recall_scopes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recall_id uuid NOT NULL REFERENCES recall_notices(id),
  product_id uuid REFERENCES products(id),
  batch_id uuid REFERENCES production_batches(id),
  serialized_item_id uuid REFERENCES serialized_items(id),
  CHECK((product_id IS NOT NULL)::int + (batch_id IS NOT NULL)::int + (serialized_item_id IS NOT NULL)::int = 1)
);
CREATE INDEX ix_recall_scope_product ON recall_scopes(product_id);
CREATE INDEX ix_recall_scope_batch ON recall_scopes(batch_id);
CREATE INDEX ix_recall_scope_item ON recall_scopes(serialized_item_id);
CREATE TABLE recall_recovery_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recall_id uuid NOT NULL REFERENCES recall_notices(id),
  event_type text NOT NULL CHECK(event_type IN ('returned','recovered','disposed','remediated','released')),
  quantity numeric(20,4) NOT NULL CHECK(quantity > 0),
  unit_of_measure text NOT NULL,
  facility_id uuid REFERENCES organization_facilities(id),
  evidence_document_ids uuid[] NOT NULL DEFAULT '{}',
  occurred_at timestamptz NOT NULL,
  recorded_by uuid NOT NULL REFERENCES app_users(id),
  note text
);
CREATE TABLE recall_reconciliations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recall_id uuid NOT NULL REFERENCES recall_notices(id),
  affected_quantity bigint NOT NULL CHECK(affected_quantity>=0),
  recovered_quantity bigint NOT NULL CHECK(recovered_quantity>=0),
  disposed_quantity bigint NOT NULL CHECK(disposed_quantity>=0),
  outstanding_quantity bigint NOT NULL CHECK(outstanding_quantity>=0),
  evidence_document_ids uuid[] NOT NULL DEFAULT '{}',
  reconciled_by uuid NOT NULL REFERENCES app_users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE safety_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  authority_id uuid NOT NULL REFERENCES regulatory_agencies(id),
  title text NOT NULL,
  message text NOT NULL,
  severity text NOT NULL CHECK(severity IN ('info','warning','critical')),
  status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','withdrawn','expired')),
  effective_at timestamptz NOT NULL,
  expires_at timestamptz,
  evidence_document_ids uuid[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE safety_alert_scopes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  safety_alert_id uuid NOT NULL REFERENCES safety_alerts(id),
  product_id uuid REFERENCES products(id),
  batch_id uuid REFERENCES production_batches(id),
  serialized_item_id uuid REFERENCES serialized_items(id),
  CHECK((product_id IS NOT NULL)::int + (batch_id IS NOT NULL)::int + (serialized_item_id IS NOT NULL)::int = 1)
);

CREATE TABLE consumer_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_reference text NOT NULL UNIQUE,
  serialized_item_id uuid REFERENCES serialized_items(id),
  product_id uuid REFERENCES products(id),
  description text NOT NULL,
  purchase_location text,
  seller_name text,
  seller_address text,
  contact_email citext,
  contact_phone text,
  location geography(Point,4326),
  location_permission_granted boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'submitted' CHECK(status IN ('submitted','under_review','awaiting_evidence','assigned','investigation_in_progress','resolved','closed')),
  source_channel text NOT NULL DEFAULT 'public',
  submitted_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES app_users(id)
);
CREATE INDEX ix_consumer_reports_status ON consumer_reports(status,submitted_at DESC);
CREATE TABLE report_evidence (
  report_id uuid NOT NULL REFERENCES consumer_reports(id),
  evidence_document_id uuid NOT NULL REFERENCES evidence_documents(id),
  PRIMARY KEY(report_id,evidence_document_id)
);
CREATE TABLE investigation_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid UNIQUE REFERENCES consumer_reports(id),
  case_reference text NOT NULL UNIQUE,
  jurisdiction jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'under_review' CHECK(status IN ('under_review','awaiting_evidence','assigned','investigation_in_progress','resolved','closed')),
  finding_type text CHECK(finding_type IN ('substantiated','not_substantiated','inconclusive','referred')),
  confirmed_counterfeit boolean NOT NULL DEFAULT false,
  finding_summary text,
  assigned_to uuid REFERENCES app_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  CHECK(NOT confirmed_counterfeit OR finding_type='substantiated')
);
CREATE TABLE case_evidence (
  case_id uuid NOT NULL REFERENCES investigation_cases(id),
  evidence_document_id uuid NOT NULL REFERENCES evidence_documents(id),
  evidence_note text,
  added_by uuid REFERENCES app_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(case_id,evidence_document_id)
);
CREATE TABLE case_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES investigation_cases(id),
  assignee_user_id uuid NOT NULL REFERENCES app_users(id),
  assigned_by uuid NOT NULL REFERENCES app_users(id),
  reason text,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz
);
CREATE TABLE regulatory_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  authority_id uuid NOT NULL REFERENCES regulatory_agencies(id),
  action_type text NOT NULL,
  target_type text NOT NULL,
  target_id uuid NOT NULL,
  reason text NOT NULL,
  effective_at timestamptz NOT NULL,
  evidence_document_ids uuid[] NOT NULL DEFAULT '{}',
  created_by uuid NOT NULL REFERENCES app_users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE laboratory_profiles (
  organization_id uuid PRIMARY KEY REFERENCES organizations(id),
  accreditation_body text,
  accreditation_reference text,
  accredited_scope jsonb NOT NULL DEFAULT '[]'::jsonb,
  verified_at timestamptz,
  valid_until date,
  status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','verified','suspended','expired'))
);
CREATE TABLE laboratory_test_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  laboratory_organization_id uuid NOT NULL REFERENCES organizations(id),
  facility_id uuid REFERENCES organization_facilities(id),
  product_id uuid REFERENCES products(id),
  batch_id uuid REFERENCES production_batches(id),
  test_type text NOT NULL,
  method text NOT NULL,
  scope text,
  result text NOT NULL CHECK(result IN ('pass','fail','inconclusive','informational')),
  tested_at timestamptz NOT NULL,
  valid_until timestamptz,
  certificate_number text,
  evidence_document_id uuid NOT NULL REFERENCES evidence_documents(id),
  signed_payload jsonb,
  signature_reference text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_lab_tests_product_batch ON laboratory_test_results(product_id,batch_id,tested_at DESC);

CREATE TABLE product_passports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL UNIQUE REFERENCES products(id),
  current_version integer NOT NULL DEFAULT 1,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE passport_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  passport_id uuid NOT NULL REFERENCES product_passports(id),
  version_number integer NOT NULL,
  claim_type text NOT NULL,
  claim_value jsonb NOT NULL,
  claim_status text NOT NULL CHECK(claim_status IN ('declared','estimated','verified','unavailable')),
  evidence_document_id uuid REFERENCES evidence_documents(id),
  source_reference text,
  validated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE impact_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_organization_id uuid REFERENCES organizations(id),
  metric_code text NOT NULL,
  period_start date NOT NULL,
  period_end date NOT NULL,
  value numeric(24,6) NOT NULL,
  unit text NOT NULL,
  classification text NOT NULL CHECK(classification IN ('measured','estimated','target')),
  methodology text NOT NULL,
  baseline_reference text,
  created_by uuid REFERENCES app_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK(period_end >= period_start)
);
CREATE TABLE impact_metric_evidence (
  impact_metric_id uuid NOT NULL REFERENCES impact_metrics(id),
  evidence_document_id uuid NOT NULL REFERENCES evidence_documents(id),
  PRIMARY KEY(impact_metric_id,evidence_document_id)
);

CREATE TABLE billing_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  pricing jsonb NOT NULL,
  entitlements jsonb NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','active','retired'))
);
CREATE TABLE subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  plan_id uuid NOT NULL REFERENCES billing_plans(id),
  status text NOT NULL CHECK(status IN ('trialing','active','past_due','suspended','cancelled','expired')),
  billing_period text NOT NULL CHECK(billing_period IN ('monthly','annual')),
  currency char(3) NOT NULL,
  current_period_start timestamptz,
  current_period_end timestamptz,
  payment_provider text,
  provider_reference text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_subscriptions_org_status ON subscriptions(organization_id,status);
CREATE TABLE usage_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  usage_type text NOT NULL,
  quantity numeric(24,6) NOT NULL CHECK(quantity>=0),
  unit text NOT NULL,
  source_reference text NOT NULL,
  occurred_at timestamptz NOT NULL,
  billed_invoice_id uuid,
  UNIQUE(organization_id,usage_type,source_reference)
);
CREATE TABLE invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  invoice_number text NOT NULL UNIQUE,
  currency char(3) NOT NULL,
  subtotal_minor bigint NOT NULL,
  tax_minor bigint NOT NULL DEFAULT 0,
  total_minor bigint NOT NULL,
  status text NOT NULL CHECK(status IN ('draft','issued','paid','partially_paid','overdue','void')),
  issued_at timestamptz,
  due_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK(total_minor=subtotal_minor+tax_minor)
);
CREATE TABLE billing_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES invoices(id),
  provider text NOT NULL,
  provider_reference text,
  amount_minor bigint NOT NULL CHECK(amount_minor>0),
  currency char(3) NOT NULL,
  status text NOT NULL CHECK(status IN ('pending','succeeded','failed','reversed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(provider,provider_reference)
);
ALTER TABLE usage_records ADD CONSTRAINT fk_usage_invoice FOREIGN KEY(billed_invoice_id) REFERENCES invoices(id);

CREATE TABLE integration_clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES organizations(id),
  client_name text NOT NULL,
  credential_hash bytea NOT NULL,
  scopes text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended','revoked')),
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE webhook_endpoints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  target_url text NOT NULL,
  subscribed_events text[] NOT NULL,
  signing_secret_reference text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended','disabled')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE webhook_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  webhook_endpoint_id uuid NOT NULL REFERENCES webhook_endpoints(id),
  event_id uuid NOT NULL,
  attempt_number integer NOT NULL DEFAULT 1,
  response_status integer,
  status text NOT NULL CHECK(status IN ('pending','delivered','retrying','dead_letter')),
  next_attempt_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(webhook_endpoint_id,event_id,attempt_number)
);
CREATE TABLE notification_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  aggregate_type text NOT NULL,
  aggregate_id uuid NOT NULL,
  event_type text NOT NULL,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  attempts integer NOT NULL DEFAULT 0
);
CREATE INDEX ix_outbox_pending ON notification_outbox(created_at) WHERE published_at IS NULL;
CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id uuid REFERENCES app_users(id),
  recipient_organization_id uuid REFERENCES organizations(id),
  channel text NOT NULL CHECK(channel IN ('push','email','sms','in_app','webhook')),
  template_code text NOT NULL,
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','sent','delivered','failed','cancelled')),
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE consumer_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_users(id),
  purpose_code text NOT NULL,
  granted boolean NOT NULL,
  policy_version text NOT NULL,
  captured_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  source_channel text NOT NULL
);
CREATE INDEX ix_consents_user_purpose ON consumer_consents(user_id,purpose_code,captured_at DESC);

CREATE TABLE idempotency_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  principal_id uuid,
  organization_id uuid REFERENCES organizations(id),
  idempotency_key text NOT NULL,
  request_hash bytea NOT NULL,
  response_status integer,
  response_body jsonb,
  state text NOT NULL DEFAULT 'in_progress' CHECK(state IN ('in_progress','completed','failed')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE NULLS NOT DISTINCT(principal_id,organization_id,idempotency_key)
);
CREATE INDEX ix_idempotency_expiry ON idempotency_records(expires_at);
CREATE TABLE audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES app_users(id),
  actor_type text NOT NULL,
  organization_id uuid REFERENCES organizations(id),
  agency_id uuid REFERENCES regulatory_agencies(id),
  action text NOT NULL,
  resource_type text NOT NULL,
  resource_id uuid,
  previous_state jsonb,
  new_state jsonb,
  reason text,
  request_id text NOT NULL,
  source_ip_hash bytea,
  created_at timestamptz NOT NULL DEFAULT now(),
  integrity_hash bytea
);
CREATE INDEX ix_audit_org_time ON audit_events(organization_id,created_at DESC);
CREATE INDEX ix_audit_actor_time ON audit_events(actor_user_id,created_at DESC);
CREATE INDEX ix_audit_resource ON audit_events(resource_type,resource_id,created_at DESC);

-- Row-level security baseline for directly organization-owned tables.
-- The application must set app.current_organization_id from verified membership claims
-- on every transaction; never accept this value directly from a request body/header.
CREATE FUNCTION app_current_organization_id() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('app.current_organization_id', true),'')::uuid
$$;
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['evidence_documents','products','production_batches','serialization_jobs','serialized_items','aggregation_units','import_consignments','impact_metrics'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I USING (',t) ||
      CASE t
        WHEN 'evidence_documents' THEN 'tenant_organization_id'
        WHEN 'products' THEN 'owner_organization_id'
        WHEN 'production_batches' THEN 'owner_organization_id'
        WHEN 'serialization_jobs' THEN 'owner_organization_id'
        WHEN 'serialized_items' THEN 'owner_organization_id'
        WHEN 'aggregation_units' THEN 'owner_organization_id'
        WHEN 'import_consignments' THEN 'importer_organization_id'
        ELSE 'owner_organization_id'
      END || '=app_current_organization_id()) WITH CHECK (' ||
      CASE t
        WHEN 'evidence_documents' THEN 'tenant_organization_id'
        WHEN 'products' THEN 'owner_organization_id'
        WHEN 'production_batches' THEN 'owner_organization_id'
        WHEN 'serialization_jobs' THEN 'owner_organization_id'
        WHEN 'serialized_items' THEN 'owner_organization_id'
        WHEN 'aggregation_units' THEN 'owner_organization_id'
        WHEN 'import_consignments' THEN 'importer_organization_id'
        ELSE 'owner_organization_id'
      END || '=app_current_organization_id())';
  END LOOP;
END $$;

-- Public verification projection is a deliberately minimal read model. Do not grant
-- anonymous access to base tables; expose it only through the verification service.
COMMENT ON TABLE verification_projection IS 'Derived public-safe projection. Not authoritative. Enforce critical-source freshness before positive outcomes.';
COMMENT ON COLUMN serialized_items.token_digest IS 'HMAC-SHA-256 digest of opaque token with versioned server-held digest key; raw token is not persisted.';
COMMENT ON TABLE signing_key_metadata IS 'Public key/JWK and opaque KMS/HSM reference only. Private key material must never be stored here.';
COMMENT ON TABLE verification_events IS 'Privacy-minimized scan observations. Do not persist raw IP or precise location without lawful basis and consent.';
COMMENT ON TABLE audit_events IS 'Append-only application audit stream; restrict UPDATE/DELETE at database permission layer and export integrity checkpoints.';
COMMIT;
