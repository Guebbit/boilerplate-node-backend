---
source: tests/integration/auth-hardening.test.ts
source_sha256: b6b51c0c565b9604c3a17b815df9c5630e046beb20e77636700721b222f5f7ef
context_sha256: 15740fdfebfb17d3fd65a909f5163e5d04513f8a61c80c550ddf6f1913de0f25
generated_at: 2026-12-24T23:36:45.716382+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/auth-hardening.test.ts

## Purpose
Root-level integration suite for the global Express error handler (`handleUncaughtError`). It checks that unexpected errors never leak internals to clients, and that deliberate upload refusals are still answered as 4xx. It lives at the root because every module's uncaught throw and body-parser rejection passes through this handler. Credential-endpoint rate limiting and the antibot challenge gate are deliberately not tested here. They belong to the sign-in module's own tests.

## Key elements
- `answerFor(thrown)`: helper that mounts a throwing `GET /boom` route on a fresh Express app, adds `handleUncaughtError` as the error middleware, and returns the supertest response. It goes through real HTTP so the suite also checks that Express routes a synchronous throw to the handler.
- `describe('the 500 handler')` tests:
  - **No leakage:** an `Error` containing a DB connection string with credentials gives a 500. The body contains neither `hunter2` nor `internal-db`. It carries `errors[0].code === 'INTERNAL_SERVER_ERROR'` and a non-empty message.
  - **`expose: false`:** an error with `status: 400, expose: false` still gives a 500.
  - **Exposed 5xx:** an error with `status: 503, expose: true` gives a 500 and its message (`upstream`) is not returned.
  - **Multer limits (`it.each`):** `MulterError` codes `LIMIT_FILE_SIZE` and `LIMIT_FIELD_VALUE` give 413. `LIMIT_FILE_COUNT` gives 400. The body is `errors: [{ code, message: t('generic.error-upload-refused'), details: { field: 'avatar' } }]`.
  - **No field:** a `MulterError` with no field omits `details`.

## Relationships
- `src/app/error-handling.ts`: provides `handleUncaughtError`, the handler under test.
- `src/infrastructure/i18n/index.ts`: provides `t`, used to compute the expected translated upload-refusal message.
- `src/infrastructure/i18n/context.ts`: no direct import. It is a graph neighbor of the i18n index.

## Notes
- A client-facing status requires both a 4xx status and `expose` set. Dropping the `expose` check would let libraries that annotate internal failures with a 4xx leak that status.
- `MulterError` is the only throw shape the handler still translates by hand. Its English text is replaced by a translated sentence, and byte limits map to 413 while count or shape limits map to 400.
- `multer` is imported dynamically inside each multer test.
