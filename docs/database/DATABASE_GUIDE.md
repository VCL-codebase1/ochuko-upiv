# Database guide

The supplied migration `001_initial_schema.sql` is preserved byte for byte. `002_foundation_rls.sql` applies FORCE RLS to the eight tables from the supplied policy and gives the restricted role schema usage. It is a repository implementation of the v1.1 design note. Provision `ochuko_app` as LOGIN, NOSUPERUSER, NOBYPASSRLS, NOCREATEDB, NOCREATEROLE and outside the ownership hierarchy before applying migrations. In production, an administrator pre-creates the extensions under a controlled role. A dedicated owner/migrator manages the schema.

```sh
pnpm db:migrate
pnpm db:migrate --test
pnpm test:integration
pnpm db:seed
```

The runner takes an advisory transaction lock, checks applied file checksums/order and commits schema changes with the ledger. The runtime gets ledger read access only. The seed idempotently inserts a synthetic category in the development database. Test fixtures write only to the explicitly named test database and use rolled-back transactions.

When feature grants are added, derive tenant context from active membership and set it with `set_config('app.current_organization_id', $1, true)` inside the same transaction as protected queries. Keep the role non-owner. Complete agency, investigation, audit, billing and public-projection policies before enabling their APIs. Grant only needed SQL actions. Review cross-table consistency and ownership when a row references two tenant-owned records.

The initial schema has a unique token digest, unique batch number per organization and product, lifecycle version and idempotency uniqueness constraints. Before enabling issuance, allocate and reconcile in one transaction with a locked job row or atomic bounded update. Persist the stable item ID, digest version and signed issuance metadata in that transaction, with conflict handling for duplicate keys. Activation needs a compare-and-set on lifecycle version, an append-only event and a replayable idempotency outcome in the same commit. Contract and data owners must approve anonymous idempotency scope before implementing public mutations. Database constraints alone do not execute those application workflows.

Promote immutable ordered files from CI to staging and production. A failed migration transaction rolls back. For a deployed change, prefer a forward fix or app rollback against a compatible schema. Destructive recovery uses a verified backup and a planned traffic cutover. See [backup and recovery](../operations/BACKUP_AND_RECOVERY.md).

## Drizzle query access

The NestJS Database provider now supplies Drizzle sessions using the same node-postgres pool as raw SQL callers. Import table mappings from apps/api/src/database/schema.ts and inject Database into application services. Use the session passed to the callback for all repository queries belonging to that use case.

```ts
import { eq } from 'drizzle-orm';
import { products } from './schema';

// verifiedOrganizationId comes from an authenticated, active membership.
// Authorize the requested permission before opening the transaction.
const rows = await database.tenantTransaction(
  verifiedOrganizationId,
  (session) =>
    session
      .select()
      .from(products)
      .where(eq(products.ownerOrganizationId, verifiedOrganizationId)),
);
```

Database.tenantTransaction validates the organization UUID and applies parameterized transaction-local tenant context. The provider commits after the callback resolves, rolls back on failure and releases or discards the connection appropriately. Pass DatabaseSession to repositories explicitly. Await every query inside the callback and use that session for mutation, audit and idempotency SQL. The provider owns the transaction boundary.

Database.drizzleTransaction provides the same lifecycle for approved work without tenant context. Existing pg-based callers and audit helpers continue to use Database.transaction. If such a use case needs typed queries, wrap the callback's PoolClient with drizzle(client, { schema }) so every operation stays on that connection.

The initial mappings cover every column in organizations, product_categories and products, including custom citext and native UUID, JSONB and timestamptz mappings. SQL migrations own constraints, indexes and RLS. These query mappings are extended with each implemented domain. PostGIS geography mappings require an explicit codec and round-trip tests when adopted.

Use the existing pnpm db:migrate workflow. Keep Drizzle schema definitions synchronized with reviewed SQL changes and run pnpm test:integration to detect column drift. The mapping alignment test checks names, SQL types, nullability and default presence. Review default expressions, constraints, indexes and policy semantics in migration reviews and their behavior tests.

Runtime privileges remain explicit. The existing eight-table tenant RLS baseline applies to products. Organizations and categories require reviewed policies and grants before their runtime operations are exposed. The test suite grants temporary product access only in ochuko_test and cleans up its fixtures and grants.
