# Expo SDK 58 Mobile Upgrade Report

## Summary

Branch: `chore/mobile-expo-sdk-58`  
Baseline: `3fd68e779941129bc3ecb460ba226c0cc3caf57b` (`dev`)  
Final SDK dependency: Expo `58.1.2`, React Native `0.88.2`, React `19.3.0`.

The upgrade was performed incrementally through SDK 56, 57, and 58. The animated splash branch was not merged or copied. Application features, API contracts, generated client, backend and database were not intentionally changed.

## Environment and SDK 55 baseline

- The repo-local `.npmrc` sets `virtual-store-dir-max-length=40`, matching `node_modules/.modules.yaml`. Frozen-lockfile install then completed with “Lockfile is up to date” and “Already up to date.”
- In the restricted terminal, pnpm’s temp file creation under `C:\ochuko\_tmp_*` failed with `EPERM`; a direct create/open probe at `C:\ochuko\_tmp_codex_probe` returned `UnauthorizedAccessException`. Approved dependency commands and frozen install succeeded in an elevated process. The user-level and process-level `PNPM_VIRTUAL_STORE_DIR_MAX_LENGTH` variables were unset; repo-local config is the scoped reproducible fix.
- Baseline Jest failed before executing tests because its transform ignore expression did not account for pnpm’s `.pnpm/<encoded-package>/node_modules/<package>` real path. The focused Windows/pnpm-aware exception in `apps/mobile/jest.config.cjs` fixed this. The unmodified architecture baseline then passed 29 tests across 5 suites.
- SDK 55 baseline TypeScript passed. Branch was clean and at the same commit as local `dev` before changes.

## Incremental migrations

| Stage       | Selected versions                                              | Result                                                                                                                                                                                |
| ----------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SDK 55 → 56 | Expo 56.0.24, RN 0.85.3, React 19.2.3                          | Aligned with Expo install metadata; Doctor flagged the known Hermes V1 regression and recommended SDK 57. The old `@expo/dom-webview` peer was explicitly aligned.                    |
| SDK 56 → 57 | Expo 57.0.34; SDK dependencies aligned by `expo install --fix` | Doctor passed 21/21; typecheck and 29 unit tests passed; Android/iOS JS export passed.                                                                                                |
| SDK 57 → 58 | Expo 58.1.2, RN 0.88.2, React 19.3.0                           | Doctor passed 20/20 after aligning Jest 30.5.2, `jest-expo` 58.0.16, `@react-native/jest-preset` 0.88.2, React Test Renderer 19.3.0, `@types/jest` 30.0.0, and `@types/react` 19.3.3. |

The RN 0.88 type change widened `AppState.currentState`; `queryLifecycle.ts` now narrows the state at its boundary while retaining the existing focus behavior.

## Files changed

- `.npmrc` — pnpm virtual store length for this repository.
- `apps/mobile/jest.config.cjs` — pnpm real-path transform exception.
- `apps/mobile/package.json`, `pnpm-lock.yaml` — SDK-managed/runtime and test dependencies.
- `apps/mobile/src/services/query/queryLifecycle.ts` — RN 0.88 AppState typing compatibility.
- `docs/engineering/EXPO_SDK_58_UPGRADE_REPORT.md` — this report.

The ignored Android CNG project was regenerated with SDK 58 `expo prebuild --platform android`; no tracked native source was overwritten. Expo 57 prebuild’s clean-by-default behavior was confirmed in the SDK notes.

## Verification evidence

- SDK 55 baseline: TypeScript passed; after Jest configuration correction, 5 suites / 29 tests passed.
- SDK 56: TypeScript and 29 tests passed. Expo Doctor’s only remaining finding was its documented Hermes V1 regression, leading to SDK 57.
- SDK 57: Expo Doctor 21/21; TypeScript passed; 5 suites / 29 tests passed; ESLint passed; iOS and Android export succeeded (about 2.0 MB each); API lint passed with six existing warnings; API generated-types check passed; mobile budget passed.
- SDK 58: Expo Doctor 20/20; TypeScript passed after the AppState adjustment; 5 suites / 29 tests passed; ESLint passed; Prettier passed for mobile and package manifests; frozen-lockfile install passed. Expo export succeeded for iOS and Android at about 2.1 MB per bundle. Mobile bundle budget passed.
- Expo Doctor was run from `apps/mobile`; invocation from monorepo root cannot discover the SDK. `expo install --check` network validation was unavailable in this environment (React Native Directory connection returned `EACCES`); SDK Doctor was used for dependency validation.
- API lint passes with six existing warnings. `api:check-generated` was blocked when Redocly attempted to open the existing `contracts/dist/openapi.yaml` with `EPERM`; no API source/generated type changes were made.
- Root Prettier check reports the pre-existing formatting warning in `pnpm-workspace.yaml`; mobile and package files pass.

## Android and iOS

SDK 58 CNG prebuild succeeded. Android debug compilation was attempted twice using the repository’s single-worker x86_64 Gradle invocation with Gradle 9.4.1 and Android Build Tools 37. It configures AGP 9, generates autolinking/codegen tasks, and repeatedly stalls at `:app:processDebugNavigationResources` without an error or completion. No debug or release APK result is claimed. Expo Modules Core reports that its prebuilt library targets RN 0.88.1 while SDK alignment installed RN 0.88.2, so this build falls back to compiling it from source. iOS JS bundle generation passed; native iOS compilation/device verification is unavailable on Windows.

There was no comparable SDK 55 timing baseline, so no performance comparison is claimed. No physical-device or manual verification-flow test was performed.

## Security and scope

No API schemas, generated API types, backend code, database migrations, auth/session contracts, identifiers, or network security policies were modified. Package manager reported only existing deprecated subdependency notices and an ignored `@parcel/watcher` build script; no vulnerability audit was completed, so this is not a security sign-off.

## Rollback

Review the branch diff, then revert the listed source/config/manifest/documentation changes on this isolated branch. Restore SDK 55 manifests and lockfile from baseline commit `3fd68e7`; rerun frozen install using the repo-local pnpm setting. The Android directory is ignored CNG output and can be regenerated from whichever manifest version is checked out.

## Follow-up

Resolve the Android `:app:processDebugNavigationResources` hang and complete debug/release APK builds, install/cold-start and manual verification-flow checks. Run native iOS verification in an authorized macOS/Xcode environment. Revisit Expo Modules Core’s prebuilt RN patch alignment if faster build consumption is desired. Animated splash work remains a separate work package.
