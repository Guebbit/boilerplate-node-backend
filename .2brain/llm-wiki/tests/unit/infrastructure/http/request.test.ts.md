---
source: tests/unit/infrastructure/http/request.test.ts
source_sha256: 89ef5149095407bf7793cd3d9ed0846493bdf6df346923858752eb6b9291e273
context_sha256: 0783572daf853aadfd99ef553ef47520ea9989a2cf7e957856537aae9513e6c8
generated_at: 2026-12-24T04:36:34.520953+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/request.test.ts

## Purpose
Unit tests for `readInput` and its sibling helpers in `@infrastructure/http/request`. `readInput` is reached by every controller, but the integration and contract suites never test it directly. This file pins down each rule it encodes: source precedence, dropping of undefined keys, multipart-only decoding, the "no defaulting" rule, and requests with no body. Express 5 leaves `request.body` as `undefined` when a request carries none, where Express 4 defaulted it to `{}`.

## Key elements
- **`makeRequest(overrides)`**: builds a minimal Express `Request` stub with `params`, `body`, `query` and `is()`. `is()` returns the matched type, `false` on a mismatch, or `null` when `contentType` is omitted (no body at all).
- **`OBJECT_ID`, `JSON_TYPE`, `FORM_TYPE`**: shared constants: a valid 24-hex ObjectId, `application/json` and `multipart/form-data`.
- **`describe('readInput')` groups**:
  - **precedence**:
    - `it.each` over surfaces, with the same key in params, body and query. `search` resolves to body. `write`, `delete` and `path` resolve to params.
    - Fallback to a lower-precedence source when the higher one is absent.
    - Keys carried by only one source are kept.
    - `path` reads params only, so the query and body are invisible to it.
    - Keys whose value is explicitly `undefined` are dropped.
    - A request with no body still works.
    - Absent `page` and `pageSize` stay `undefined` and are not defaulted.
  - **ids** (the `ids` option):
    - The first declared source with a value wins.
    - The body is the fallback when the param is absent.
    - A body-less request reads the route param.
    - An empty value falls through to a source that has a real one, but is kept if nothing better exists.
    - A repeated key stays an array, so id validation can answer 422.
    - An absent key is left out of the result entirely.
  - **transport decoding**:
    - Multipart `booleans`, `stringArrays` and `numbers` are decoded.
    - An unparseable number such as `'abc'` stays a string, not `NaN`.
    - A blank number stays `''` and is not read as `0`.
    - `'0'` decodes to `0`, a legal price.
    - JSON number strings are left untouched, so the validator still sees the type violation.
- The file also imports `callerContextOf`, `parseFormBoolean` and `parseFormCsvList`. Their tests are not in the visible portion.

## Relationships
- **`src/infrastructure/http/request.ts`**: the module under test. It supplies `readInput`, `callerContextOf`, `parseFormBoolean` and `parseFormCsvList`.
- **`tests/support/stub.ts`**: `asStub<Request>` casts the partial request object to an Express `Request`. It is imported through the `@tests/stub` alias.
- **`tests/support/callers.ts`**: supplies `asCustomer`, imported by a relative path.
- **`src/kernel/permissions.ts`**: supplies `callerInScope`. The visible portion does not show how either import is used, so they are likely for the `callerContextOf` tests.

## Notes
- Pagination defaults, the 1-100 bounds and the `NODE_SETTINGS_PAGINATION_PAGE_SIZE` fallback are deliberately not tested here. The comments place them in `normalizePagination` (`@infrastructure/persistence/search`), covered by `tests/cross-cutting/search-pagination.test.ts`.
- Number decoding is conditional on transport. The comments say a JSON body already carries its types, so decoding it would hide the type error the validator needs to see. The only multipart numeric field in the API is `price`, on the image-carrying product routes.
