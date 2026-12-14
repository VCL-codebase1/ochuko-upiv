# BE-2 Sprint 1: organization profile read-layer preparation

Target: `getOrganization`, `GET /v1/organizations/{organizationId}`. Delivery status: **authentication integration pending**. This change provides an internal profile query, explicit Organization mapping and contract/PostgreSQL/RLS/performance tests. No controller, AppModule registration or production grants are added. The HTTP route remains unmounted. PR #14's merged dev commit and applicable CI checks were verified green before implementation. Batch detail remains separate because its authoritative serialization-total integration is unresolved.

## Contract and scope

`getOrganization(session, organizationId)` receives an existing transaction session after BE-1 verifies bearer credentials, membership, permission and the selected organization. The requested UUID selects a profile; it does not set or override tenant context. The current scope is one verified organization, using Database.tenantTransaction. Multi-organization discovery, agency/delegated access and identity bootstrap are BE-1 policy/integration tasks and are not implemented here.

Migration 008 enables and forces RLS on organizations, with an app-role SELECT policy requiring row id = transaction-local organization context. No-context, foreign and missing profiles return undefined without revealing existence, for eventual generic 404 mapping. The migration adds no write policy or table/column grants; pre-existing trusted migration/administration privileges remain the operational boundary. Review and extend any future identity-discovery/multi-organization policy explicitly rather than bypassing RLS from this query. The new image readiness check requires migration 008.

The mapper emits only Organization fields: id, legalName, optional displayName, type from organization_type, status from onboarding_status, optional registrationNumber, countryCode, evidenceLevel and ISO createdAt/updatedAt. NULL optional strings are omitted; supplied empty strings and registration-number leading zeros are preserved. Email, phone, website, address and internal approval timestamp are excluded. Status/evidence metadata is returned as stored and does not grant permissions or declare regulatory approval.

## Validation and privileges

Tests validate against the actual Organization response schema, malformed identities before SQL and an unmounted route even with an untrusted bearer token. Real PostgreSQL tests verify profile mapping, every onboarding state, NULL optional values, no-context/foreign/missing cases, FORCE RLS, direct row isolation, concurrent contexts, rollback cleanup and column-level least privilege. Tests use SELECT grants only on the ten contract-relevant columns when absent, restore only grants they added and delete only their own isolated ochuko_test records. Direct contact/address reads, SELECT * and mutations are denied under those privileges.

Performance inserts 10,000 synthetic organizations in a transaction, uses the restricted role with column-only grants and verified test scope, then rolls back records and grants. Provisional budgets are 500 ms internal query/mapping and 100 ms SQL execution. The existing product/batch/public suites must pass to detect regressions from the stronger organization RLS boundary, including foreign-key behavior and ORM metadata checks. The generic database security test now explicitly requires organizations among protected tables.

## Integration pending

Before endpoint delivery, BE-1 must supply real identity/session/membership/permission handling, an approved permission name and scope selection, explicit runtime column grants, controller/error mapping, and authenticated 200/400/401/403/429/500/load/security/DAST tests. Fixture contexts are not authentication. UUID validation failures are intended for the documented 400; database failures must become generic 500 Problems. Existing public k6/HTTP security/ZAP checks are regressions only and cannot certify this future authenticated route.

Run the available local gate before pushing a draft PR to dev, then wait for applicable CI, engineering review and explicit user merge approval. Native builds should skip this backend-only diff. Keep delivery tracking Authentication integration pending. Apply migration 008 before deploying the image; rollback retains schema/RLS/data. Disabling RLS or adding broad production privileges is not a rollback procedure.
