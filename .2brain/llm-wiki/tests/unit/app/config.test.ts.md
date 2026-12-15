---
source: tests/unit/app/config.test.ts
source_sha256: 905662db005c8a192ec1a82903ceb16f026786b40ce9e657af05900775d3c368
context_sha256: 456844c03e0f32c8c0e39a8b87a455a41a998aa7b7daef1f78a63c36f6f31560
generated_at: 2026-12-14T13:34:40.584114+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/config.test.ts

## Purpose
Unit tests for `APP_CONFIG_SLICES`, the app tier's own boot-time configuration slices. `src/app.ts` folds these slices into `assertModuleConfig`. This file checks only what these slices require and reject. The gate's general mechanism (collecting errors, reporting once, skipping presence rules under test) is tested in `tests/unit/kernel/module-config.test.ts`.

## Key elements
- **`withoutEnvironmentInThisFile([...])`**: clears every `NODE_*` variable the file touches (URL, CORS, frontend URL, pseudonym key, SMTP, analytics, mail transport, e2e flag, log fields, antibot, consent) before each case.
- **`configure()`**: sets a baseline that passes every unconditional check: `NODE_ENV=development`, `NODE_URL`, and `NODE_SUPPORT_EMAIL`.
- **`assertApp()`**: calls `assertModuleConfig([], APP_CONFIG_SLICES)`, which mirrors how `src/app.ts` wires it.
- **`e2eSmtp(host)`**: sets up an e2e run (`NODE_E2E_RUN=1`) with the SMTP transport and full credentials, pointing at `host`.
- **`afterEach`**: calls `resetAnalyticsProvider()`, because the provider is memoised on first resolve.
- **Test groups**:
  - *application-wide variables*:
    - `NODE_URL` is always required.
    - `NODE_CORS_ORIGIN`, `NODE_FRONTEND_URL` and `NODE_PSEUDONYM_KEY` are production-only. Outside production they may be unset. In production they are required.
    - The CORS and frontend URL cases also treat an unset `NODE_ENV` and `staging` as deployments that need the variable.
  - *a bare environment*: boots with mail, the antibot rung and the email policy all defaulting off.
  - *support address*: `NODE_SUPPORT_EMAIL` is required and must look like an address.
  - *SMTP group*: a host without user, pass and sender is refused. A fully configured host is accepted.
  - *mail guards*: an unset transport is accepted in production. In an e2e run, a real SMTP host or an unset host is refused. `localhost`, `127.0.0.1`, `::1` and `mailpit` are allowed. `log` and `outbox` transports are allowed with any host. A non-e2e run is left alone.
  - *provider-selector group*: unrecognized `NODE_ANALYTICS_PROVIDER`, `NODE_MAIL_TRANSPORT`, `NODE_LOG_PERSONAL_FIELDS` and `NODE_ANTIBOT_PROVIDER` values are refused at boot. Known values are accepted:
    - analytics: `umami`, `posthog`, `none`
    - mail transport: `smtp`, `log`, `outbox`
    - log personal fields: `hash`, `redact`, `plain`
  - *antibot provider group*: `altcha` requires `NODE_ANTIBOT_ALTCHA_SECRET`. `turnstile` requires both its site key and its secret. The visible part of the file ends partway through this group.

## Relationships
- **`src/app/config.ts`**: exports `APP_CONFIG_SLICES`, the subject under test.
- **`src/kernel/module-config.ts`**: exports `assertModuleConfig`, the gate that runs the slices.
- **`src/infrastructure/observability/analytics/index.ts`**: exports `resetAnalyticsProvider`, called after each case to clear the memoised provider.
- **`tests/support/environment.ts`** (imported as `@tests/environment`): exports `withoutEnvironmentInThisFile` and `setEnvironment`, which isolate and set environment variables.

## Notes
- Every case moves `NODE_ENV` away from `test`, because the gate short-circuits under the test environment and the assertions would otherwise check nothing.
- `setEnvironment({ X: undefined })` is how a variable is unset.
- The "boots in production with NODE_FRONTEND_URL set" case asserts `not.toThrow(/NODE_FRONTEND_URL/)`. That only checks that this variable is not named in an error, so other failures would not fail it.
- The antibot checks used to live in the antibot module's manifest. They now sit in the app slices because the human-challenge gate is cross-cutting middleware that keeps running even when the antibot HTTP routes are not mounted.
