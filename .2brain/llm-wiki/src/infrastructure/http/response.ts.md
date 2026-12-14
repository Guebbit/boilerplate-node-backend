---
source: src/infrastructure/http/response.ts
source_sha256: cc4af8fb6145fba3e08234f3104b0ee37c0f2d04f03f5b5d2f2469f35cd19ddb
context_sha256: f64aafdb3e5c5c0acc14722b3580abfddd1c1d245c5af3e637f8f8a3ffae1675
generated_at: 2026-12-14T07:54:13.847509+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/response.ts

## Purpose
Response serialisers for the HTTP layer. A success puts the resource itself on the wire (or a list object, or a bodiless 202/204). A failure is sent as RFC 9457 problem details (`application/problem+json`) whose `errors` extension carries machine codes. Internally both outcomes stay one `ServiceResult` union discriminated on `success`. Only the serialisers in this file write to the wire.

## Key elements
- **`ResponseNeutral` / `ResponseSuccess<T>` / `ResponseReject`**: the internal result shapes.
  - `success` is a literal `true`/`false`, so the union narrows on that field alone.
  - `ResponseReject` carries `message` (the problem title), `data: undefined` and a non-empty `errors` array.
  - `status` is mirrored in the body.
- **`ResponseErrorItem`**: `{ code, message, details? }`. `code` is typed against the generated `ErrorCode` catalogue from `@api/error-codes`. Clients should branch on `code`, never on `message`.
- **`generateSuccess(data, status = 200)`**: builds a success result without an Express `Response`, for tests and workers.
- **`generateReject(status = 400, errors = [])`**: builds a reject result. It sets `message` from `resolveErrorTitle` and normalises `errors`.
- **`successResponse(response, data, status = 200)`**: sends the payload itself as JSON.
- **`createdResponse(response, data, location)`**: sends a 201 with a `Location` header (RFC 9110).
- **`createdOrOk(response, data, status, location)`**: calls `createdResponse` when `status === 201`, otherwise `successResponse`.
- **`acceptedResponse(response)`**: sends a 202 with no body, via `.end()`.
- **`noContentResponse(response)`**: sends a 204 with no body, via `.end()`.
- **`resolveErrorTitle(status)`**: returns the English RFC 9110 status phrase.
  - It overrides Node's older names for 413 and 422 ("Content Too Large", "Unprocessable Content").
  - For a status Node has no phrase for, it falls back to `Server Error` (5xx) or `Client Error`.
- **Internal helpers** (not exported):
  - `resolveErrorCode` derives an UPPER_SNAKE code from the status title. A 5xx other than 503 becomes `INTERNAL_SERVER_ERROR`, and a name not in the catalogue becomes `CLIENT_ERROR`.
  - `resolveErrorText` looks up the translated `generic.error-<code>` string via `t()`.
  - `normalizeErrors` accepts strings and/or structured items and always returns at least one `{ code, message }` item. It fills gaps from the status and omits an empty `details`.
- The visible part of the file also documents a 429 helper (`rejectResponse` turns `details.retryAfter` into `Retry-After`), but the rest is not shown here.

## Relationships
- **Imports**:
  - `@api/error-codes` for `ERROR_CODES` and `ErrorCode`.
  - `@infrastructure/i18n` for `t`.
  - `@infrastructure/http/middlewares/locale` for `labelNeutralRefusal`.
  - `express` and `zod` types.
- **Idempotency middleware** (`src/infrastructure/http/middlewares/idempotency.ts`): the ledger wraps both `json` and `end`. That is why `acceptedResponse` and `noContentResponse` use `.end()`: keyed routes that answer through them are still recorded and replayed bodiless.
- **Other neighbours** (controller, error handling, route files, middlewares, `errors.ts`, `worker-process.ts`): they sit next to this file in the dependency graph. The visible content does not show how each one uses it.

## Notes
- Success bodies are the bare resource. There is no `{ success, data }` envelope on the wire.
- `generateReject` deliberately has no `message` parameter. The title is always derived from the status.
- The title stays English because it names the status class. The translated text lives in each error's `message`.
- 5xx codes (other than 503) are collapsed to `INTERNAL_SERVER_ERROR` so the type of server fault does not leak.
- Use `.end()` rather than `.json(undefined)` for bodiless responses. Express 5 answers the latter with a JSON content type and zero bytes.
