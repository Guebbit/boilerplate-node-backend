---
source: src/modules/locales/tests/unit/apps.test.ts
source_sha256: 6701aed5cc7d0f6d96dc58a81673ac8ee9bdef44a19c844fee43ca9f79c3701c
context_sha256: 7ba936df4d5e49e17e287d5ae92963ee5651179683c679cb556b4cd7cbbce98c
generated_at: 2026-12-14T11:57:01.884470+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/tests/unit/apps.test.ts

## Purpose
Unit tests for the locale app registry in `src/modules/locales/apps.ts`. They check that the registry is built from environment configuration, with a demo backend/frontend pair as the default. The registry's readers are lazy, so each case sets the environment and then reads.

## Key elements
- `KEYS`: the three environment variables that name the locale apps: `NODE_LOCALE_APP_BACKEND`, `NODE_LOCALE_APP_FRONTEND` and `NODE_LOCALE_APPS_EXTRA`.
- `withoutEnvironmentInThisFile(KEYS)`: called at file level to clear and restore these variables around the cases. The header comment says `afterEach` restores the suite's starting environment.
- Test cases in `describe('the app registry')`:
  - **Defaults**: `listApps()` returns `demo-be` (label "API", backend) and then `demo-fe` (label "Frontend", frontend). `backendApp()` and `frontendApp()` return those ids.
  - **Environment ids**: setting `NODE_LOCALE_APP_BACKEND` and `NODE_LOCALE_APP_FRONTEND` replaces the two ids (`app-api`, `app-web`).
  - **Extra frontends**: `NODE_LOCALE_APPS_EXTRA` is a comma-separated list of `id` or `id=Label` entries. Whitespace is trimmed and empty entries are skipped. An unlabelled entry uses its id as its label. A duplicate of an existing id (`demo-fe=Again`) is dropped, so the first entry wins.
  - **Classification**: `frontendAppIds()`, `isFrontendApp()` and `isKnownApp()` distinguish frontend apps, the backend app and unknown ids.

## Relationships
- Imports `backendApp`, `frontendApp`, `frontendAppIds`, `isFrontendApp`, `isKnownApp` and `listApps` from `src/modules/locales/apps.ts`, the module under test.
- Imports `setEnvironment` and `withoutEnvironmentInThisFile` from `tests/support/environment.ts` (aliased as `@tests/environment`). They control the process environment for each case.

## Notes
- Cleanup matters: according to the header comment, a leaked `NODE_LOCALE_APPS_EXTRA` could make an unrelated contract test accept an app nobody configured.
- No cache reset appears in the test, which matches the comment that the readers are lazy and read the environment on each call.
