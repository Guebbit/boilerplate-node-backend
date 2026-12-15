---
source: tests/integration/auth-hardening.test.ts
source_sha256: c5c083fbb01bcfab604c1d6200323170d2ad3b336e272c25a710658ac0b91769
context_sha256: 15740fdfebfb17d3fd65a909f5163e5d04513f8a61c80c550ddf6f1913de0f25
generated_at: 2026-12-14T13:06:17.209788+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/auth-hardening.test.ts

## Purpose
Root-level integration suite for the global Express error handler, `handleUncaughtError`. It is kept at the root because every module's uncaught throw and every body-parser rejection passes through that handler. Despite the file name, rate limiting and the antibot challenge gate are not covered here. Those belong to the sign-in module and are tested there.

## Key elements
- `answerFor(thrown)`: test helper that mounts an Express app with a `/boom` route that throws the given value, then `handleUncaughtError`. It returns the supertest response. The route throws instead of calling the handler directly, so the tests also check that Express routes a synchronous throw to the handler.
- `describe('the 500 handler')` contains these cases:
  - **No leakage:** an `Error` containing a connection string with credentials produces a 500. The body must not contain the secret or host. It returns `errors[0].code` of `INTERNAL_SERVER_ERROR` and a non-empty message.
  - **Oversized body:** a real `express.json({ limit: '100b' })` parser rejection, not a faked error, yields 413 with code `CONTENT_TOO_LARGE`.
  - **`expose: false`:** an error with `status: 400` and `expose: false` is still answered with a 500.
  - **Exposed 5xx:** an error with `status: 503` and `expose: true` is still answered with a 500, and its message is not leaked.
  - **`MulterError` mapping:** `it.each` over `LIMIT_FILE_SIZE` (413), `LIMIT_FIELD_VALUE` (413) and `LIMIT_FILE_COUNT` (400). The body must equal `[{ code, message: t('generic.error-upload-refused'), details: { field: 'avatar' } }]`.
  - **No field:** a `MulterError` without a field name omits `details`.

## Relationships
- `@app/error-handling` (`src/app/error-handling.ts`): provides `handleUncaughtError`, the unit under test.
- `@infrastructure/i18n` (`src/infrastructure/i18n/index.ts`): provides `t`, used to compute the expected translated upload-refusal message. `context.ts` in the same folder is a graph neighbor, but this file does not reference it directly.
- External libraries: `express`, `supertest`, and a dynamic `import('multer')` for `MulterError`.

## Notes
- The handler's rule, as the tests show it, is that a client status is honored only when the error is exposed (`expose`) and the status is a 4xx. Everything else becomes a generic 500.
- `MulterError` is the one throw shape the handler still translates by hand. Byte limits map to 413, and count or shape limits map to 400.
- The tests assert on stable `code` values and on `t(...)` output, not on literal English text.
