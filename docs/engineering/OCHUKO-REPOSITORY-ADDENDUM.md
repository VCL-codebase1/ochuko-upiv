# Ochuko Repository Addendum

Concrete local values for the adopted Ochuko/VTL agent governance packs. Replace `TBD` only with confirmed, approved values.

## Adoption

- Repository: `VCL-codebase1/ochuko-upiv` (origin)
- Default integration branch: `dev` (per `CONTRIBUTING.md`)
- Release branch: `main` (protected)
- Adopted governance: `AGENTS.md` + `docs/engineering/OCHUKO-AI-AGENT-GOVERNANCE.md`
- Parent pack: VTL AI-Native Engineering Standards Pack v1.0.0-proposed (reference)
- Product pack: Ochuko AI-Native Engineering Standards Pack v1.0.0-proposed (reference)

## Authoritative artefacts (verify status before treating as approved)

| Artefact                     | Location                                                  | Status                                                                                                      |
| ---------------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| OpenAPI contract (source)    | `contracts/openapi/openapi.yaml`                          | active source of truth for wire behaviour                                                                   |
| OpenAPI baseline             | `contracts/baselines/v1.0.0-draft.1.yaml`                 | baseline for oasdiff breaking check                                                                         |
| Endpoint register (approved) | `contracts/openapi/reference/endpoint-register.csv`       | approved register                                                                                           |
| Endpoint register (draft)    | `contracts/openapi/reference/endpoint-register-draft.csv` | draft/unapproved proposals only; not present on the `dev` baseline; introduced with the auth draft proposal |
| Generated API client         | `packages/api-client/src/generated.ts`                    | generated; must match contract                                                                              |
| Redocly config               | `contracts/redocly.yaml`                                  | active                                                                                                      |
| ADRs                         | `docs/decisions/`                                         | active; ADR 0003 is a hard gate                                                                             |
| Security baseline            | `docs/security/SECURITY_BASELINE.md`                      | active                                                                                                      |
| Cryptography design          | `docs/security/CRYPTOGRAPHY_DESIGN.md`                    | design reference                                                                                            |
| API workflow                 | `docs/api/API_CONTRACT_WORKFLOW.md`                       | active                                                                                                      |
| SRD / SDD                    | project docs outside repo / confirm approved versions     | **confirm approval status (SDD draft per pack)**                                                            |

## Commands / toolchain

- Node: `24.23.0` (`.nvmrc`)
- pnpm: `10.34.9` (`package.json#packageManager`)
- Install: `pnpm install --frozen-lockfile`
- Contract: `pnpm api:lint && pnpm api:check-generated && pnpm api:diff` (`oasdiff` 1.42.0 must be on `PATH`)
- Code gates: `pnpm format:check && pnpm lint && pnpm -r typecheck && pnpm test:unit && pnpm test:contract && pnpm build`
- DB migrate (dev): `pnpm db:migrate` / test: `pnpm db:migrate --test`
- Integration: `pnpm test:integration` (needs `TEST_DATABASE_URL`, `TEST_RUNTIME_DATABASE_URL`)
- Performance: `pnpm test:performance:database`
- Security smoke: `pnpm test:security:http`
- Mobile: `pnpm --filter @ochuko/mobile dev|android|ios|build` / E2E: `pnpm test:e2e`
- Agent accelerators: `pnpm agent:fast` / `pnpm agent:contract` / `pnpm agent:local` (advisory; do not replace DB, security, or CI gates)
- Structural validator: **none (not present)**

## Environments

| Env        | DB                                                 | API URL                          | Notes                                              |
| ---------- | -------------------------------------------------- | -------------------------------- | -------------------------------------------------- |
| Local dev  | `postgresql://...@127.0.0.1:5432/ochuko` (compose) | `http://127.0.0.1:3000`          | `pnpm docker:up`                                   |
| Local test | `...@127.0.0.1:5433/ochuko_test` (ephemeral)       | n/a                              | disposable; required for integration               |
| Staging    | managed Postgres (private) — TBD                   | `https://${OCHUKO_STAGING_HOST}` | deployed by `release.yml` after protected approval |
| Production | TBD                                                | TBD                              | **not configured**                                 |

## CI / release

- CI workflow: `.github/workflows/ci.yml` (required checks: `quality`, `integration`, `security`, `syntax`, `codeql`)
- Native workflow: `.github/workflows/native.yml` (`native-scope`, `android`, `ios`)
- Staging release: `.github/workflows/release.yml` (main-only, CI-green SHA, immutable image, protected env)
- Production release workflow: **TBD (blocked)**
- CODEOWNERS: `@micha-tech`

## Security / tenancy

- Runtime DB role: `ochuko_app` (non-owner, RLS enforced)
- Migration role: `ochuko_migrator`
- Tenant context: transaction-local, derived from verified membership/session (never client-supplied)
- Signing keys: **no production keys provisioned**; KMS/HSM required before production signing

## Known gaps (not approval)

- Production workflow/approvers/runbooks/SLOs: TBD.
- KMS/HSM + V1-UPIC profile + verification precedence/wording: unapproved.
- Redis cache: not implemented.
- Structural OpenAPI validator: not implemented (Redocly+oasdiff+contract tests are the active gates).

## Owners (confirm)

| Area                              | Owner                 |
| --------------------------------- | --------------------- |
| Engineering lead / final review   | @micha-tech (confirm) |
| Product / SRD acceptance          | TBD                   |
| API contract owner                | TBD                   |
| Security / key custody            | TBD                   |
| Regulatory / verification wording | TBD                   |
| DevOps / release                  | TBD                   |
