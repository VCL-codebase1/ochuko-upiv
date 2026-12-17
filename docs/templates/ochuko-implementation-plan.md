# Ochuko Implementation Plan

> Copy this file for non-trivial work and link it in the PR/report.

- Task / issue:
- Date / owner (agent or engineer):
- Branch / base:
- Related SRD/ADR/decision IDs:

## 1. Scope

- Objective:
- In scope:
- Out of scope:
- Assumptions / unknowns (must be confirmed):

## 2. Authoritative inputs

- Contract operations / schemas:
- Endpoint register rows:
- ADRs / security baseline / decisions:
- Existing modules/patterns to follow:

## 3. Contract impact

- [ ] No contract change
- [ ] Contract change required (draft first; approval required before mount/promotion)
- Affected paths/operations/schemas:
- Breaking? (yes/no/unknown):
- `api:lint` / `api:check-generated` / `api:diff` plan:

## 4. Data / tenancy / security impact

- Migrations (new files only):
- RLS / grants / security-definer functions:
- Tenant/agency boundary:
- Idempotency/audit/rate-limit:
- Secrets/keys/raw-token handling:

## 5. Implementation slices (small, vertical)

| Slice | Files/modules | Tests | Risk |
| ----- | ------------- | ----- | ---- |
| 1     |               |       |      |

## 6. Test plan

- Unit:
- Contract:
- Integration (real Postgres):
- Performance/security smoke (if applicable):
- Manual/smoke evidence:

## 7. Risks / stop conditions

- Risks:
- Must stop if:
- Rollback / forward-fix:

## 8. Approval needed

- Reviewer/owner:
- Explicit approvals required (contract/auth/crypto/security/release):
