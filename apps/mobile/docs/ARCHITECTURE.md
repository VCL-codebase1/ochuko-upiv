# OCHUKO Mobile Architecture

## Purpose and principles

The mobile application is organized by product feature. Application composition owns global providers and navigation; each feature owns its business-specific interface, API operations, types and tests. Shared components provide business-neutral UI, while services provide platform infrastructure. Configuration and theme tokens stay in their own top-level areas.

Keep changes incremental and preserve the established Expo, React Navigation, TypeScript and workspace API-client decisions. Prefer direct relative imports and explicit exports where a public feature interface is needed. Avoid speculative abstractions, catch-all directories, circular dependencies and feature-to-feature imports through private files.

## Current implemented structure

```text
apps/mobile/
├── docs/ARCHITECTURE.md
├── e2e/foundation.yaml
├── index.ts
└── src/
    ├── app/
    │   ├── App.tsx
    │   ├── navigation/
    │   │   ├── RootNavigator.tsx
    │   │   └── types.ts
    │   └── providers/
    │       ├── AppProviders.tsx
    │       └── QueryProvider.tsx
    ├── components/feedback/StatusMessage.tsx
    ├── config/api.ts
    ├── features/verification/
    │   ├── api/
    │   │   ├── verification.api.ts
    │   │   └── verification.api.test.ts
    │   ├── screens/
    │   │   └── VerificationScreen.tsx
    │   └── VerificationScreen.test.tsx
    ├── services/
    │   ├── query/
    │   │   ├── queryClient.ts
    │   │   ├── queryDefaults.ts
    │   │   ├── queryInfrastructure.test.tsx
    │   │   └── queryLifecycle.ts
    │   └── session/session.tsx
    ├── theme/tokens.ts
    └── testing/renderWithProviders.tsx
```

Other app configuration, native Android project files, the Expo entry point, Jest configuration, package manifest and TypeScript configuration remain in their established locations.

## Intended long-term structure

This is a direction, not a requirement to create empty directories. Add a folder when it has implementation work to own.

```text
apps/mobile/src/
├── app/
│   ├── App.tsx
│   ├── navigation/{RootNavigator.tsx,types.ts}
│   └── providers/
│       ├── AppProviders.tsx
│       └── QueryProvider.tsx
├── features/
│   ├── verification/{screens,components,hooks,api,types,utils}
│   ├── scanner/{screens,components,hooks,api,types,utils}
│   ├── auth/{screens,components,hooks,api,types,utils}
│   ├── reporting/{screens,components,hooks,api,types,utils}
│   ├── history/{screens,components,hooks,api,types,utils}
│   ├── recalls/{screens,components,hooks,api,types,utils}
│   ├── notifications/{screens,components,hooks,api,types,utils}
│   ├── education/{screens,components,hooks,api,types,utils}
│   ├── privacy/{screens,components,hooks,api,types,utils}
│   └── profile/{screens,components,hooks,api,types,utils}
├── components/{ui,feedback,forms,layout}
├── services/{api,query,session,storage,network}
├── hooks/
├── config/
├── constants/
├── localization/
├── theme/
├── types/
├── utils/
└── testing/
    └── renderWithProviders.tsx
```

## Application composition and navigation

`app/App.tsx` is the Expo root component. It composes `AppProviders` and `RootNavigator`. `AppProviders` owns application-wide providers; the navigation layer owns the `NavigationContainer`, native stack and route parameter types. Route definitions stay centralized in `app/navigation/types.ts`.

The current stack contains only `Verify`, with the existing `Ochuko` title. Keep it available to anonymous users. Add a route only when its screen exists and the product scope authorizes it; do not create placeholder routes or authentication redirects as part of architecture work.

## Feature responsibilities

| Feature       | Owns                                                                                                                                                                                      |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Verification  | Product-code verification, request lifecycle, outcome and product presentation, safety alerts, evidence provenance, limitations and unavailable states.                                   |
| Scanner       | Camera permission and capture, QR detection, scan sessions, image selection, manual-entry handoff and identifier normalization. It captures identifiers; it does not decide authenticity. |
| Auth          | Registration, login, recovery, auth UI and session-expiry experiences. Token storage and renewal infrastructure remain in services.                                                       |
| Reporting     | Suspicious-product reports, complaint forms, evidence attachment, submission lifecycle, acknowledgements and idempotent retries.                                                          |
| History       | Saved verification records, historical details, pagination and historical-result limitations.                                                                                             |
| Recalls       | Public recall/safety information, details and supported subscription experiences.                                                                                                         |
| Notifications | Notification interfaces, supported preferences and future device registration/handling.                                                                                                   |
| Education     | Consumer guidance and explanations of outcomes and verification limitations.                                                                                                              |
| Privacy       | Consent, privacy notices/preferences and consumer data requests.                                                                                                                          |
| Profile       | Consumer account details and supported account preferences.                                                                                                                               |

Do not implement future feature responsibilities until their own work is approved and supported by contracts and requirements.

## Dependency boundaries

The intended direction is:

```text
Application composition → feature modules → shared components/services → configuration and utilities
```

- App composition may import feature public interfaces to assemble navigation.
- Features may use shared components, services, configuration and utilities.
- Shared components must not import a feature. Shared services must not depend on screens.
- A feature must not reach into another feature's private files. If a real cross-feature need appears, expose a small explicit interface or public entry point.
- Feature-specific API operations stay inside that feature. Shared API infrastructure belongs under `services/api` only when a genuinely reusable concern is implemented.
- Generated OpenAPI schemas remain authoritative. Do not hand-maintain copies of response schemas.
- Global configuration belongs under `config`; tokens belong under `theme`; avoid miscellaneous `common` or `misc` folders.

## API integration

Feature API modules import the shared client and generated schema types:

```ts
import { createOchukoClient, type components } from '@ochuko/api-client';
```

Use `openapi-fetch` through this package; do not add a competing HTTP client or manually redefine generated response shapes. Keep request/response adaptation, validation and feature-specific operations beside their feature. Put shared transport behavior in `services/api` only when more than one feature needs it.

The current verification endpoint is public and requires no consumer account. It uses `cache: 'no-store'`, path-parameter encoding and request cancellation. The backend intentionally returns HTTP 503 until the authoritative verification engine is ready. The client must continue to show an unavailable state for that response and must not manufacture a positive result. Cached history is never a current verification.

## Session and storage

`services/session` owns `SessionContext`, `SessionProvider` and refresh-token storage. SecureStore uses the existing `ochuko.refresh` key and device-only, unlocked keychain accessibility option. Initialization remains `loading`, then resolves to `anonymous`, `needs-refresh` or `storage-unavailable`. A stored refresh token is not proof of an authenticated session. Do not add authentication endpoints or change renewal behavior without an approved contract.

Never put credentials in unencrypted AsyncStorage, embed private keys or API secrets in the app, or expose private credentials in `EXPO_PUBLIC_*` variables. Do not log tokens or sensitive consumer evidence.

## State management

Use React local state for transient component state, React Context for shared session state, refs for imperative coordination, and `@tanstack/react-query` 5.108.6 for server state. Expo SDK 55 connectivity comes from `expo-network` ~55.0.18. Do not use TanStack Query as general client state, or add Redux, Zustand or another state library.

### Query client and defaults

`services/query/queryClient.ts` creates the single application QueryClient outside React rendering. `QueryProvider` exposes it to the application and starts the native lifecycle subscription. `AppProviders` nests it inside the existing `SafeAreaProvider` and `SessionProvider`; navigation and screens render within all three providers.

Defaults are conservative: queries start stale, remain in memory for at most five minutes after becoming inactive, do not retry automatically, and do not refetch on foreground or reconnection by default. Mutations do not retry, are not paused for later replay while offline (`networkMode: 'always'`), and are removed from the inactive mutation cache immediately. A feature can choose a different freshness or refetch rule only when the data contract supports it. There is no persistent query cache.

### Native lifecycle and connectivity

`services/query/queryLifecycle.ts` reads initial connectivity with `expo-network`, subscribes to state changes, and reports connectivity to `onlineManager`. A newer event takes precedence over a delayed initial probe. Explicit `isConnected: false` is offline; `true` and unknown states are online so an uncertain probe does not leave work paused indefinitely. This is only a device connectivity signal; the API may still be unavailable. If the initial probe fails, queries are allowed to attempt the request and handle its real error.

React Native `AppState` updates TanStack's `focusManager`. The shared subscription is reference-counted, event listeners are installed once while providers are mounted, and cleanup removes both native listeners and resets manager state. `NetworkStateType.NONE` is offline; `UNKNOWN` and missing connectivity fields are treated as online so an uncertain signal does not queue work indefinitely. Global automatic foreground/reconnect refetch stays disabled; features must opt in according to their freshness and safety needs. Mutations use `networkMode: 'always'` so offline attempts fail through the API operation rather than waiting and replaying later.

### Query keys and feature operations

Keep query keys with the owning feature, next to its hooks. Include account identity, locale, filters and resource identifiers when they affect the response; never include tokens or credentials. Do not add keys for unimplemented features. Feature API functions remain React-independent and use generated types through `@ochuko/api-client`; hooks call those operations and own their feature query keys. Query cancellation is available only when the operation consumes the supplied AbortSignal.

Illustrative patterns only; these APIs and examples are not implemented production features:

```ts
// Normal query: feature-specific API function and bounded freshness.
useQuery({
  queryKey: ['recalls', locale, filters],
  queryFn: () => recallsApi.list({ locale, filters }),
  staleTime: 30_000,
});

// Cursor pagination: include filter context in the owning feature's key.
useInfiniteQuery({
  queryKey: ['history', consumerId, filters],
  initialPageParam: undefined as string | undefined,
  queryFn: ({ pageParam }) =>
    historyApi.list({ consumerId, filters, cursor: pageParam }),
  getNextPageParam: (page) => page.nextCursor,
});

// Mutation: no automatic retry; an endpoint-defined idempotency key belongs
// to the logical submission and is reused if that submission is retried.
useMutation({
  mutationFn: (input: FeatureInput) => featureApi.submit(input),
  retry: false,
  networkMode: 'always',
});

// Account-scoped private data: never put credentials in this key.
const privateHistoryKey = ['consumer', consumerId, 'history', filters] as const;

// Invalidate only after the server confirms the mutation succeeded.
await queryClient.invalidateQueries({ queryKey: privateHistoryKey });
```

For logout or account switching, future authenticated integration must cancel in-flight queries scoped to the old consumer, remove that consumer's private query records, clear sensitive mutation variables/results, and prevent late responses from repopulating old cache state. No account-switch or logout behavior is implemented because authentication endpoints and an authenticated consumer identity are not available.

### Product verification exception

Product verification remains the existing imperative, consumer-triggered request. It is not a query or mutation and does not read from or write to the query cache. Each submission contacts the API immediately and retains the existing timeout, AbortController cancellation, concurrent-submission guard, stale-response protection, validation and `cache: 'no-store'` request. Do not automatically retry or replay it after reconnect or foreground, show an old outcome as current, persist a result, or optimistically show success. Network status never implies product authenticity.

### Testing query integrations

Use `testing/renderWithProviders.tsx` to render with a fresh QueryClient per test. It wraps the existing application providers and allows a client to be injected for assertions. Query infrastructure tests clear clients and verify provider context, defaults, account-cache isolation, lifecycle transitions and native listener cleanup. Keep production examples in docs or isolated tests; do not add demonstration screens or invented endpoints.

## Shared components and theme

Place business-neutral primitives in `components/ui`, loading/error/empty/status messages in `components/feedback`, reusable form controls in `components/forms`, and screen/layout containers in `components/layout`. Keep business decisions and feature-specific content in the owning feature. Preserve `StatusMessage` behavior and accessibility semantics when reusing it.

`theme/tokens.ts` remains the visual foundation. Future token work may organize colors, semantic verification statuses, typography, spacing, radii, elevation, accessibility and component variants. Do not change existing colors or claim a finalized brand system in this architecture phase.

## Localization

The target locales are English (`en`), Nigerian Pidgin (`pcm`), Yoruba (`yo`), Hausa (`ha`) and Igbo (`ig`), matching the current API locale codes. When a localization library and translation workflow are approved, keep shared navigation/common UI strings in shared locale resources and feature copy in feature-scoped namespaces. Do not add a library, generate safety-message translations or change interface copy as part of this foundation.

## Naming and tests

- Use PascalCase for React component files and exported component names (`VerificationScreen.tsx`).
- Use descriptive lower-case names for API modules and utilities (`verification.api.ts`).
- Name tests after the implementation with `.test.ts` or `.test.tsx` and colocate them with the code they cover.
- Keep test helpers in `testing` only when they are genuinely shared; keep feature fixtures local otherwise.
- Preserve existing assertions. Update import and mock paths when moving files; do not weaken tests to accommodate the structure.

## Adding a feature

For example, when an approved reporting feature needs an initial screen, an API operation, a shared reusable control and a hook:

```text
features/reporting/screens/ReportScreen.tsx
features/reporting/screens/ReportScreen.test.tsx
features/reporting/api/reporting.api.ts
features/reporting/api/reporting.api.test.ts
features/reporting/components/EvidencePicker.tsx
features/reporting/hooks/useReportSubmission.ts
features/reporting/types/ReportDraft.ts
components/forms/AttachmentField.tsx    # only if business-neutral and reusable
```

Keep the evidence picker, submission hook and report-specific type inside reporting. Put a control in shared forms only if it has no reporting-specific business rules. Use generated API types and an approved contract. Expose a public feature entry point only if app composition or another approved consumer needs it. Add navigation in the app layer after the screen exists; do not have the feature mutate root navigation itself.

## Remaining engineering blockers

- The supplied SDD and API pack identify themselves as draft. The SRD and the referenced frontend technical design document were not present in the inspected repository or supplied ZIP, so their requirements could not be reconciled here.
- Verification status precedence, identifier/signature profile, authoritative data freshness, evidence rules and API response gaps remain domain decisions. Keep the unavailable behavior until those inputs are approved and implemented.
- The environment uses Node 24.20.0 although the repository pins 24.23.0. Before this integration, typecheck, unit tests (8 tests), ESLint and Expo export passed. The earlier full Prettier baseline reported 15 files; after formatting files touched during restructuring and the mobile manifest, six unrelated mobile files remain unformatted. Resolve this tooling debt separately rather than changing unrelated files here.
- Native Android and Maestro validation depends on an available emulator/device, configured API and Maestro CLI; it was not part of the read-only baseline run.
