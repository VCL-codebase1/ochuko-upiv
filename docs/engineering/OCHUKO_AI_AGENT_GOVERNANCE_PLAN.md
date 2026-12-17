# Ochuko AI-Agent Governance — Implementation Plan

- Task: establish a strictly governed, contract-first AI-agent implementation system for Ochuko.
- Date / owner: 2026-12-17 / OpenCode agent.
- Branch / base: `docs/ai-agent-governance` from `origin/dev`.
- Related decisions: ADR 0003; OCH-OD-011; OCH-OD-014.

## 1. Scope

- Objective: make agent rules, source precedence, gate map, stop conditions, templates and local accelerators explicit in the repository.
- In scope: root `AGENTS.md`, agent governance doc, repository addendum, open-decisions register, implementation plan/report templates, verification test matrix, CONTRIBUTING/PR template, local gate aliases.
- Out of scope: API wire changes, route mounting, migrations, auth/crypto enablement, production workflow, security-control changes.
- Assumptions: OCH-ANSEF-001 / VTL-ANSEF-001 are proposed packs; they are adopted here as local agent operating guidance only, not as product/security approval.

## 2. Authoritative inputs

- `contracts/openapi/openapi.yaml`, `contracts/openapi/reference/endpoint-register.csv`, baseline in `contracts/baselines/`.
- `docs/decisions/0003-ochuko-owned-identity.md`, `docs/security/SECURITY_BASELINE.md`.
- `docs/api/API_CONTRACT_WORKFLOW.md`, `docs/engineering/DEVELOPMENT_WORKFLOW.md`, `CONTRIBUTING.md`.
- Existing CI: `.github/workflows/ci.yml`, `.github/workflows/native.yml`, `.github/workflows/release.yml`.

## 3. Contract impact

- [x] No contract change.
- Wire behaviour unchanged; `draft-baseline` register/status semantics preserved.
- `draft-proposal` rule documented for future unmounted auth proposals.

## 4. Data / tenancy / security impact

- No migrations, grants, RLS changes, endpoints or secrets handling changes.
- Existing ADR 0003 and verification-trust stop conditions are documented, not weakened.

## 5. Implementation slices

| Slice                                                | Files                                                         | Risk |
| ---------------------------------------------------- | ------------------------------------------------------------- | ---- |
| Agent rules and governance map                       | `AGENTS.md`, `docs/engineering/OCHUKO-AI-AGENT-GOVERNANCE.md` | Low  |
| Addendum, decisions register, templates, test matrix | `docs/engineering/`, `docs/templates/`, `docs/testing/`       | Low  |
| Discoverability and evidence capture                 | `CONTRIBUTING.md`, `.github/pull_request_template.md`         | Low  |
| Local accelerators                                   | `package.json`                                                | Low  |

## 6. Test plan

- Local accelerators: `pnpm agent:local` (contract gates + format/lint/typecheck/unit + build).
- `oasdiff` 1.42.0 required for `api:diff`.
- DB/performance/HTTP-security/mobile E2E: not applicable (no runtime, schema or endpoint change).

## 7. Risks / stop conditions

- Risk: docs could claim approvals that do not exist. Mitigation: mark packs as proposed, production as blocked, open decisions explicit.
- Stop if any change would mount gated routes, weaken RLS/security, change contract baseline, or handle key material.

## 8. Approval needed

- Engineering lead review via PR to `dev`.
- No product/security approval is implied by this docs-only change.
