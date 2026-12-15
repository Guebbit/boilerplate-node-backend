---
source: tests/unit/infrastructure/http/request.test.ts
source_sha256: 212a537a588c53e8d969964a1e2c30656582bf17ea4a5a7c3d9309bdd5b2de57
context_sha256: 0783572daf853aadfd99ef553ef47520ea9989a2cf7e957856537aae9513e6c8
generated_at: 2026-12-14T13:51:26.269762+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/request.test.ts

## Purpose
Unit tests for `readInput` and the related form-parsing helpers in `@infrastructure/http/request`. `readInput` is reached by every controller, but the integration and contract suites never test it directly. This file pins its rules one by one: source precedence, dropping undefined keys, multipart-only transport decoding, no defaulting, and requests with no body at all. Express 5 leaves `request.body` undefined when a request has none, where Express 4 defaulted it to `{}`.

## Key elements
- `makeRequest(overrides)`: builds an Express `Request` stub (via `asStub`) with `params`, `body`, `query` and `contentType`. Its `is()` returns the type on a match, `false` on a mismatch, and `null` when no `contentType` was given, which stands for "no body".
- `OBJECT_ID`, `JSON_TYPE`, `FORM_TYPE`: shared constants for a valid 24-hex id and the two content types.
- `describe('readInput')` has three groups:
  - **precedence**:
    - A table test sends the same key in params, body and query. It expects `search` to resolve to body, and `write`, `delete` and `path` to resolve to params.
    - Other cases cover fallback to a lower-precedence source and keys that only one source carries.
    - `path` ignores query and body entirely.
    - Keys whose value is explicitly `undefined` are dropped.
    - A request with no body doesn't crash.
    - Absent `page` and `pageSize` stay `undefined`, with no default applied.
  - **ids** (the `ids` option):
    - The first declared source with a value wins.
    - The body is the fallback when the param is absent.
    - A route param is still read when the request has no body.
    - An empty value falls through to a better one. It is kept only if nothing better exists.
    - A repeated key stays an array, so id validation can reject it with a 422.
    - A missing key is not present on the result at all.
  - **transport decoding**:
    - Multipart bodies get decoded for the `booleans`, `stringArrays` and `numbers` options.
    - An unparseable number stays the original string, not `NaN`.
    - A blank number stays `''`, not `0`.
    - `'0'` decodes to `0`.
    - The visible part of the file ends partway through a case about JSON number strings staying untouched.

## Relationships
- Tests `readInput` from `src/infrastructure/http/request.ts`. That module also exports `callerContextOf`, `parseFormBoolean` and `parseFormCsvList`, which this file imports. The visible portion only exercises `readInput`.
- Imports `callerInScope` from `src/kernel/permissions.ts`, and `asCustomer` from `tests/support/callers.ts`. Neither is used in the visible cases, so they probably serve later tests in the file.
- Uses `asStub` from `tests/support/stub.ts` to type the fake `Request`.

## Notes
- Number decoding applies only to multipart bodies. A JSON body keeps its types so the validator still sees type errors. In this API, `price` on the image-carrying product routes is the only numeric multipart field.
- Failed or blank number decoding is left alone on purpose. Downstream validation should reject the caller's real input, and `Number('')` being `0` would turn a missing value into a valid free price.
- The precedence table asserts the winner per surface rather than per ad-hoc `sources` array, so precedence is a property of the surface.
- Pagination defaults, the 1-100 bounds and the page-size fallback are deliberately not applied by `readInput`. A comment says they live in `normalizePagination` in `@infrastructure/persistence/search`.
