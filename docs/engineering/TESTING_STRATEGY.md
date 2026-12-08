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
