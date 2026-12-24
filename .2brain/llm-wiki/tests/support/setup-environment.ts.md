---
source: tests/support/setup-environment.ts
source_sha256: 22b29b37ceea08f5c28bd859636d9d4be09d4c149866ed4bdcd4d5282617015b
context_sha256: da653c52a14f4bda877793230a4a9bcc2bbfcc7eb410d4b1108dd7a750642176
generated_at: 2026-12-24T04:34:13.161708+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/setup-environment.ts

## Purpose
Jest `setupFiles` entry that sets the test worker's default environment variables. `setup.ts` imports it first. The config store reads `process.env` once, at its first read. The imports in `setup.ts` (i18n, validation messages) may read config as they load. These writes therefore have to come before any of them, or the config snapshot would never see them.

## Key elements
This file has no exports. It only assigns `process.env` values. Unless noted, each uses `??=`, so a real environment variable wins.

- **Rate-limit budgets**
  - `NODE_RATE_LIMIT_MAX`: `'100000'`, which is 100x the live default. It is raised rather than disabled, so a runaway loop still ends. The fuzz suite sets the floor.
  - `NODE_UPLOAD_RATE_LIMIT_MAX`: `'1000'`.
  - `NODE_NOTE_RATE_LIMIT_MAX`: `'1000'`.
  - `NODE_API_KEY_RATE_LIMIT_MAX`: `'1000'`.
  - `NODE_RATE_LIMIT_WINDOW_MS`: `'600000'`, which is ten minutes. A real one-minute window could roll over mid-run.
- **Mail**
  - `NODE_SUPPORT_EMAIL`: `support@example.com`. Mail config refuses to load without it.
  - `NODE_MAIL_TRANSPORT`: `'log'`. This is a plain assignment, not `??=`, so the shell and `.env` cannot override it and no suite reaches a real mail server.
  - `NODE_SMTP_HOST`: `smtp.test.invalid`. It marks the environment as mail-capable, and nothing is delivered.
- **Persistence**
  - `NODE_MONGO_MAX_TIME_MS`: `'60000'`. The query time limit stays wired in but is too high for a busy machine to trip.
- **Secrets**
  - `NODE_PSEUDONYM_KEY`: a test key. There is no built-in key, and every keyed digest throws without one.
  - `NODE_PII_ENCRYPTION_KEY`: a test key for the PII encryption ring.
- **Mongoose**
  - `SUPPRESS_JEST_WARNINGS`: `'true'`. It silences Mongoose's notice about jest mock timers.

## Relationships
- `tests/support/setup.ts` imports this file first. Import order guarantees the defaults are in place before i18n or validation-message modules can read config.

## Notes
- Only budgets are raised here. Business rules (a cap, a per-line ceiling) are never raised. Scenario suites build the demo shop in this environment, so a raised rule would pass a seed that production refuses. A case that needs a looser rule sets it itself with `withEnvironmentOverrides`.
- The rate-limit values are literals, not imported from the rate-limit middleware. Importing it would build the limiter before the variable is set.
- A suite that wants a different mail transport names it through `setEnvironment`.
- A 429 in a test is a status no endpoint declares, so it shows up as a failed contract assertion. It points at these limits, not at the code under test. If a new module trips it, raise the limit again.
