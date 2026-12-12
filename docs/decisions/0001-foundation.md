# ADR 0001 Foundation decisions

**Confirmed by the implementation request.** Separate Ochuko repository, React Native, NestJS modular monolith and custom identity, PostgreSQL, Hostinger and contract-first API design.

**Engineering selections.** Use pnpm workspaces, Turbo, Expo with React Navigation, Jest, Supertest, Ajv, Maestro, Redocly and oasdiff. Import the v1 OpenAPI draft and 001 SQL unchanged as reference and migration respectively. Add explicit empty public security declarations and verification response examples to the active OpenAPI source and a separately authored FORCE RLS migration. Domain routes are adopted from the inventory as they become implementable. Initial probes use the database and service startup rather than introducing new public API routes. Adopt Caddy and a staging-only manual deployment workflow while account capabilities are checked.

**Pending decisions.** CTO and domain owners must approve the updated contract and identity operations, role/permission and jurisdiction matrix, V1-UPIC/GS1, canonical envelope and resolver, KMS/HSM custody, verification status and precedence, staging/production capacity, off-host recovery and observability. Keep production identity and signing credentials separate. Use documented code and storage interfaces while the standards direction is undecided.

The persistence decision was subsequently approved in [ADR 0002](0002-drizzle-persistence.md), adopting Drizzle with the existing pg pool and SQL migration workflow.
