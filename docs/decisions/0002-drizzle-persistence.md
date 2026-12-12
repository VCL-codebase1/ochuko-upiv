# ADR 0002 Drizzle persistence

Accepted on 12 December 2026 following the project instruction to adopt Drizzle.

## Decision

Use Drizzle ORM 0.45.4 with node-postgres inside the existing NestJS Database provider. The provider owns one pool and closes it with the application. Drizzle sessions wrap a checked-out PoolClient inside the existing transaction boundary. Existing raw SQL transaction callers continue to use the same method and connection lifecycle.

Keep numbered SQL migrations and their checksum ledger as the authority for DDL, PostgreSQL extensions, constraints, RLS and privileges. Drizzle mappings provide query and result types. Schema changes require a reviewed SQL migration and corresponding mapping changes. The initial query mappings cover organizations, product categories and products. The integration test compares every mapped column's SQL type, nullability and default presence to the migrated database. Extend mappings and that check as domain persistence is implemented.

## Tenant transactions

Services authenticate the caller, load active membership and authorize the operation before calling Database.tenantTransaction with the verified organization UUID. This method validates UUID syntax, starts a transaction and sets app.current_organization_id using a parameterized transaction-local set_config call. Every ORM query in the use case must use the supplied session. PostgreSQL applies the policies of the restricted runtime role.

The callback's session shares the existing transaction's connection. The Database provider owns commit, rollback and release. DatabaseSession omits Drizzle’s transaction method so repositories use the provider’s boundary. Repository methods should accept DatabaseSession explicitly and pass it through related work. Keep callbacks within their transaction lifetime and await all queries. Use Database.drizzleTransaction for explicitly authorized work that does not require tenant context. The raw Database.transaction entry point supports existing pg-based helpers.

The initial schema has tenant policies on eight relations. Organizations and product categories still need their approved access model before runtime grants or business routes are enabled. A tenant session supplies context for existing policies. It does not authenticate callers or add policies to other tables.

## Consequences and validation

The backend gets typed SQL queries while retaining PostgreSQL-specific controls and the existing migration workflow. Developers maintain mappings alongside SQL and continue reviewing query plans, grants, constraints and transaction boundaries. Keep PostGIS columns in SQL until their domain mappings and codecs have integration tests.

The isolated PostgreSQL tests cover mapping alignment, typed defaults and JSON/timestamp results, citext comparison, two-tenant read/write isolation, commit and rollback, concurrent tenant contexts, connection reuse and the existing raw SQL entry point. Unit tests verify rejection before connection checkout and connection discard after rollback failure.
