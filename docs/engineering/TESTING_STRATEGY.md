# Testing strategy

| Level                               | Local command                                          | Coverage                                                                                                                        |
| ----------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| API and React Native unit/component | `pnpm test:unit`                                       | Ed25519, HMAC/random identifiers, configuration, membership policy, form validation, unavailable, network and rate-limit states |
| HTTP contract                       | `pnpm test:contract`                                   | Supertest exercises the mounted endpoint and Ajv validates payloads against the bundled OpenAPI schema                          |
| API and PostgreSQL integration      | `pnpm db:migrate --test`, then `pnpm test:integration` | Restricted runtime connectivity, public HTTP check, FORCE RLS and two-tenant read/write isolation                               |
| Expo platform bundles               | `pnpm build`                                           | Nest build and Metro exports for Android and iOS                                                                                |
| Mobile device E2E                   | `pnpm test:e2e`                                        | Maestro smoke, empty form guard and documented unavailable outcome through the configured API                                   |

CI runs the first four levels for PRs, main and the weekly schedule. Integration assumes a disposable PostgreSQL/PostGIS service. Native E2E runs on an installed release-candidate or development build against a controlled environment. Use Maestro because it can drive a native Expo build as an external tool with no Detox instrumentation. Install the [Maestro CLI](https://docs.maestro.dev/getting-started/installing-maestro), boot an Android emulator or iOS simulator, start the API and install an app build with its API URL configured. Run `pnpm test:e2e` from the root. The flow expects connection to the foundation environment. Use a limited, synthetic fixture set and test keys for subsequent staging runs.

## Critical journey acceptance backlog

| Journey                                  | Controlled inputs and expected check                                                                                                                |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Organization registration and onboarding | Submit a synthetic manufacturer and evidence. Verify explicit draft, submitted and reviewed states and verify that cross-tenant access is denied.   |
| Authentication                           | Sign in as an authorized member. Verify expired credentials, refresh reuse and suspension deny access. Depends on identity contracts.               |
| Product registration                     | Create a product under a verified fixture organization. Check the separate product review state and duplicate retry.                                |
| Submission and approval                  | Submit the draft, then act as an authorized reviewer. Verify separation of maker/checker, evidence and regulatory status.                           |
| Batch registration                       | Register a batch under the approved product and reject repeated batch identity.                                                                     |
| Serialization                            | Run concurrent retries with the same idempotency key. Check a single logical job and unique item identities.                                        |
| Activation                               | Attempt premature activation, complete quality release, activate once and retry safely.                                                             |
| Public QR verification                   | Scan a fixture QR from a clean device. Verify account-free status and a positive result only with current evidence.                                 |
| Invalid or unknown verification          | Tamper with a fixture signature and present a separately issued-format unknown code. Verify the approved negative mappings with no success display. |
| Revoked or recalled verification         | Publish a fixture recall or revoke a code and verify consumer outcome and precedence under stale caches.                                            |
| Suspicious scan reporting                | Report a synthetic scan as a guest. Verify idempotent intake, privacy minimization and no public access to case evidence.                           |

The backlog starts when the corresponding routes, controlled data, native screens and approved decision policies exist. The supplied foundation Maestro flow covers the available journey only.

## Additional CI gates

The CI workflow runs coverage with minimum global percentages of 70 for statements, lines and functions, and 60 for branches. Reports include untested source files. It also validates GitHub Actions and shell syntax, scans JavaScript/TypeScript with CodeQL security-extended queries, and rejects high/critical CodeQL findings and high/critical container vulnerabilities. Gitleaks and the dependency audit remain required.

Integration CI starts the real foundation API against its isolated database. The HTTP security test verifies security headers, CORS, error redaction and rate limiting. ZAP performs a passive baseline scan against that local API, failing on its FAIL rules and retaining warning reports for review. Protected authenticated routes will need scan coverage as those routes are implemented.

The provisional performance budgets are p95 below 250ms and p99 below 500ms for concurrent missing-route responses, and p95 below 500ms for ten account-free unavailable checks. The latter stays below the production rate limiter. A fixture of 10,000 products verifies indexed tenant-scoped item lookup with database execution below 100ms. These measure the current foundation. Add successful verification, issuance throughput and recall freshness scenarios when those workflows are available. The mobile bundle gate caps each platform’s JavaScript/Hermes bundle total at 3 MiB.

The Native mobile acceptance workflow builds an Android release APK, installs it on an API 35 emulator and executes the Maestro foundation flow against the real local API. Android cold activity startup has a provisional 8-second budget. This measures Android activity launch, with Maestro separately checking the visible screen. An unsigned iOS Simulator Release build verifies compilation with Xcode 26.2. Android acceptance explicitly enables local HTTP in both the native manifest and the JavaScript build, limited to loopback/emulator hosts for release bundles. Keep EXPO_PUBLIC_LOCAL_HTTP unset in production builds. Store-signed device IPA distribution requires the Apple team’s signing credentials. iOS device E2E and an iOS startup budget remain future extensions.

Native runs use GitHub-hosted Ubuntu and macOS runners. On PRs and pushes to dev, the required `native-scope` check compares all changed paths: backend implementation, SQL migrations, API tests and documentation alone skip Android/iOS compilation. Mobile files, shared packages, OpenAPI contracts, the workspace lockfile/configuration and native CI tooling trigger both builds. Deleted files and both sides of renames participate in detection. A new branch without a comparison, manual dispatch and every push to main run both builds. Changes to the native workflow itself also run both builds to validate it.

The workflow always starts; only its Android/iOS jobs are conditionally skipped, so required checks do not remain pending. Keep `native-scope`, `android` and `ios` required on dev/main alongside quality, integration, security, syntax and CodeQL. A failed scope check blocks merging. Backend changes still run API unit/contract/integration, PostgreSQL, performance, security and OpenAPI checks; the existing quality job also retains mobile unit tests, Metro exports and bundle budgets. Reports and native build artifacts expire after 7–14 days.

Use descriptive short-lived branches such as `be2-education-api`, `be1-authentication` or `fix/education-validation`, created from dev. Branch names do not use a `codex/` prefix. Each API still requires engineering-lead review and explicit merge authorization before work on the next API.

## Drizzle persistence checks

The existing pnpm test:integration command also runs drizzle.integration.spec.ts against ochuko_test. It verifies all mapped column names, types, nullability and default presence, typed fixture round trips, citext behavior, RLS isolation, rollback, concurrent tenant contexts and clearing tenant context on a reused connection. The suite uses a privileged fixture connection and a restricted runtime connection, then removes fixtures and grants it introduced. Unit coverage includes malformed context rejection and transaction cleanup failures.
