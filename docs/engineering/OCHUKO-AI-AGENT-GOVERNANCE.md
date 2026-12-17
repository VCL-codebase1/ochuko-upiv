# Ochuko AI-Agent Governance (Contract-First, Strictly Governed)

**Status:** adopted operating baseline (docs). This file makes the delivery system explicit; it does not grant production approval or waive any gate.

**Adopts:** Ochuko AI-Native Engineering Standards Pack (OCH-ANSEF-001, proposed) specialized from VTL AI-Native Engineering Standards Pack (VTL-ANSEF-001, proposed). Local addenda below are authoritative where they reference concrete Ochuko repo paths/commands.

## 1. Goal

Build fast with AI agents **without** weakening contract integrity, tenant isolation, verification trust, security, or release control.

Operating model: **contract-first, small vertical slices, fail-closed, evidence-backed**.

## 2. Source of truth and precedence

| Priority | Source                                              | Location / note                                                                                                                           |
| -------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 1        | Law / binding obligations / platform security       | outside repo; never overridden                                                                                                            |
| 2        | Approved VTL/Ochuko security & governance decisions | owners recorded in decisions                                                                                                              |
| 3        | Approved Ochuko requirements (SRD) and ADRs         | SRD approval status must be confirmed; ADRs in `docs/decisions/`                                                                          |
| 4        | Approved API contract (API behaviour)               | `contracts/openapi/openapi.yaml`, `contracts/openapi/reference/endpoint-register.csv`, baseline `contracts/baselines/v1.0.0-draft.1.yaml` |
| 5        | Security/identity decisions                         | `docs/decisions/0003-ochuko-owned-identity.md`, `docs/security/SECURITY_BASELINE.md`, `docs/security/CRYPTOGRAPHY_DESIGN.md`              |
| 6        | Agent governance                                    | `AGENTS.md` (this is the operational rule)                                                                                                |
| 7        | Repo implementation/workflow                        | code, scripts, CI workflows                                                                                                               |

Rules:

- If sources conflict, stop and escalate. Do not invent an approved document.
- A draft SDD/proposal is **not** approval. Open decisions stay open until an owner approves.
- API contract + endpoint register are the wire-contract authority; do not “fix” behaviour by drifting from contract.

## 3. System map (what exists)

- **Mobile:** Expo / React Native (`apps/mobile`).
- **API:** NestJS TypeScript (`apps/api`), modular boundaries under `apps/api/src/modules/`.
- **DB:** PostgreSQL 16 + PostGIS (`docker-compose.yml`), SQL migrations (`infrastructure/database/migrations/`), migration ledger/runner (`apps/api/scripts/db.mjs`), Drizzle mappings (`apps/api/src/database/schema.ts`).
- **Contracts/client:** OpenAPI 3.1 (`contracts/openapi/`), Redocly config (`contracts/redocly.yaml`), generated TS client (`packages/api-client/src/generated.ts`).
- **CI:** `.github/workflows/ci.yml`, `.github/workflows/native.yml`, `.github/workflows/release.yml`.
- **No Redis / no structural-validator script / no production workflow** in repo today (recorded, not assumed).

## 4. Contract-first rules (enforced)

1. Read the contract operation before implementing/changing API behaviour.
2. Change OpenAPI first/with code; regenerate client (`pnpm api:generate`) and commit it.
3. Keep error format RFC 9457 problem responses; keep `no-store` where required.
4. Existing `draft-baseline` operations stay in `contracts/openapi/reference/endpoint-register.csv`; new unapproved proposals use `x-contract-status: draft-proposal`, are listed only in `contracts/openapi/reference/endpoint-register-draft.csv` (when present), and remain unmounted.
5. Promote to approved only with explicit approval: update status/register/client/docs, then mount.
6. Never change `contracts/baselines/*` to make diff pass. Breaking changes require approval + versioning plan.
7. Idempotency-required writes must enforce Idempotency-Key semantics and conflict/replay behaviour per contract.
8. The active contract is version `1.0.0-draft.1`; `draft-baseline` is the implementation baseline, not production approval.

## 5. Gate map (exact commands)

Run from repo root (Node 24.23.0 / pnpm 10.34.9 per repo config). `pnpm api:diff` requires `oasdiff` 1.42.0 on `PATH` (see `docs/api/API_CONTRACT_WORKFLOW.md`). Report PASS/FAIL/BLOCKED/NOT RUN/NOT APPLICABLE with command, env, commit SHA, evidence.

```sh
# Contract (any API/contract/client change)
pnpm api:lint && pnpm api:check-generated && pnpm api:diff

# Code (any code change)
pnpm format:check && pnpm lint && pnpm -r typecheck && pnpm test:unit && pnpm test:contract && pnpm build

# Real DB (schema/query/transaction/RLS/idempotency change) — needs disposable Postgres
pnpm docker:up
export TEST_DATABASE_URL='postgresql://ochuko_migrator:local_migration_only@127.0.0.1:5433/ochuko_test'
export TEST_RUNTIME_DATABASE_URL='postgresql://ochuko_app:local_runtime_only@127.0.0.1:5433/ochuko_test'
pnpm db:migrate --test && pnpm test:integration

# Performance smoke (hot path/index changes)
pnpm test:performance:database

# HTTP security smoke (public endpoint/security behavior; needs running API)
pnpm test:security:http

# Mobile E2E (device/simulator + configured API)
pnpm test:e2e
```

Local accelerators: `pnpm agent:fast` (format/lint/typecheck/unit), `pnpm agent:contract` (API lint/generated/diff/contract tests), `pnpm agent:local` (contract + fast + build). These are advisory; CI and DB/performance/HTTP-security/mobile gates remain authoritative.

CI (authoritative): `quality` (format/lint/typecheck/api gates/coverage/build/bundle budget), `integration` (real Postgres migrate+integration+perf+ZAP+HTTP security), `security` (gitleaks+audit), `syntax`, `codeql`, native `native-scope`/`android`/`ios`.

## 6. Environment and release model

| Environment            | Purpose                  | Entry / control                                                                                    | Status                             |
| ---------------------- | ------------------------ | -------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Local                  | dev + fast checks        | developer machine, Docker Postgres                                                                 | available                          |
| CI / remote validation | required automated gates | GitHub Actions on PR/push                                                                          | available                          |
| Staging                | pre-prod validation      | `release.yml` (main-only, CI-green SHA, immutable GHCR image, protected `staging` env, SSH deploy) | configured (secrets/host required) |
| Production             | live                     | protected workflow + named human approvers + approved runbooks                                     | **NOT CONFIGURED — blocked**       |

Rules: promote the same immutable image SHA; never self-approve production; never claim remote/staging/prod success from local tests.

## 7. Ownership / review

- CODEOWNERS: `@micha-tech` (`.github/CODEOWNERS`).
- Protected branches: `dev` and `main` require PR, lead approval, passing required checks (per `CONTRIBUTING.md`).
- High-risk changes (auth/crypto/keys, RLS/tenancy, contract-breaking, data migration/destructive, release/security controls) require explicit independent review/sign-off even in a small team; record the approver.

## 8. Ochuko-specific hard rules

- **ADR 0003:** no mounted login/refresh/logout or protected domain route until required gates/approvals are complete.
- **Verification trust:** no positive verification on missing/stale critical evidence; `unregistered != confirmed_counterfeit`; revoked/inactive never positive; signature != physical authenticity/safety/approval.
- **No secrets/keys/raw tokens:** no private keys, passwords, refresh tokens, raw QR codes in code/logs/tests/artifacts. KMS/HSM required for production signing.
- **Tenancy:** tenant context from verified server-side membership/session only; keep RLS/FORCE RLS; no runtime privilege widening; no direct sensitive table access.
- **Migrations:** additive + versioned; never edit applied migration; expand/contract for breaking schema changes.
- **Evidence:** no fabricated PASS. Use exact status vocabulary.

## 9. AI-agent operating model (fast but governed)

- **One task = one small vertical slice.** Prefer parallel slices only when contracts/interfaces are explicit.
- **Read before write:** contract, ADR/security baseline, relevant module, tests.
- **Plan before non-trivial work:** fill `docs/templates/ochuko-implementation-plan.md`.
- **Implement with safe pattern:** strict validation -> bounded DB/service logic -> idempotency/audit -> RFC9457/no-store/rate-limit -> tests.
- **Verify:** run applicable gates; capture evidence.
- **Report:** fill `docs/templates/ochuko-implementation-report.md`.
- **Stop on ambiguity/risk:** escalate with options, do not guess.

## 10. Definition of release-ready (not the same as “implemented”)

A change is release-ready only when: contract gates pass (if applicable), code/DB gates pass, security checks pass, required reviews/approvals obtained, migration/rollback plan documented, and no open P0 trust/safety defect. Production-ready additionally requires production env/approvals, KMS/HSM key custody, observability/runbooks, backup/restore evidence, and approved verification/auth decisions.

## 11. Open decisions / known gaps

See `docs/engineering/OCHUKO-OPEN-DECISIONS-REGISTER.md`. Do not silently close items.

## 12. Built-in agent automation (OpenCode) — optional

OpenCode can run scheduled automations and small scripts. Use them only for **read-only or explicitly approved** work (test/gate summaries, reminder to rotate evidence, spec drift checks). Automations MUST NOT:

- merge PRs, deploy, change branch protection, or modify secrets/keys;
- mount unapproved routes, weaken RLS/security gates, or edit contract baselines;
- write to production or handle real secrets.

All automation output is advisory; humans own approvals and release actions.
