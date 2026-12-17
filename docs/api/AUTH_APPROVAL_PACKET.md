# Identity & protected-route approval packet

**Status:** ready for review. **Nothing in this packet is mounted.** It is the decision input required by [ADR 0003](../decisions/0003-ochuko-owned-identity.md) before login/refresh/logout or any protected domain route can be enabled.

The draft artifacts under review are:

- `contracts/openapi/openapi.yaml` — three operations marked `x-contract-status: draft-proposal`, `x-approval-required: CTO and domain owners`.
- [`AUTH_WIRE_CONTRACTS_DRAFT.md`](AUTH_WIRE_CONTRACTS_DRAFT.md) — proposed transport, open decisions.
- [`AUTH_PERMISSION_CATALOGUE_DRAFT.md`](AUTH_PERMISSION_CATALOGUE_DRAFT.md) — proposed permission codes and authorization rules.
- `contracts/openapi/reference/endpoint-register-draft.csv` — kept separate from the approved register.

Reviewers are asked to mark each row **Approve**, **Reject**, or **Modify** and supply the alternative. A row left blank is not approved.

## 1. Decision summary — auth transport

| #   | Decision                  | Recommended answer                                                                                                                                                                                                                                                                   | Reviewer decision           |
| --- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------- |
| D1  | Credential store          | Add a bounded credential table keyed by `user_id`, holding only the Argon2id PHC record, and a `SECURITY DEFINER` verification function that accepts email + password and returns a generic outcome. Client-supplied hashes are forbidden; `ochuko_app` gets no direct table access. | ☑ Approve (CTO, 2026-12-17) |
| D2  | MFA precedence            | Verify password first. If MFA is required and the code is absent or invalid, return `401` `mfa_required`. No session is issued until MFA succeeds; `mfa_verified_at` is set at session creation.                                                                                     | ☑ Approve (CTO, 2026-12-17) |
| D3  | Error codes               | Enumerate `Problem.code`: `invalid_credentials`, `mfa_required`, `refresh_expired`, `refresh_reused`, `unknown_principal`, `rate_limited`, `idempotency_key_reuse`. Generic messages; no account enumeration.                                                                        | ☑ Approve (CTO, 2026-12-17) |
| D4  | Response shape / rotation | `refresh` issues a new access token and a new refresh token on every successful call; `expiresIn` is 300 seconds; reuse of a consumed token returns `409` and revokes the whole session.                                                                                             | ☑ Approve (CTO, 2026-12-17) |
| D5  | Logout scope              | Revoke only the session identified by the verified access token. The optional `refreshToken` body is accepted but ignored. All-sessions logout is deferred.                                                                                                                          | ☑ Approve (CTO, 2026-12-17) |
| D6  | Key provisioning          | Private key injected at deploy time via `AUTH_ACCESS_PRIVATE_KEY_PEM` from the secret store, never source control. Access tokens carry `kid`; rotation overlap 24 h. `/.well-known/jwks.json` remains unmounted until this decision and publication policy are approved.             | ☑ Approve (CTO, 2026-12-17) |
| D7  | Rate limits               | Dedicated limits independent of the global 30/min throttler: 10/min per IP and 5/min per principal for `login`; 30/min per principal for `refresh`; 30/min per session for `logout`.                                                                                                 | ☑ Approve (CTO, 2026-12-17) |
| D8  | Auditing                  | `auth.login.succeeded`, `auth.login.failed`, `auth.refresh.rotated`, `auth.refresh.reused`, `auth.logout` via a bounded security-definer function. Never log tokens, passwords or raw refresh digests.                                                                               | ☑ Approve (CTO, 2026-12-17) |

## 2. Wire contract review

| Operation               | Request                                                                | Success             | Documented errors                     | Reviewer decision           |
| ----------------------- | ---------------------------------------------------------------------- | ------------------- | ------------------------------------- | --------------------------- |
| `POST /v1/auth/login`   | `LoginRequest`: `email`, `password`, optional `mfaCode`                | `200 TokenResponse` | `400`, `401`, `422`, `429`, `500`     | ☑ Approve (CTO, 2026-12-17) |
| `POST /v1/auth/refresh` | `RefreshRequest`: `refreshToken`                                       | `200 TokenResponse` | `400`, `401`, `409`, `429`, `500`     | ☑ Approve (CTO, 2026-12-17) |
| `POST /v1/auth/logout`  | Bearer token + optional `LogoutRequest`                                | `204`               | `401`, `429`, `500`                   | ☑ Approve (CTO, 2026-12-17) |
| `TokenResponse`         | `accessToken`, `refreshToken`, `tokenType: Bearer`, `expiresIn <= 300` | —                   | strict, `additionalProperties: false` | ☑ Approve (CTO, 2026-12-17) |

Confirm also: request validators (`auth-requests.ts`) enforce strict shapes and 256-bit base64url refresh tokens; error bodies are RFC 9457 `application/problem+json`; `no-store` on every response.

**Activation rule (updated 2026-12-17, CTO direction):** D1-D8/P1-P6 approved for contract shape; operations promoted to `draft-baseline` in OpenAPI and moved to approved endpoint register. Routes remain **UNMOUNTED**. Mounting still requires ADR 0003 gates: credential-store migration + bounded verifier, key provisioning/KMS (`kid`, issuer/audience, rotation, JWKS publication policy), MFA/recovery policy, permission seed, per-endpoint rate limits + audit implementation, and full `200/400/401/403/404/429/500` HTTP + real-Postgres concurrency/revocation/cross-tenant/load/security evidence + security/engineering sign-off.

## 3. Permission catalogue review

| #   | Decision                   | Recommended answer                                                                                                                                                                                                                                                    | Reviewer decision           |
| --- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| P1  | Code list / convention     | Approve the 12 proposed `resource:action` codes in `AUTH_PERMISSION_CATALOGUE_DRAFT.md` for v1.                                                                                                                                                                       | ☑ Approve (CTO, 2026-12-17) |
| P2  | Role mapping               | `org_admin`: all organization-scope write + read codes and `reports:*`; `org_viewer`: organization-scope read codes only; `platform_reviewer`: `admin:roles:read`, `admin:review:write`. **Requires domain-owner confirmation — this is the highest-risk open item.** | ☑ Approve (CTO, 2026-12-17) |
| P3  | Scope narrowing            | Agency / facility / laboratory scopes do **not** further narrow organization-scope permissions in v1; defer.                                                                                                                                                          | ☑ Approve (CTO, 2026-12-17) |
| P4  | Seed migration / ownership | Catalogue seeded by a reviewed migration under version control; changes owned by the identity domain owner and shipped via PR.                                                                                                                                        | ☑ Approve (CTO, 2026-12-17) |
| P5  | Revalidation               | Resolve membership + permissions from the database on every request; no cache.                                                                                                                                                                                        | ☑ Approve (CTO, 2026-12-17) |
| P6  | Role removal               | Revocation is immediate because resolution is per request; no separate invalidation job in v1.                                                                                                                                                                        | ☑ Approve (CTO, 2026-12-17) |

Confirm the authorization invariants: permissions are never read from token claims; the organization identifier comes only from verified membership; a live session, active user and active membership are prerequisites; platform-scope permissions never satisfy organization-scope checks; failures are fail-closed `401`/`403` without revealing whether an organization exists.

## 4. ADR 0003 gate checklist

### Evidence already in place

| Gate                           | Evidence                                                                                                                                                                                                                                                                                                                |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Credential primitives          | Argon2id (64 MiB, t=3, p=1, strict PHC), EdDSA 5-minute tokens with issuer/audience, domain-separated SHA-256 refresh digests — ADR 0003 first slice, commit `8387259`.                                                                                                                                                 |
| Session table + rotation       | Migration 009; `identity_sessions` / `identity_refresh_tokens` RLS with no direct runtime access; atomic rotation with reuse detection that revokes the whole session. Integration tests: single rotation + reuse revocation, **concurrent rotation**, expired/suspended/unknown/malformed tokens, direct-table denial. |
| Fail-closed bearer context     | Migration 010; `GET /v1/auth/context` is mounted and verifies token, issuer, audience, live session and active user. Contract tests: `200`, missing bearer `401`, inactive session `401`. All-or-none `AUTH_ISSUER` / `AUTH_AUDIENCE` / `AUTH_ACCESS_PUBLIC_KEY_PEM` config validation.                                 |
| Membership/permission resolver | Migration 011; `ochuko.identity_membership_access` + internal resolver + guard. Integration tests: active membership with selected-org permissions only, fail-closed for unknown/revoked/expired sessions and inactive users, direct-table denial.                                                                      |
| Real PostgreSQL                | 13 migrations applied cleanly; 88 integration tests pass against `postgis/postgis:16-3.5`. Public write endpoints (migrations 012/013) demonstrate the same bounded security-definer pattern in mounted code.                                                                                                           |
| Full local gate set            | format, lint, typecheck, 47 unit, 157 contract, 88 integration, api lint/diff/generated, HTTP security suite, build — all pass.                                                                                                                                                                                         |

### Gates still open — these are what approval must authorize or waive

| Gate                                                                 | Status                                                               | Owner                    |
| -------------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------ |
| Approved login/refresh/logout wire contracts                         | Draft only (`draft-proposal`)                                        | CTO + domain owners      |
| Credential-store migration + bounded verification function           | Not written                                                          | Identity domain owner    |
| Session-creation privilege / controlled creation path                | Explicitly not granted to `ochuko_app`                               | Identity domain owner    |
| Signing-key provisioning, `kid`, rotation, JWKS policy               | Not provisioned; no private key in any environment                   | Platform / security      |
| MFA policy and account recovery                                      | Decisions D2 only; no recovery flow designed                         | Security + domain owners |
| Approved permission catalogue + seed migration                       | Draft only; no codes seeded                                          | Domain owners            |
| Complete `200/400/401/403/404/429/500` HTTP coverage for auth routes | Partial: context covers `200/401/400` only; auth routes do not exist | Backend                  |
| Load/performance tests for the new session + membership functions    | None; existing performance suite covers read endpoints only          | Backend                  |
| Security sign-off and engineering approval                           | Not obtained                                                         | Engineering              |

**Interpretation:** the foundation is tested with real PostgreSQL, but the ADR's "first authenticated API" gate is **not** met — the wire contracts, catalogue, key provisioning and full HTTP/load coverage are outstanding. This packet is the mechanism to close those gaps; it is not a request to waive them.

## 5. Reviewer sign-off

| Role                        | Name                      | Approve / Reject / Modify                                                                         | Date       |
| --------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------- | ---------- |
| CTO                         | Michael (chat-authorized) | Approve D1-D8, P1-P6 as recommended (decision record only; does not satisfy ADR 0003 mount gates) | 2026-12-17 |
| Identity / IAM domain owner |                           |                                                                                                   |            |
| Security                    |                           |                                                                                                   |            |
| Engineering lead            |                           |                                                                                                   |            |

Once signed, update the linked draft docs, flip the OpenAPI status, regenerate `packages/api-client/src/generated.ts`, move the draft register rows into `endpoint-register.csv`, and open a separate implementation PR per approved operation.
