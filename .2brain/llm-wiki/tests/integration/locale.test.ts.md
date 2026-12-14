---
source: tests/integration/locale.test.ts
source_sha256: d3738d34484fe89d9bd75c4e95ff58a5120c394aeda6bb074528237a423a73bf
context_sha256: efaf763f4f1c5da2b4b2a6b173b9fa87b0b48534cc551d853529bf11679e8429
generated_at: 2026-12-14T08:39:01.802575+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/locale.test.ts

## Purpose
Integration tests for per-request locale negotiation. They drive the real middleware stack (`attachLocale`, routes, Zod validation thunks, `rejectResponse` error shaping) without Redis or a queue. Most cases use `POST /notes`, whose validation rejects before any repository call. The file also guards against replacing the `@infrastructure/i18n` implementation with a global `i18next.changeLanguage()` call, which would let overlapping requests answer in each other's language.

## Key elements
- `bodyRefusal(locale)`: builds the expected "must be text" message for the `body` field with `translator(locale)`, so the tests compare against the same translation function the app uses.
- `INVALID_NOTE`: payload with a numeric `body`, which triggers a translated 422.
- `createNoteWith(acceptLanguage?)`: builds an authenticated (`ADMIN_KEY` bearer) `POST /notes` request, setting `Accept-Language` only when given.
- `messagesOf(body)`: extracts `errors[].message` from an error body.
- `describe('Accept-Language negotiation')`:
  - Italian when requested, and English by default.
  - Fallback to English for unsupported `de`.
  - `q`-weights are honoured over header order.
  - The region tag `it-CH` matches `it`.
  - `Vary` includes `accept-language`.
  - Multipart: `PUT /notes/{id}/cover` with no file, as an authenticated admin on a stored note, must still return the Italian `notes.cover-missing` message.
  - Concurrency: 20 simultaneous requests alternating `en`/`it` must each get their own language in both `Content-Language` and the message.
- `describe('a failure with no message of its own')` (all sent as Italian):
  - Unknown route → 404 with `generic.error-not-found`.
  - Malformed JSON → 400 with `generic.error-bad-request`.
  - Oversized body → 413 with `generic.error-content-too-large`.
  - The `title` stays English (`Not Found`) while `detail` and `errors[0].message` are translated.

## Relationships
- `@infrastructure/i18n` (`src/infrastructure/i18n/index.ts`): provides `translator`, used to compute expected strings. The `context.ts` neighbor is the async-context side, which these tests exercise indirectly through the real app.
- `@modules/notes/tests/factories`: `createNote` creates the stored note for the multipart case.
- `@tests/http`: supplies `api()`, `authenticateAs` and `ADMIN_KEY`.
- `@tests/setup-test-db`: `setupTestDb()` is called at module level, but only the multipart case needs a stored note.

## Notes
- The multipart test is a regression guard. `upload.image()` consumes the request stream, so the async-local-storage (ALS) store is lost and the Zod thunks fall back to the boot language, while `Content-Language` is still correct because the middleware sets it. The JSON cases cannot catch this because the JSON body has already been buffered before `attachLocale` runs. The fix lives in `src/infrastructure/http/middlewares/upload.ts`, which re-enters the store after multer.
- The 400 and 413 parser errors, and the global limiter's 429, are answered before the routes. They are translated only if `attachLocale` is mounted ahead of request parsing in `createApp`.
- The 429 is not tested here. A second app with a small budget would need a module reload, which leaves the i18n module unbooted.
