# Ochuko Implementation Report

- Task / issue:
- SRD/ADR/decision IDs:
- Branch:
- Commit SHA:
- PR:
- Agent/engineer:
- Status: implemented / blocked / release-ready (release-ready only with required gates + approvals)

## Summary

- What changed:
- Why:
- Scope boundaries / not changed:

## Contract / API

- Endpoints/operations affected:
- Contract changed: yes/no
- Register updated (approved/draft/N/A):
- Client regenerated: yes/no/N/A
- Breaking change: no / approved (link)

## Database / tenancy

- Migrations added:
- RLS/grants/security-definer impact:
- Tenant/agency isolation evidence:
- Idempotency/audit impact:

## Security / privacy

- Auth/authz impact:
- Secrets/keys/raw-token handling:
- PII/logging/rate-limit impact:

## Verification / recall (if applicable)

- Decision matrix cases covered:
- Freshness/stale-source behaviour:
- No-positive-on-missing-critical-evidence confirmed:

## Evidence (required)

| Gate                        | Command / workflow | Environment | Result (PASS/FAIL/BLOCKED/NOT RUN/N/A) | Evidence |
| --------------------------- | ------------------ | ----------- | -------------------------------------- | -------- |
| Format/lint/typecheck       |                    |             |                                        |          |
| Unit                        |                    |             |                                        |          |
| Contract                    |                    |             |                                        |          |
| Integration (real Postgres) |                    |             |                                        |          |
| API lint/diff/generated     |                    |             |                                        |          |
| Perf smoke                  |                    |             |                                        |          |
| HTTP security smoke         |                    |             |                                        |          |
| Build                       |                    |             |                                        |          |
| CI (link run)               |                    |             |                                        |          |

## Risks / follow-ups

- Open risks:
- Blocked by:
- Next action:
- Rollback / forward-fix note:
