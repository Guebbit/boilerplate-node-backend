---
source: tests/integration/locale.test.ts
source_sha256: 7aedbce826c3ef6cd4cac4ce38fb7fa7ed37ef6642011e0dcc3a4622a511a303
context_sha256: 1612b99f593cff969428de6cf88dfdf053ab0180be115a389cf8eb3b454d4732
generated_at: 2026-12-14T13:12:22.585891+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/locale.test.ts

## Purpose
Integration tests for per-request locale negotiation. They send requests through the real middleware stack (`attachLocale`, the routes, the Zod validation thunks and the error shaping in `rejectResponse`) and check that each response uses the right language. `POST /account/signup` is the main subject. Its validation rejects before any repository call, so most cases need no Redis or queue. The concurrency case guards the AsyncLocalStorage-based design in `@infrastructure/i18n`. It stops that design being replaced with a global `i18next.changeLanguage()`, which would let overlapping requests answer each other's languages.

## Key elements
- `emailRefusal(locale)` builds the expected "not an email" message using `translator(locale)` from `@infrastructure/i18n`. It uses the same `t` that the app uses.
- `setupTestDb()` is called at module level. Only the multipart case needs it, to sign a user in.
- `INVALID_SIGNUP` is a signup body with every field invalid, so every message gets translated.
- `signupWith(acceptLanguage?)` builds a `POST /account/signup` request and sets `Accept-Language` only if one is given.
- `messagesOf(body)` extracts the `message` of each entry in `errors`.
- `describe('Accept-Language negotiation')` covers:
  - Italian when requested.
  - English when nothing is requested.
  - Fallback to English for an unsupported language (`de`).
  - q-weights taking priority over header order.
  - Region tags (`it-CH`) matching their base language.
  - `Vary` containing `accept-language`.
  - The multipart case, which signs in via `authenticateAs('user')` and sends `PATCH /account` with a disallowed `email` field. It expects a 422, `Content-Language: it` and a translated `validation.unrecognized-keys` message.
  - A concurrency case with 20 simultaneous requests alternating `en` and `it`. Each response must carry its own language in both the header and the messages.
- `describe('a failure with no message of its own')` sends requests in Italian and expects the status's own `generic.*` text and the header:
  - An unknown route returns 404 (`generic.error-not-found`).
  - Malformed JSON returns 400 (`generic.error-bad-request`).
  - An oversized body returns 413 (`generic.error-content-too-large`).
  - The title stays English (`Not Found`), while `detail` and `errors[0].message` are translated.

## Relationships
- `@infrastructure/i18n` (`src/infrastructure/i18n/index.ts`) provides `translator`, which builds the expected strings. The tests compare these against what the app returns. The tests exercise its AsyncLocalStorage-based locale handling, which `src/infrastructure/i18n/context.ts` presumably implements.
- `@tests/http` provides `api()` (the HTTP client) and `authenticateAs()` (sign-in with a bearer token). This is the `tests/support/http.ts` neighbor. `tests/support/api.ts` is a related support file that the test does not import directly.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`) provides `setupTestDb()`, which prepares the database for the multipart sign-in.

## Notes
- The multipart test exists because that path once lost the locale silently. A middleware that consumes the request stream (the file's comments name `upload.image()`) drops the async-local store, so validation messages fell back to the boot language. `Content-Language` still read `it`, because the middleware sets it. The JSON cases cannot detect this, because the JSON body parser has already buffered the body.
- The 400, 413 and 429 responses speak the caller's language only if `attachLocale` is mounted before request parsing in `createApp`. The file notes that the 429 limiter can't be tested here, because a second app with a small budget would require reloading the i18n module, and the reload leaves it unbooted.
- The tests drive the real app and use no mocks.
