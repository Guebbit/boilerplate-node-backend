---
source: tests/unit/infrastructure/http/request.test.ts
source_sha256: 212a537a588c53e8d969964a1e2c30656582bf17ea4a5a7c3d9309bdd5b2de57
context_sha256: 0783572daf853aadfd99ef553ef47520ea9989a2cf7e957856537aae9513e6c8
generated_at: 2026-12-14T09:08:16.025363+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/request.test.ts

## Purpose
Unit tests for `readInput` and its sibling helpers in `@infrastructure/http/request`. Every controller calls `readInput`, but the integration and contract suites never test it directly. This file pins down each rule it encodes: source precedence, dropping of undefined keys, the multipart-only transport decoding, the no-defaulting rule, and the "no body at all" path. In Express 5, `request.body` is `undefined` when a request carries no body.

## Key elements
- `makeRequest(overrides)`: builds a minimal Express `Request` stub via `asStub<Request>`. It takes `params`, `body`, `query` and `contentType`. Its `is()` returns the matched type, `false` on a mismatch, or `null` when no `contentType` is given (meaning no body).
- `OBJECT_ID`, `JSON_TYPE`, `FORM_TYPE`: shared fixtures. They are a valid 24-hex ObjectId, `application/json` and `multipart/form-data`.
- `describe('readInput')` with these groups visible:
  - **precedence**: an `it.each` over the `search`, `write`, `delete` and `path` surfaces, each against a request carrying the same key in params, body and query.
    - Winners are `body` for `search` and `params` for the other three.
    - Further cases cover fallback to the lower-precedence source, keys carried by only one source, and sources the surface ignores (`path` reads params only).
    - Further cases cover dropping explicitly `undefined` keys, surviving a body-less request, and leaving absent `page`/`pageSize` as `undefined`.
  - **ids**: the `ids` option.
    - The first declared source with a value wins.
    - Falls back to the body, or to params when there is no body.
    - An empty string falls through to a better value, but is kept if nothing better exists.
    - A repeated key stays an array.
    - A missing key is absent from the result.
  - **transport decoding**: `booleans`, `stringArrays` and `numbers` options.
    - Applied for multipart bodies only.
    - Multipart numbers are decoded: `'101.5'` becomes `101.5` and `'0'` becomes `0`.
    - An unparseable value (`'abc'`) and a blank value (`''`) stay strings.
    - A JSON number string is left untouched, so the validator still sees the type violation.

## Relationships
- Under test: `src/infrastructure/http/request.ts`, which exports `readInput`, `callerContextOf`, `parseFormBoolean` and `parseFormCsvList`.
- `tests/support/stub.ts` (imported as `@tests/stub`) provides `asStub`, used to cast the fake request to Express `Request`.
- `tests/support/callers.ts` provides `asCustomer`.
- `src/kernel/permissions.ts` provides `callerInScope`.
- The visible part of the file does not show how `asCustomer` or `callerInScope` are used.

## Notes
- The tests assert absence as well as value. For example, they check `'id' in input` is `false`, and that a spread-in `undefined` key is dropped. A kept `undefined` key would be read by Mongoose as a `field: undefined` filter clause.
- Pagination defaults and bounds are deliberately not tested here. The comments place them in `normalizePagination` (`@infrastructure/persistence/search`).
- Multipart numbers that don't parse, or are blank, are deliberately left as strings rather than becoming `NaN` or `0`. Downstream validation then reports the caller's actual input, and a blank field is not read as a free product at price `0`.
- A repeated id stays an array so the id check answers 422 rather than silently picking an entry.
- Express 5 leaves `request.body` undefined for body-less requests, which would crash `readInput` if a body key were read before precedence is applied. A body-less `DELETE /cart/:productId` is the motivating case.
