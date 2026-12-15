---
source: tests/support/setup-environment.ts
source_sha256: 60539be889fba7dd49292617413bcd0c2516b870f55ea17eb8866ba51f3478d1
context_sha256: da653c52a14f4bda877793230a4a9bcc2bbfcc7eb410d4b1108dd7a750642176
generated_at: 2026-12-14T13:31:21.876208+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/setup-environment.ts

## Purpose
Jest `setupFiles` module that sets the test worker's default environment variables. `setup.ts` imports it first. The config store snapshots `process.env` at its first read, and `setup.ts` imports i18n and validation messages that may read config while loading. Writes made after those imports would never be seen, so this file runs before them.

## Key elements
This file has no exports. It is a sequence of `process.env` assignments.
- **Rate-limit budgets** are raised well above production values:
  - The global limit `NODE_RATE_LIMIT_MAX` is `100000`.
  - The window `NODE_RATE_LIMIT_WINDOW_MS` is `600000` (ten times the default).
  - The credential limiters use five `NODE_AUTH_RATE_LIMIT_*` variables, all `10000`: `NODE_AUTH_RATE_LIMIT_MAX`, `NODE_AUTH_RATE_LIMIT_ADDRESS_MAX`, `NODE_AUTH_RATE_LIMIT_BLOCK_MAX`, `NODE_AUTH_RATE_LIMIT_DEVICE_MAX` and `NODE_AUTH_RATE_LIMIT_SIGNED_IN_MAX`.
  - Signup and reset each have three budgets, `NODE_SIGNUP_RATE_LIMIT_*` and `NODE_RESET_RATE_LIMIT_*`, all set to `1000`.
  - Other limiters are set to `1000`: upload, per-recipient mail, create-note, MFA send (two variables), API key, and password check (two variables).
- **Identity and config defaults**:
  - `NODE_SUPPORT_EMAIL`.
  - The `NODE_LEGAL_*` operator details.
  - `NODE_SMTP_HOST` is `smtp.test.invalid`.
  - `NODE_MONGO_MAX_TIME_MS` is `60000`.
- **Secrets and keys** are fixed test values:
  - `NODE_METRICS_TOKEN`.
  - `NODE_TOKEN_ACCESS` and `NODE_TOKEN_REFRESH`.
  - `NODE_TOTP_ENCRYPTION_KEY`.
  - `NODE_DEVICE_COOKIE_SECRET`.
  - `NODE_WEBHOOK_SECRET_ENCRYPTION_KEY`.
  - `NODE_PSEUDONYM_KEY`.
  - `NODE_PII_ENCRYPTION_KEY`.
- **Behavior switches**:
  - `NODE_PASSWORD_BREACH_HIBP` is `off`, so tests make no live HIBP call.
  - `NODE_MAIL_TRANSPORT` is `log`.
  - `SUPPRESS_JEST_WARNINGS` is `true`.

## Relationships
- `tests/support/setup.ts` imports this file first. Imports evaluate in order, so these writes land before i18n or validation-message imports can trigger a config read.

## Notes
- Every line uses `??=`, so a real environment variable wins. The one exception is `NODE_MAIL_TRANSPORT`, which is assigned unconditionally so a suite can never reach a real mail server. A suite that needs another transport (`smtp` with a mocked nodemailer, `outbox`) sets it through `setEnvironment`.
- Only budgets are raised. Business rules such as caps and per-line ceilings must not be, because the scenario suites build the demo shop in this environment and would pass seeds that production refuses. A case that needs a looser rule uses `withEnvironmentOverrides`.
- Limits are raised, not disabled, so runaway loops still terminate. The limiters' own tests can still set lower values.
- Related limiters are raised together. Raising only some of them just moves which one a suite trips over.
- `NODE_MFA_CHALLENGE_MAX` is deliberately left at its production default (5). `two-factor.test.ts` depends on it to prove a challenge dies after too many wrong guesses.
- The rate-limit value is a literal and is not imported from `rate-limit.ts`. Importing it would evaluate `buildRateLimiter()` before the variable is set.
- A stray 429 usually points back to this file. The fuzz suite sets the floor for the global limit, and a new module may require raising it again.
- Test runs load no `.env` (`jest.config.js`), so these values are the only source of secrets. Without them, jose cannot import an empty JWT key, and keyed digests throw when `NODE_PSEUDONYM_KEY` is unset.
- Individual tests can still change some of these values after this file runs. For example, `breached-passwords.test.ts` turns HIBP on with a faked `fetch`.
