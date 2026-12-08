# Ochuko foundation delivery report

## A. Repository structure

The empty repository now has separate NestJS and Expo React Native applications, a generated API client workspace, shared TypeScript settings, a maintained OpenAPI source, PostgreSQL migrations and separate development and deployment configuration. The architecture is one modular backend for the Ochuko repository. The [source assessment](IMPLEMENTATION_ASSESSMENT.md) records provenance and contract discrepancies.

## B. Implemented tooling

| Area                   | Implementation                                                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Runtime and workspace  | Node 24.23.0, pnpm 10.34.9, Turbo 2.11.14                                                                           |
| Apps                   | NestJS 11.2.12, Expo SDK 55, React Native 0.83.10                                                                   |
| Data                   | PostgreSQL 16 and PostGIS, checksummed SQL runner with transaction and advisory lock, isolated integration database |
| API                    | OpenAPI 3.1.1, Redocly 2.88.0, oasdiff 1.42.0, openapi-typescript 7.13.0 and openapi-fetch                          |
| Tests                  | Jest 29, React Native Testing Library, Supertest, Ajv, Maestro flow                                                 |
| Quality and operations | ESLint 10, Prettier 3, TypeScript 5.9 strict, pnpm audit, Gitleaks, GitHub Actions, Docker Compose and Caddy        |

The original contract and SQL are preserved as an immutable comparison snapshot and migration 001. The active contract adds seven explicit public security declarations and two verification response examples. Migration 002 is a local implementation of the described v1.1 containment changes. The mobile package IDs and Expo CLI’s scoped Zod override are reversible engineering selections. No infrastructure service was purchased.

## C. Executed verification

| Check                                                                                | Result                                                                                                                                             |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile`, `pnpm format:check`, `pnpm lint`, `pnpm typecheck` | Passed                                                                                                                                             |
| `pnpm api:lint`, `pnpm api:bundle`, `pnpm api:generate`, `pnpm api:check-generated`  | Passed. Redocly retained six draft warnings for license metadata and unused components.                                                            |
| `pnpm api:diff` and a separate intentionally removed operation fixture               | Baseline comparison passed. The removal correctly failed the compatibility gate.                                                                   |
| `pnpm db:migrate`, `pnpm db:migrate --test` twice, `pnpm db:seed`                    | Passed on disposable PostgreSQL 16.16 with PostGIS 3.4.6. The second test migration confirmed no changes were reapplied.                           |
| `pnpm test`                                                                          | 22 passed. Includes crypto, organization guard, mobile component and client tests, OpenAPI response checks and two-tenant isolation.               |
| `pnpm build`, compiled API start, `node scripts/healthcheck.mjs` and curl            | Passed. Android and iOS bundles exported. The running API returned the documented 503 and correlation ID. Root pnpm dev started the API and Metro. |
| `pg_dump`, `pg_restore --exit-on-error`, SQL checks                                  | Passed. Restored migrations and the fixture into a separate empty database. This was a logical restore drill.                                      |
| `pnpm audit --audit-level high`                                                      | Passed with zero high or critical advisories and nine moderate advisories.                                                                         |
| actionlint, Compose config and shell syntax                                          | Passed locally. Production template validation used disposable placeholder env files.                                                              |
| Gitleaks directory scan                                                              | Passed on a source-only snapshot. The repository has no commits to scan.                                                                           |

During implementation, Redocly flagged implicit anonymous operations and a draft example missing required limitations. A first mobile Jest run failed to transform React Native through pnpm’s layout, and a clean type check flagged the Jest global reference. The public declarations, example, Jest config and test typing were corrected. The initial dependency audit found high-severity advisories. The table reflects the updated lockfile.

## D. Remaining work and verification limits

- Docker Desktop had no running daemon. Compose config parsed, but the stack and OCI image were not run. The database and Supertest checks used native PostgreSQL. Start Docker, run `pnpm docker:up` and build the image with `docker build -f infrastructure/docker/api.Dockerfile .`.
- This workstation has no Xcode Simulator, Android device toolchain or Maestro installation. Install the supported native SDK and Maestro, use the [local guide](LOCAL_DEVELOPMENT.md) to install the app, then run `pnpm test:e2e`. The eleven product acceptance journeys remain a backlog until their routes and screens are implemented.
- GitHub Actions and protected checks are configured in source. This repository has no remote or commits. Push the foundation to the intended private repository on `main`, enable the checks in the ruleset, and verify the workflows there.
- The Hostinger account and credentials were not available. Provision staging using the [deployment runbook](../operations/DEPLOYMENT_RUNBOOK.md), run the first protected deployment and measure recovery and resource limits.
- Verification currently returns unavailable. Credentials and session resolution, onboarding and review, issuance and activation, authoritative public decisions, recalls and report intake still require implementation. The [module map](../architecture/MODULE_BOUNDARIES.md) identifies where they belong.

## E. Decisions required

1. Supply the referenced v1.1 companion artifacts and approve the production OpenAPI and identity route baseline.
2. Approve V1-UPIC versus GS1, the QR resolver and canonical JOSE profile, key versioning and custody, and the Ed25519-capable KMS/HSM provider.
3. Approve the role and agency permission matrix, evidence precedence, authoritative data sources and stale-data thresholds. Confirm jurisdiction and authorization with Product and Regulatory.
4. Approve Hostinger staging and production topology, off-host backup, data location, recovery targets and mobile store IDs.

## F. Developer onboarding

Install Node and pnpm, configure local placeholders, initialize both databases and start the applications.

```sh
nvm install
nvm use
npm install --global pnpm@10.34.9
pnpm install --frozen-lockfile
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/mobile/.env.example apps/mobile/.env
pnpm docker:up
pnpm db:migrate
pnpm db:migrate --test
pnpm dev
```

Start only the API with `pnpm --filter @ochuko/api dev` or only Metro with `pnpm --filter @ochuko/mobile dev`. Run `pnpm test` for unit, integration and contract tests. For contract work, run `pnpm api:lint`, `pnpm api:generate`, `pnpm api:check-generated` and `pnpm api:diff` with oasdiff installed. The [local guide](LOCAL_DEVELOPMENT.md) includes platform-specific mobile URLs and native commands.

## G. Next sprint

1. Reconcile the v1.1 artifacts and turn on the CI ruleset. Validate the OCI image and native smoke on a supported development machine.
2. Approve and implement custom identity, sessions and organization onboarding, then add tamper-resistant audit and tenant and agency grant tests.
3. Deliver product registration, regulatory evidence and explicit approval states, followed by batch registration and quality release.
4. Prototype KMS-backed signing with synthetic keys. Implement transactional issuance and activation before enabling authoritative public verification, recall and suspicious-scan reporting.
