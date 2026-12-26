---
source: tests/integration/auth-hardening.test.ts
source_sha256: b6b51c0c565b9604c3a17b815df9c5630e046beb20e77636700721b222f5f7ef
context_sha256: 15740fdfebfb17d3fd65a909f5163e5d04513f8a61c80c550ddf6f1913de0f25
generated_at: 2026-12-25T00:46:48.850404+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/auth-hardening.test.ts

## Purpose
Root-level integration suite for the global Express error handler (`handleUncaughtError`). Every module's uncaught throw and every body-parser rejection passes through that handler, so its tests sit at the root rather than in a single module. The suite checks that unexpected errors don't leak internal details to clients and that deliberate upload refusals still return proper 4xx responses. Credential-endpoint rate limiting and the antibot gate are explicitly out of scope. They are tested in the sign-in module.

## Key elements
- `answerFor(thrown)`: test helper. It builds a small Express app with a `GET /boom` route that throws the given value and mounts `handleUncaughtError` after it. It returns the supertest response. This exercises the real HTTP path, including Express routing a synchronous throw to the error handler.
- `describe('the 500 handler')`: the suite. Its cases are:
  - An unexpected `Error` containing a connection string with credentials returns 500. The body doesn't contain the secret or host. `errors[0].code` is `INTERNAL_SERVER_ERROR` and the message is non-empty.
  - An error with `status: 400, expose: false` still returns 500. The 4xx is ignored unless the error exposes itself.
  - An error with `status: 503, expose: true` returns 500 and its message is not echoed. An exposed 5xx is still a server fault.
  - A parameterized case for `MulterError` codes: `LIMIT_FILE_SIZE` and `LIMIT_FIELD_VALUE` return 413, and `LIMIT_FILE_COUNT` returns 400. The body is `errors: [{ code, message: t('generic.error-upload-refused'), details: { field: 'avatar' } }]`.
  - A `MulterError` with no field returns 400 and the body omits `details`.

## Relationships
- `@app/error-handling` (`src/app/error-handling.ts`): provides `handleUncaughtError`, the only unit under test.
- `@infrastructure/i18n` (`src/infrastructure/i18n/index.ts`): provides `t`, which the tests use to compute the expected translated upload-refusal message. `src/infrastructure/i18n/context.ts` is a neighbor in the graph, but this file doesn't use it directly.

## Notes
- `multer` is imported dynamically inside the tests with `await import('multer')`.
- Responses use an `errors` array of `{ code, message, details? }` objects.
- Per the in-file comments, `MulterError` is the only throw shape the handler still translates by hand.
