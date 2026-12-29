---
source: tests/support/setup-environment.ts
source_sha256: 700774c55e146b8aadafb6579e72e73a97edbd3301b5b18ca032b97ccc246acb
context_sha256: da653c52a14f4bda877793230a4a9bcc2bbfcc7eb410d4b1108dd7a750642176
generated_at: 2026-12-29T06:45:30.134130+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/setup-environment.ts

## Purpose
Sets the default environment variables for every jest worker. It is jest's `setupFiles` entry and is imported first by `setup.ts`. The config store snapshots `process.env` at its first read. `setup.ts` imports i18n and validation messages, which may read config as they load. These writes therefore have to run before those imports.

## Key elements
This file has no exports. It is a series of `process.env.X ??= ...` side-effect assignments, grouped as follows:
- **Rate-limit budgets (raised, not disabled):**
  - General per-IP limit: `NODE_RATE_LIMIT_MAX` (100000), plus the shared window `NODE_RATE_LIMIT_WINDOW_MS` (600000).
  - Credential limiters: `NODE_AUTH_RATE_LIMIT_*` (MAX, ADDRESS_MAX, BLOCK_MAX, DEVICE_MAX, SIGNED_IN_MAX, all 10000).
  - Signup and reset limiters: `NODE_SIGNUP_RATE_LIMIT_*` and `NODE_RESET_RATE_LIMIT_*` (1000).
  - Other limiters (1000): upload, per-recipient mail, notes, MFA send (`NODE_MFA_SEND_MAX`, `NODE_MFA_ACCOUNT_SEND_MAX`), API key, and password check.
- **Site and mail identity:** `NODE_SUPPORT_EMAIL` and the `NODE_LEGAL_*` operator details (Italian example company).
- **Persistence:** `NODE_MONGO_MAX_TIME_MS` is 60000, a ceiling a busy host cannot trip.
- **Third-party isolation:** `NODE_PASSWORD_BREACH_HIBP` is `'off'`, so no live call to `api.pwnedpasswords.com` is made.
- **Secrets and keys:** `NODE_METRICS_TOKEN`, `NODE_TOKEN_ACCESS`, `NODE_TOKEN_REFRESH`, `NODE_TOTP_ENCRYPTION_KEY`, `NODE_DEVICE_COOKIE_SECRET`, `NODE_WEBHOOK_SECRET_ENCRYPTION_KEY`, `NODE_PSEUDONYM_KEY` and `NODE_PII_ENCRYPTION_KEY`. All are dummy test values.
- **Mail:** `NODE_MAIL_TRANSPORT` is forced to `'log'` with a plain `=`, and `NODE_SMTP_HOST` defaults to `smtp.test.invalid`.
- **Jest noise:** `SUPPRESS_JEST_WARNINGS` is `'true'`, which silences Mongoose's fake-timer notice.

## Relationships
- `tests/support/setup.ts` imports this file first. Imports evaluate in order, so everything here lands before i18n or validation-message modules can read config.
- The comments refer to production code that reads these variables: the rate-limit middleware (`src/infrastructure/http/middlewares/rate-limit.ts`), `account/rate-limits.ts`, session config, two-factor, webhooks and `pii-encryption.ts`. The file imports none of them.
- Individual tests override values with `withEnvironmentOverrides` or `setEnvironment`. Examples are `two-factor.test.ts`, `breached-passwords.test.ts` and `query-time-limit.test.ts`.

## Notes
- Every default uses `??=`, so a real environment variable wins. The exception is `NODE_MAIL_TRANSPORT`, which is always assigned so a suite can never reach a real mail server.
- Only budgets are raised here, never business rules such as caps or per-line ceilings. Scenario suites build the demo shop in this environment, so a raised rule would let a seed pass that production refuses. A case that needs looser rules sets them itself.
- The limit values are literals rather than imports from `rate-limit.ts`. Importing it would build the limiter before the variable is set.
- All four credential budgets must be raised together. Raising only one just moves where the suite trips.
- `NODE_MFA_CHALLENGE_MAX` is deliberately left at its production default (5). `two-factor.test.ts` relies on it to prove the tight challenge limit still catches concurrent wrong guesses.
- A stray 429 in tests, especially from the fuzz suite, usually points to a budget here that a new module has tipped. Raise it again.
- A test run loads no `.env` (per `jest.config.js`), so this file is the only source of these secrets.
