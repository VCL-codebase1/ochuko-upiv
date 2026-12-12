# System architecture

The React Native app calls NestJS over HTTPS with client types generated from OpenAPI 3.1.1. Public routes have explicit anonymous access. The future browser channel can use the same public API once the QR resolver and browser experience are approved. A Caddy edge terminates TLS on Hostinger and forwards traffic to the NestJS container. PostgreSQL is the authoritative transactional store. The proposed public-safe projection is rebuildable from authoritative events and checks freshness before a positive outcome.

The API is one process and source tree. The public verification path is an isolated module and can later run on additional instances of the same application. Add shared rate limits before scaling instances. Keep deployment topology independent of the product state models. The database models organizations, product review, regulatory records, batches, serialized items, recalls and public verification as distinct records and states.

The foundation starts only after confirming the database role and required migrations. The only mounted business operation is the draft public code lookup, which returns 503 until verification evidence and signing rules are available. See [module boundaries](MODULE_BOUNDARIES.md) and [security design](../security/CRYPTOGRAPHY_DESIGN.md).

Domain services use Drizzle repositories through the NestJS Database provider. Typed sessions share its node-postgres connection pool and transaction lifecycle. SQL migrations remain authoritative for DDL, RLS and grants. See [ADR 0002](../decisions/0002-drizzle-persistence.md) for the persistence decision and tenant transaction contract.
