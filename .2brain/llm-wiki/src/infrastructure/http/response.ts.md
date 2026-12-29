---
source: src/infrastructure/http/response.ts
source_sha256: ce82505cd1e0b15859f1669dd2e37a486d4518077ec95dedd825a16baa8d3ed6
context_sha256: 603d9320d0c985ee879204c70dedca4c01fcdb7d82e270e5b8fe343892df213f
generated_at: 2026-12-29T05:19:13.797622+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/response.ts

## Purpose
Response serialisers for the HTTP layer. A success goes on the wire as the resource itself, a list as an object, or 204 with no body. A failure goes out as RFC 9457 problem details (`application/problem+json`), with an `errors` extension carrying machine codes. Internally, both outcomes are one `ServiceResult` union discriminated on `success`. Only the serialisers in this file write anything to the wire.

## Key elements
- **`ResponseNeutral`, `ResponseSuccess<T>`, `ResponseReject`, `ResponseErrorItem`**: the internal result types.
  - `success` is a literal `true` or `false`, so TypeScript can narrow on it alone.
  - `status` mirrors the HTTP status in the body.
  - `ResponseReject` carries `message` (the problem title), `data: undefined` and `errors: ResponseErrorItem[]`.
  - `ResponseErrorItem` is `{ code, message, details? }`. `code` is typed as `ErrorCode` from `@api/error-codes`.
- **`generateSuccess(data, status = 200)`**: builds a `ResponseSuccess` without needing an Express `Response`. This suits unit tests and workers.
- **`successResponse(response, data, status = 200)`**: sends the payload itself with `.json()`.
- **`createdResponse(response, data, location)`**: sets `Location` and sends 201.
- **`createdOrOk(response, data, status, location)`**: sends `createdResponse` when `status === 201`, otherwise `successResponse`.
- **`acceptedResponse(response)`**: sends 202 with no body, ending with `.end()`.
- **`noContentResponse(response)`**: sends 204 with no body, ending with `.end()`.
- **`resolveErrorTitle(status)`**: returns the English RFC 9110 status phrase.
  - It overrides Node's older names for 413 ("Content Too Large") and 422 ("Unprocessable Content").
  - For a status Node doesn't name, it falls back to "Server Error" (5xx) or "Client Error".
- **`generateReject(status = 400, errors = [])`**: builds a `ResponseReject`. The title comes from `resolveErrorTitle`, and `errors` is normalised.
- Internal helpers:
  - `resolveErrorCode` derives an UPPER_SNAKE code from the status title.
  - `resolveErrorText` fetches the translated `generic.error-<code>` text with `t()`.
  - `normalizeErrors` accepts strings and/or structured items and always returns at least one `{ code, message }` item.
- A further 429-related builder (documented as the "only door to a 429") and `rejectResponse`, which turns `details.retryAfter` into `Retry-After`, appear later in the file. The rest of the file is not shown, so they are not described here.

## Relationships
- Imports `ERROR_CODES` and `ErrorCode` from `@api/error-codes`, the generated catalogue.
- Imports `t` from `@infrastructure/i18n` for the translated fallback text.
- Imports `labelNeutralRefusal` from `middlewares/locale`.
- `acceptedResponse` and `noContentResponse` end with `.end()` because the idempotency ledger (`middlewares/idempotency.ts`) wraps both `json` and `end`. That way a keyed route answering through them is still recorded and replayed bodiless.
- The other listed neighbours (routes, controller, error handling, middlewares) are likely consumers of these serialisers. The visible portion doesn't show those interactions.

## Notes
- Clients must branch on `errors[].code`, never on `message`.
- The problem `title` is deliberately always English. The translated text is the `detail`/`message`.
- Codes derived from a status are `CLIENT_ERROR` when the catalogue doesn't list the derived name. A 5xx other than 503 is always `INTERNAL_SERVER_ERROR`, so server-fault detail isn't leaked.
- `generateReject` defaults to 400, deliberately safer than a 500.
- `successResponse` returns `Response<T>` via a cast, so controllers can `return` it.
- `.json(undefined)` is avoided for bodiless answers. Express 5 would send a JSON content type with zero bytes.
- Per RFC 9110, `createdResponse` sets `Location`, which Express URL-encodes and never follows.
