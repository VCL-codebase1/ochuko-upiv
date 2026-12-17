# Ochuko — AI Agent Operating Instructions (Mandatory)

This repository uses a **strictly governed, contract-first, AI-agent-first** delivery system.

You MUST follow this file before changing code, contracts, migrations, workflows, or docs. If instructions conflict, **stop and report the conflict**. Do not choose the easier interpretation.

## 1. First actions (before any change)

1. Read this file completely.
2. Read `docs/engineering/OCHUKO-AI-AGENT-GOVERNANCE.md` (source of truth, gate map, environments, ownership).
3. Read the applicable workflow/template:
   - `docs/engineering/DEVELOPMENT_WORKFLOW.md`
   - `docs/templates/ochuko-implementation-plan.md`
   - `docs/templates/ochuko-implementation-report.md`
   - `docs/testing/OCHUKO-VERIFICATION-TEST-MATRIX.md` (verification/recall/signing work)
4. Inspect repo state: `git status`, current branch, recent commits, and relevant scripts. **Never overwrite, discard, reset, stash, or revert unrelated user changes without explicit authorization.**
5. Identify the authoritative inputs for the task (see Source of Truth below).
6. Confirm scope, target branch, and which checks/environments are authorized.

## 2. Source of truth (precedence)

Apply in this order (higher wins):

1. Applicable law, binding obligations, and platform/security safety requirements.
2. VTL/Ochuko approved security and governance decisions.
3. Approved Ochuko product requirements / SRD and approved ADRs.
4. Approved API contract for API behaviour: `contracts/openapi/openapi.yaml` + `contracts/openapi/reference/endpoint-register.csv` (and approved baseline in `contracts/baselines/`).
5. `docs/decisions/*` (especially `0003-ochuko-owned-identity.md`) and `docs/security/SECURITY_BASELINE.md`.
6. This `AGENTS.md` and `docs/engineering/OCHUKO-AI-AGENT-GOVERNANCE.md`.
7. Repository implementation details and task prompt.

If same-level sources conflict, stop and request an authorised decision. Do not invent missing approvals.

## 3. Contract-first (non-negotiable)

The approved OpenAPI contract and endpoint register are authoritative for API shape and behaviour.

You MUST:

- Read the relevant contract operation(s) before API-dependent work.
- Use only approved paths, methods, schemas, status codes, error format (RFC 9457 problem), auth, and idempotency rules.
- Change the contract **before** or **with** wire behaviour (never after, never silently).
- Run contract gates after contract-affecting work: `pnpm api:lint && pnpm api:check-generated && pnpm api:diff`.
- Keep frontend/mobile and backend aligned to the same contract/client.
- Keep existing `draft-baseline` operations in the approved register/baseline; do not silently change their status. For new unapproved proposals, use `x-contract-status: draft-proposal`, list them only in the draft register, and keep routes **unmounted** until approved.

You MUST NOT:

- Invent endpoints, fields, enums, status codes, error codes/shapes, or business rules.
- Change `contracts/baselines/` to silence `api:diff`.
- Mount, enable, or weaken an endpoint that lacks required approval/gates.
- Expose internal tables/data; public/tenant boundaries must remain fail-closed.

## 4. Ochuko trust & security invariants (hard stop)

- **Identity/ADR 0003:** No login/refresh/logout or protected domain route is mounted until wire contract, permission catalogue, credential store, key provisioning, MFA/recovery policy, and required real-Postgres/concurrency/revocation/cross-tenant/load/security coverage are approved and evidenced.
- **Verification trust:** `unregistered` is not `confirmed_counterfeit`. A valid signature is not proof of physical authenticity/safety/regulatory approval. Missing/stale critical evidence must never return unqualified positive verification. Revoked/inactive identifiers never return positive. Scans/AI signals do not create conclusive counterfeit findings or irreversible lifecycle transitions.
- **Keys/secrets:** Never store/log/commit private signing keys, refresh tokens, passwords, raw QR tokens, or secrets. Production signing keys belong in approved KMS/HSM only; a VPS/filesystem/DB/env-committed value is not acceptable. Use approved env/secret stores.
- **Tenancy/RLS:** Derive tenant/org context from verified server-side identity/membership only. Never trust client-supplied tenant identifiers. Keep RLS/FORCE RLS and bounded security-definer functions; do not widen runtime DB privileges.
- **Privacy:** Minimise data; no raw codes/PII in logs; public responses must not leak internal evidence or reporter identity.

Stop and escalate if a change requires weakening any of the above.

## 5. Implementation discipline (speed through small safe slices)

- Work on an authorised short-lived branch from `dev` (never push directly to `dev`/`main`).
- Keep changes small, vertical, and traceable: contract + migration + code + tests + docs in the same PR.
- Prefer the existing safe patterns (bounded DB function, strict Zod validation, idempotency key, RFC 9457 errors, `no-store`, rate limit, contract/integration tests).
- Add a migration for every schema change; update mappings/tests in the same PR; never edit applied migrations.
- Do not add dependencies/services/infra without justification and approval.
- Do not “fix” failures by weakening tests, lint, security, RLS, or contract gates.
- Use synthetic/approved test data only.

## 6. Required gates (run what applies; report evidence)

Run commands from repo root unless noted. Use Node/pnpm versions from `.nvmrc`/`package.json`. `pnpm api:diff` requires `oasdiff` 1.42.0 on `PATH` (see `docs/api/API_CONTRACT_WORKFLOW.md`).

| Gate          | Command                                                                                                     | When                                                                                                                     |
| ------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Contract      | `pnpm api:lint && pnpm api:check-generated && pnpm api:diff`                                                | Any API/contract/client change                                                                                           |
| Code          | `pnpm format:check && pnpm lint && pnpm -r typecheck && pnpm test:unit && pnpm test:contract && pnpm build` | Any code change                                                                                                          |
| Real DB       | `pnpm db:migrate --test && pnpm test:integration`                                                           | Schema/DB/query/transaction behaviour (needs disposable Postgres; env: `TEST_DATABASE_URL`, `TEST_RUNTIME_DATABASE_URL`) |
| Perf smoke    | `pnpm test:performance:database`                                                                            | Hot-path/query/index changes                                                                                             |
| HTTP security | `pnpm test:security:http`                                                                                   | Public endpoint/security-header/rate-limit changes (needs running API)                                                   |
| Mobile E2E    | `pnpm test:e2e`                                                                                             | Mobile flow changes (needs device/simulator + API)                                                                       |

CI is authoritative for shared evidence. CI jobs: `quality`, `integration`, `security`, `syntax`, `codeql` and native `native-scope`/`android`/`ios` as applicable.

Optional local accelerators: `pnpm agent:fast` (format/lint/typecheck/unit), `pnpm agent:contract` (API lint/generated/diff/contract tests), `pnpm agent:local` (contract + fast + build). They do not replace DB, performance, HTTP-security, mobile, or CI gates.

## 7. Evidence and reporting (no fabricated success)

Never claim a check passed unless you executed it or cite trusted CI evidence for the exact commit.

Report every relevant check as: **PASS / FAIL / BLOCKED / NOT RUN / NOT APPLICABLE** with exact command/workflow, environment, commit SHA, and concise evidence/failure.

For non-trivial work, create/update:

- plan: `docs/templates/ochuko-implementation-plan.md` (copy/fill)
- report: `docs/templates/ochuko-implementation-report.md` (copy/fill)

A task may be **implemented** before release gates complete, but MUST NOT be called **release-ready** or **production-ready** unless required gates passed and approvals exist.

## 8. Git / PR / release rules

- Branch from current `dev`; PR to `dev`. Release PR: `dev` -> `main` (merge commit), opened by someone other than the sole approver so @micha-tech can review.
- Do not force-push, rewrite shared history, or merge your own PR without required independent approval.
- PR must include: what changed, verification evidence, contract impact, migration/rollout/rollback impact, security/tenant/privacy impact, open risks.
- Never bypass required checks/reviews/environment protections.
- Production promotion requires protected workflow + human approval; no agent may self-approve production.

## 9. Stop conditions

Stop and report (do not workaround) when:

- required contract/requirements/approval is missing or contradictory;
- a change needs an unapproved breaking contract or ADR 0003-gated auth/protected route;
- a security/RLS/validation control would be weakened;
- secrets/keys/KMS/permissions are unavailable;
- evidence is stale/missing for a trust decision;
- tests/gates fail and the fix is unsafe or out of scope.

**No generated code is evidence of correctness. Only verified implementation and traceable test evidence establish completion.**
