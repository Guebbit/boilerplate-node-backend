---
source: tests/unit/infrastructure/http/response.test.ts
source_sha256: 3d0566cf64e40cc740d0f76b8614b6eafc71b3a451fe8d24cfa9329924010226
context_sha256: a5967e36cd8fb54d9df3050ff947efb292ae94e1e6e108d7bb1b4a365b3ead01
generated_at: 2026-12-14T13:51:37.318587+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/response.test.ts

## Purpose
Unit tests for the API response envelope in `src/infrastructure/http/response.ts`. The file's header comment treats the envelope rules as the API's public dialect, not an implementation detail. Those rules are: `errors` is never empty on a failure, `code` is what clients branch on and `message` is what they display, and status is written to both the HTTP status and the body.

## Key elements
- **`generateSuccess` tests**
  - Plain objects and primitives pass through unchanged, with no Mongo normalization.
  - Status defaults to 200, and an explicit status is honoured.
  - The runtime keys are exactly `data`, `status` and `success`, with no `errors` key.
  - `data: undefined` keeps the `data` key.
- **`generateRateLimited` tests**
  - Produces a 429 with code `RATE_LIMITED`, the translated `generic.error-rate-limited` text, and `details.retryAfter`.
  - A caller-supplied code, message and details are kept, but the `retryAfter` argument wins a clash.
- **`generateReject` tests**
  - Plain strings become structured error items.
  - Structured items are preserved.
  - Mixed lists of strings and items are normalised, and a custom code passes through untouched.
  - The default status is 400, with a synthesised fallback item when no errors are given.
  - `data` is always a present-but-undefined key.
- **Status tables (`it.each`)**
  - Status to English top-level title, checked through both `generateReject(...).message` and `resolveErrorTitle`. This covers 17 statuses, including the 418, 499 and 599 catch-alls.
  - Status to `generic.*` translation key for the fallback `errors[0].message`.
  - Status to UPPER_SNAKE code. Each code must also exist in `ERROR_CODES`.
- **`codeFor(status)`** is a local helper that returns `generateReject(status, ['y']).errors[0].code`.
- **Code-mapping rules asserted**
  - Every 5xx except 503 collapses to `INTERNAL_SERVER_ERROR`.
  - 499 maps to `CLIENT_ERROR`, which pins the `>= 500` boundary.
  - Uncatalogued 4xx statuses such as 418 and 410 map to `CLIENT_ERROR`.
  - Every derived code has a same-named `generic.error-*` locale key.
- **i18n checks**
  - Fallback messages come from `t(key)`.
  - A `translator('it')` check confirms that selected keys have Italian text different from the English.
- The file also imports `fieldError`, `createdOrOk`, `createdResponse`, `noContentResponse`, `acceptedResponse`, `rejectResponse` and `makeResponseStub`. The visible portion does not show how they are tested.

## Relationships
- **`src/infrastructure/http/response.ts`** is the module under test. It supplies `generateSuccess`, `generateReject`, `generateRateLimited`, `resolveErrorTitle` and the other builders.
- **`src/infrastructure/i18n/index.ts`** supplies `t` and `translator`. The tests use them to compute expected fallback messages and to check Italian text.
- **`src/infrastructure/i18n/context.ts`** is a graph neighbor. The visible portion does not use it directly.
- **`tests/support/express.ts`** supplies `makeResponseStub`, imported as `@tests/express`. It is an Express response stub with a chainable `status().json()`.
- **`@api/error-codes`** supplies `ERROR_CODES` and `ErrorCode`, used to validate the status-to-code mapping.

## Notes
- The top-level `message` stays English, per the AIP-193 comment. Only `errors[0].message` is translated.
- Callers cannot pass a message, so a given status always reads the same way. The tests assert every mapped status plus the catch-alls, because partial coverage would leave unread wording.
- Expected translations are computed with `t(key)` rather than hard-coded strings, so the tests depend on the active locale (English by default).
- Several tests carry comments explaining which regression they guard against, such as `> 500` versus `>= 500` and the 400 default.
