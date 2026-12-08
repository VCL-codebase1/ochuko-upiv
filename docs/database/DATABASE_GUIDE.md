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
