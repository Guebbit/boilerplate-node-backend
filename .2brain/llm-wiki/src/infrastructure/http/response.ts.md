---
source: src/infrastructure/http/response.ts
source_sha256: cc4af8fb6145fba3e08234f3104b0ee37c0f2d04f03f5b5d2f2469f35cd19ddb
context_sha256: f64aafdb3e5c5c0acc14722b3580abfddd1c1d245c5af3e637f8f8a3ffae1675
generated_at: 2026-12-14T10:45:15.752952+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/response.ts

## Purpose
Response serialisers for the HTTP layer. Successes go out as the resource itself (or a list object, or an empty 202/204). Failures go out as RFC 9457 problem details (`application/problem+json`), with an `errors` extension carrying machine codes. Internally, both outcomes are one `ServiceResult` union discriminated on `success`. Only the serialisers in this file put anything on the wire.

## Key elements
- **`ResponseNeutral`, `ResponseSuccess<T>`, `ResponseReject`, `ResponseErrorItem`**: the internal result types.
  - `success` is a literal `true` or `false`, so TypeScript can narrow on it alone.
  - `ResponseReject.data` is an explicit `undefined`, so `result.data` type-checks on both branches.
  - `ResponseErrorItem` is `{ code: ErrorCode; message; details? }`. `code` is typed against the generated `@api/error-codes` catalogue.
- **`generateSuccess(data, status = 200)`**: builds a success result without an Express `Response`, for tests and workers.
- **`generateReject(status = 400, errors = [])`**: builds a reject result.
  - `message` is the status title.
  - `errors` are normalised.
- **`successResponse(response, data, status = 200)`**: sends `data` as the JSON body.
- **`createdResponse(response, data, location)`**: sends 201 with the resource and a `Location` header (RFC 9110 §9.3.3).
- **`createdOrOk(response, data, status, location)`**: calls `createdResponse` when `status === 201`, otherwise `successResponse`.
- **`acceptedResponse(response)`**: sends 202 with no body, using `.end()`.
- **`noContentResponse(response)`**: sends 204 with no body and no `Content-Type`, using `.end()`.
- **`resolveErrorTitle(status)`**: returns the English RFC 9110 status phrase.
  - It overrides Node's `STATUS_CODES` for 413 ("Content Too Large") and 422 ("Unprocessable Content").
  - It falls back to "Server Error" or "Client Error".
- **Internal helpers** (not exported):
  - `resolveErrorCode(status)` derives an UPPER_SNAKE code from the title. A 5xx other than 503 maps to `INTERNAL_SERVER_ERROR`. A name missing from the catalogue maps to `CLIENT_ERROR`.
  - `resolveErrorText(status)` looks up the translated `generic.error-<code>` text via `t()`.
  - `normalizeErrors` accepts strings or structured items. It guarantees at least one item, fills in a missing code or message, and omits `details` when absent.
- A 429 helper follows `normalizeErrors`, with `rejectResponse` handling `details.retryAfter` and `details.policy`. The visible part of the file ends there, so this page does not describe it further.

## Relationships
- **Imports:**
  - `@api/error-codes` for `ERROR_CODES` and `ErrorCode`.
  - `@infrastructure/i18n` for `t`.
  - `@infrastructure/http/middlewares/locale` for `labelNeutralRefusal`.
  - Express `Response` and zod `ZodError` as types.
- **Idempotency middleware** (`src/infrastructure/http/middlewares/idempotency.ts`): the doc comments say the idempotency ledger wraps both `json` and `end`. A keyed route that answers through `acceptedResponse` or `noContentResponse` is therefore still recorded and replayed bodiless.
- **Other neighbors:** the other graph neighbors (controllers, routes, error handling, the other middlewares, `worker-process.ts`) are listed as related in the dependency graph. The visible part of this file does not show how they use it.

## Notes
- `title` stays English on purpose, since it names the status class. The translated sentence goes in the `message` of each error item.
- Clients should branch on `errors[].code`, never on `message`.
- `.end()` is used instead of `.json(undefined)` for 202 and 204. In Express 5, `.json(undefined)` would send a JSON content type with zero bytes.
- `generateReject` has no `message` parameter on purpose. The title is always derived from the status.
- A failure never has an empty `errors` array. When none is supplied, a translated fallback item is inserted.
