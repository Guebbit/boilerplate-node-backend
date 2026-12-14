---
source: tests/unit/app/config.test.ts
source_sha256: 905662db005c8a192ec1a82903ceb16f026786b40ce9e657af05900775d3c368
context_sha256: 456844c03e0f32c8c0e39a8b87a455a41a998aa7b7daef1f78a63c36f6f31560
generated_at: 2026-12-14T08:53:21.016402+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/config.test.ts

## Purpose
Unit tests for `APP_CONFIG_SLICES`, the app tier's boot-time configuration slices that `src/app.ts` folds into `assertModuleConfig`. The gate's own mechanism (collecting errors, reporting once, skipping presence rules under test) is tested in `tests/unit/kernel/module-config.test.ts`. This file only asserts what the app's slices require.

## Key elements
- **`withoutEnvironmentInThisFile([...])`**: clears every `NODE_*` variable the suite touches. Its `beforeEach` resets them for each case.
- **`configure()`**: a baseline that passes every unconditional check. It sets `NODE_ENV=development`, `NODE_URL`, and `NODE_SUPPORT_EMAIL`.
- **`assertApp()`**: calls `assertModuleConfig([], APP_CONFIG_SLICES)`, mirroring how `src/app.ts` wires it.
- **`e2eSmtp(host)`**: sets up an e2e run (`NODE_E2E_RUN=1`) with the `smtp` transport and full SMTP credentials pointed at `host`.
- **`afterEach`**: calls `resetAnalyticsProvider()`, because the analytics provider is memoised on first resolve.
- **Test groups**, each asserting that boot throws or does not throw with a message matching the variable name:
  - **Application-wide variables**
    - `NODE_URL` is always required.
    - `NODE_CORS_ORIGIN`, `NODE_FRONTEND_URL` and `NODE_PSEUDONYM_KEY` are production-only. They are required when `NODE_ENV` is `production`.
    - `NODE_CORS_ORIGIN` and `NODE_FRONTEND_URL` are also required when `NODE_ENV` is `staging` or unset.
  - **A bare environment**: boots with mail, antibot and email policy all off.
  - **The support address**: `NODE_SUPPORT_EMAIL` is required and must look like an address.
  - **The SMTP group**: a host without `NODE_SMTP_USER`, `NODE_SMTP_PASS` and `NODE_SMTP_SENDER` is refused. A full set is accepted.
  - **The mail guards**:
    - An unset `NODE_MAIL_TRANSPORT` is accepted in production.
    - During an e2e run, a non-local SMTP host or a missing host is refused. `localhost`, `127.0.0.1`, `::1` and `mailpit` are allowed. The `log` and `outbox` transports are allowed with any host. Outside an e2e run, any host is allowed.
  - **The provider-selector group**: unrecognized values are refused at boot for `NODE_ANALYTICS_PROVIDER` (known: `umami`, `posthog`, `none`), `NODE_MAIL_TRANSPORT` (`smtp`, `log`, `outbox`), `NODE_LOG_PERSONAL_FIELDS` (`hash`, `redact`, `plain`) and `NODE_ANTIBOT_PROVIDER`.
  - **The antibot provider group**: `altcha` requires `NODE_ANTIBOT_ALTCHA_SECRET`. `turnstile` requires both its site key and its secret. The visible content ends partway through this group.

## Relationships
- **`src/app/config.ts`**: provides `APP_CONFIG_SLICES`, the subject under test.
- **`src/kernel/module-config.ts`**: provides `assertModuleConfig`, which runs the slices.
- **`src/infrastructure/observability/analytics/index.ts`**: provides `resetAnalyticsProvider`, called after each test to clear the memoised provider.
- **`tests/support/environment.ts`** (imported as `@tests/environment`): provides `withoutEnvironmentInThisFile` and `setEnvironment` for isolating and setting env vars.

## Notes
- Every case must set `NODE_ENV` to something other than `test`, because the gate short-circuits under the test environment. `configure()` uses `development`.
- Production-only rules are tested by setting `NODE_ENV=production`, and by `staging` and unset values for the "a server is not a developer" cases.
- The antibot checks live in the app config rather than in `modules/antibot`'s manifest. The human-challenge gate is cross-cutting middleware that `account` and `tasks` call directly. It keeps running even if antibot's HTTP routes are not mounted.
- The test "boots in production with `NODE_FRONTEND_URL` set" uses `.not.toThrow(/NODE_FRONTEND_URL/)`. It only checks that no error matches that variable, not that boot succeeds overall.
