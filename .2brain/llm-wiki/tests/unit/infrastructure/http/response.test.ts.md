---
source: tests/unit/infrastructure/http/response.test.ts
source_sha256: 3d0566cf64e40cc740d0f76b8614b6eafc71b3a451fe8d24cfa9329924010226
context_sha256: a5967e36cd8fb54d9df3050ff947efb292ae94e1e6e108d7bb1b4a365b3ead01
generated_at: 2026-12-14T09:08:26.080312+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/response.test.ts

## Purpose
Unit tests for the HTTP response envelope in `src/infrastructure/http/response.ts`. The file treats the envelope's rules as the API's public contract: `errors` is never empty on a failure, `code` is what clients branch on while `message` is what they display, and status is written both as the HTTP status and in the body so they cannot disagree.

## Key elements
- **`generateSuccess` tests**: plain objects and primitives pass through unchanged (no Mongo normalization). Status defaults to 200 and an explicit status is honoured. The result has exactly the keys `data`, `status` and `success`, with no `errors` key at runtime. An `undefined` `data` key is preserved.
- **`codeFor(status)` helper**: returns `generateReject(status, ['y']).errors[0].code`. The status-to-code tests are built on it.
- **`generateRateLimited` tests**: produces a 429 with code `RATE_LIMITED`, the translated `generic.error-rate-limited` text, and `details.retryAfter`. Caller-supplied code, message and details are kept, but the wait value wins a clash on `retryAfter`.
- **`generateReject` tests**:
  - String errors become structured items, and structured items are preserved.
  - The default status is 400 with "Bad Request".
  - An item is synthesised when no errors are supplied.
  - Mixed lists of strings and structured items are normalised.
  - The `data` key is always present but `undefined`.
- **Status → title table** (`it.each`): covers 400–599 statuses, including the catch-alls `499 → "Client Error"` and `599 → "Server Error"`. It is asserted through both `generateReject(...).message` and `resolveErrorTitle`.
- **Status → translated fallback message table**: each `generic.*` locale key is checked against `t(key)`. Top-level `message` stays English, and `errors[0].message` is translated.
- **Status → code table**: the code is UPPER_SNAKE of the RFC 9110 name, and each code must exist in `ERROR_CODES`. Every derived code must also have a matching `generic.error-<kebab>` locale key.
  - 5xx other than 503 collapse to `INTERNAL_SERVER_ERROR`.
  - 499 and uncatalogued 4xx statuses (418, 410) give `CLIENT_ERROR`.
- **Italian check**: `translator('it')` must give texts that differ from the English ones for some `generic.*` keys.
- Imports also cover `fieldError`, `createdOrOk`, `createdResponse`, `noContentResponse`, `acceptedResponse`, `rejectResponse` and `makeResponseStub`. They are likely exercised in the part of the file not shown here.

## Relationships
- **`src/infrastructure/http/response.ts`**: the module under test, providing `generateSuccess`, `generateReject`, `generateRateLimited`, `resolveErrorTitle`, `fieldError` and the Express-facing response helpers.
- **`src/infrastructure/i18n/index.ts`**: provides `t` and `translator`. The tests use them to compute the expected localized fallback text and to check Italian translations.
- **`src/infrastructure/i18n/context.ts`**: a graph neighbor. The tests refer to "the active language" and to an "Italian request", which points to this context mechanism. Its direct use is not visible in the shown portion.
- **`tests/support/express.ts`**: supplies `makeResponseStub` (imported via the `@tests/express` alias), an Express response stub with a chainable `status().json()`.
- **`@api/error-codes`**: supplies `ERROR_CODES` and the `ErrorCode` type, used to check that derived codes exist in the catalogue.

## Notes
- The test comments say each pinned mapping is deliberate. A partial table is considered worse than none, because an unasserted wording reaches clients on every failure.
- The `>= 500` boundary is checked from below with 499, so a change to `> 500` would be caught.
- Callers cannot pass a custom top-level `message`, so a given status always reads the same.
- The `TOO_SHORT as ErrorCode` cast is intentional. It only demonstrates that caller-supplied codes pass through untouched.
