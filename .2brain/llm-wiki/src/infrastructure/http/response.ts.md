---
source: src/infrastructure/http/response.ts
source_sha256: ce82505cd1e0b15859f1669dd2e37a486d4518077ec95dedd825a16baa8d3ed6
context_sha256: 603d9320d0c985ee879204c70dedca4c01fcdb7d82e270e5b8fe343892df213f
generated_at: 2026-12-29T06:07:39.631715+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/response.ts

## Purpose
Response serialisers for the HTTP layer. A success goes on the wire as the resource itself, a list as an object, or a 204 with no body. A failure goes out as RFC 9457 problem details (`application/problem+json`) whose `errors` extension carries machine codes. Internally both outcomes share one `ServiceResult` union discriminated on `success`. Only the serialisers in this file write to the wire.

## Key elements
- **`ResponseNeutral`, `ResponseSuccess<T>`, `ResponseReject`, `ResponseErrorItem`**: the internal result types.
  - `success` is the discriminant, and `status` mirrors the HTTP status.
  - `ResponseSuccess` carries `data` and forbids `errors`.
  - `ResponseReject` has `data: undefined`, a `message` that is the problem title, and a non-empty `errors` array.
  - `ResponseErrorItem` is `{ code: ErrorCode, message, details? }`. `code` is typed against the generated catalogue in `@api/error-codes`.
- **`generateSuccess(data, status = 200)`**: builds a success result without needing an Express `Response`, which suits unit tests and workers.
- **`successResponse(response, data, status = 200)`**: sends the payload itself as the JSON body.
- **`createdResponse(response, data, location)`**: sends 201 with the resource and a `Location` header, as RFC 9110 §9.3.3 recommends.
- **`createdOrOk(response, data, status, location)`**: calls `createdResponse` when `status === 201`. Otherwise it calls `successResponse` with that status.
- **`acceptedResponse(response)`**: sends 202 with no body via `.end()`.
- **`noContentResponse(response)`**: sends 204 with no body via `.end()`.
- **`resolveErrorTitle(status)`**: returns the English RFC 9110 status phrase.
  - It overrides Node's older names for 413 ("Content Too Large") and 422 ("Unprocessable Content").
  - For a status Node has no phrase for, it returns `Server Error` (500 and up) or `Client Error`.
- **`generateReject(status = 400, errors = [])`**: builds the reject result. The title comes from `resolveErrorTitle`, and `errors` is normalised. It takes no `message` parameter on purpose.
- **Internal helpers**:
  - `resolveErrorCode` derives an UPPER_SNAKE code from the status title. It falls back to `CLIENT_ERROR` when the catalogue doesn't list the name. It returns `INTERNAL_SERVER_ERROR` for any 5xx except 503.
  - `resolveErrorText` returns the translated `generic.error-<code>` text via `t`.
  - `normalizeErrors` accepts strings or structured items. It guarantees at least one item and fills in a missing code or message. It omits `details` unless the item sets it.
  - `isErrorCode` checks a name against `ERROR_CODES`.
- There is also a 429 helper. It is described as the only door to a 429, and `rejectResponse` turns `details.retryAfter` into `Retry-After`. The excerpt ends there, so its name and the rest of the file are not covered.

## Relationships
- Imports `ERROR_CODES` and `ErrorCode` from `@api/error-codes`.
- Imports `t` from `@infrastructure/i18n` for translated fallback text.
- Imports `labelNeutralRefusal` from `middlewares/locale`.
- The idempotency middleware (`middlewares/idempotency.ts`) is referenced in the doc comments. It wraps both `json` and `end`, so keyed routes that answer through `acceptedResponse` or `noContentResponse` are still recorded and replayed.
- The other neighbors (`controller.ts`, the `app/*` route and error-handling files, `errors.ts`, the other middlewares) are likely consumers of these serialisers. The visible excerpt does not show the specifics.

## Notes
- Clients must branch on `errors[].code`, never on `message`.
- `title` is always English because it names the status class. The translated text is carried in `detail` and the error messages.
- Use `.end()` rather than `.json(undefined)` for bodiless answers. Express 5 would otherwise send a JSON content type with zero bytes.
- `generateReject` defaults to 400, chosen as a safer accidental default than 500.
