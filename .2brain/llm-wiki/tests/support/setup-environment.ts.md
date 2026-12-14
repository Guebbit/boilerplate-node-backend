---
source: tests/support/setup-environment.ts
source_sha256: 314f07c0edb669e00cb5680e9c95a245d12894bafbd9ba4274d76cd762c7fea4
context_sha256: da653c52a14f4bda877793230a4a9bcc2bbfcc7eb410d4b1108dd7a750642176
generated_at: 2026-12-14T08:51:04.867292+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/setup-environment.ts

## Purpose
Sets the worker's default environment variables for the test suite. It is registered as jest's `setupFiles` and imported first by `setup.ts`. It exists as a separate file because the config store reads `process.env` once, at the first read. Imports in `setup.ts` (i18n, validation messages) may read config as they load, so these writes must be evaluated before them.

## Key elements
The file has no exports. It only assigns `process.env` values at module load.

- **Rate-limit budgets** (raised, not disabled, so a runaway loop still terminates):
  - `NODE_RATE_LIMIT_MAX` = `'100000'`, which is 100x the live default. It is sized by the fuzz suite, which fires `TEST_FUZZ_RUNS` requests per operation for admin, customer and anonymous callers from one address.
  - `NODE_UPLOAD_RATE_LIMIT_MAX` = `'1000'`. The upload limiter spends budget on successful uploads.
  - `NODE_NOTE_RATE_LIMIT_MAX` = `'1000'`. This limiter is keyed per account.
  - `NODE_API_KEY_RATE_LIMIT_MAX` = `'1000'`. This limiter is keyed per credential.
  - `NODE_RATE_LIMIT_WINDOW_MS` = `'600000'`, a tenfold longer shared window so it doesn't roll over mid-run.
- **Required config:**
  - `NODE_SUPPORT_EMAIL` = `support@example.com`. Mail config refuses to load without it.
  - `NODE_SMTP_HOST` = `smtp.test.invalid`. It marks the environment mail-capable, and nothing is delivered.
  - `NODE_PSEUDONYM_KEY` and `NODE_PII_ENCRYPTION_KEY` are test keys. There is no built-in pseudonym key, so keyed digests throw without one.
- **Timeouts:** `NODE_MONGO_MAX_TIME_MS` = `'60000'`. This keeps the query time limit wired in but too high for a busy host to trip.
- **Mail transport:** `NODE_MAIL_TRANSPORT = 'log'` is assigned unconditionally, so no suite can reach a real mail server.
- **Warnings:** `SUPPRESS_JEST_WARNINGS` = `'true'` silences Mongoose's notice about jest mock timers.

## Relationships
- `tests/support/setup.ts` imports this file first. Import order guarantees these writes happen before i18n or validation-message modules can trigger a config read.

## Notes
- Every line uses `??=`, so a real environment variable wins. The exception is `NODE_MAIL_TRANSPORT`, which is a plain assignment.
- Only budgets are raised here. Business rules (caps, per-line ceilings) are never loosened, because the scenario suites seed the demo shop in this environment and a loosened rule would let through seeds that production refuses. A case that needs a looser rule should use `withEnvironmentOverrides`.
- The `100000` rate limit is a literal rather than an import from the rate-limit module. Importing would evaluate `buildRateLimiter()` before the variable was set.
- A 429 in a contract or fuzz assertion is a status no endpoint declares, so it points here rather than at a real defect. If a new module tips the limit, raise it again.
- A suite that needs a different mail transport (`smtp` with a mocked nodemailer, or `outbox`) names it through `setEnvironment`.
- A test that needs a different Mongo query time limit sets its own.
