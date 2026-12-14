---
source: tests/integration/auth-hardening.test.ts
source_sha256: c5c083fbb01bcfab604c1d6200323170d2ad3b336e272c25a710658ac0b91769
context_sha256: 15740fdfebfb17d3fd65a909f5163e5d04513f8a61c80c550ddf6f1913de0f25
generated_at: 2026-12-14T08:35:54.508738+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/auth-hardening.test.ts

## Purpose
Root-level integration suite for the global Express error handler, `handleUncaughtError`. It checks over real HTTP (supertest) that uncaught throws and body-parser rejections do not leak internals and map to the correct status and error code. It lives at the root because every module's errors pass through this handler. Credential-endpoint rate limiting and the antibot challenge gate are deliberately excluded and are tested in the sign-in module.

## Key elements
- `answerFor(thrown)`: helper that mounts an Express app with a route that throws `thrown`, followed by `handleUncaughtError`, and returns the supertest response. It exercises Express's own routing of a synchronous throw to the error handler.
- `describe('the 500 handler')`, with these cases:
  - **No leakage:** an `Error` containing a connection string with credentials yields a 500. The body does not contain the secret or host, and has `errors[0].code === 'INTERNAL_SERVER_ERROR'` and a non-empty message.
  - **Oversized body:** a real `express.json({ limit: '100b' })` rejection yields 413 with code `CONTENT_TOO_LARGE`.
  - **`expose: false`:** an error with `status: 400, expose: false` is still answered as a 500.
  - **Exposed 5xx:** an error with `status: 503, expose: true` is answered as a 500, and its message is not leaked.
  - **Multer limits:** `it.each` over `LIMIT_FILE_SIZE` (413), `LIMIT_FIELD_VALUE` (413) and `LIMIT_FILE_COUNT` (400). The body must equal `[{ code, message: t('generic.error-upload-refused'), details: { field: 'avatar' } }]`.
  - **No field:** a `MulterError` with no field omits `details`.

## Relationships
- `@app/error-handling` (`src/app/error-handling.ts`): provides `handleUncaughtError`, the unit under test.
- `@infrastructure/i18n` (`src/infrastructure/i18n/index.ts`): provides `t`, used to compute the expected translated multer message. `src/infrastructure/i18n/context.ts` is a graph neighbor, but the file doesn't use it directly.

## Notes
- The body-parser test drives the real parser instead of faking `.status` on an `Error`. This verifies that the handler reads the fields body-parser actually sets.
- The handler honors a client-facing status only when the error is a 4xx and `expose` is true. Both halves of that rule have their own test.
- `multer` is imported dynamically inside each multer test.
