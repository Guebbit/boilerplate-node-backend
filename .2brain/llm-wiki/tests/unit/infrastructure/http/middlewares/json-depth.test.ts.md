---
source: tests/unit/infrastructure/http/middlewares/json-depth.test.ts
source_sha256: bb0c0e58b5d5951b22ea3fe6428bc919b52f6bcd79619bf35b42604fe5fdf580
context_sha256: 9a39067f4e21d8877164b97cd8c08d01e0a1f7e98298be731990b0b4096f230a
generated_at: 2026-12-14T09:05:08.479966+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/json-depth.test.ts

## Purpose
Unit tests for the JSON depth guard middleware. They verify what counts as "too deep", that the depth check cannot overflow the stack on pathological input, and that only JSON bodies are judged.

## Key elements
- `nestedArrays(levels)`: helper that builds `levels` nested arrays around a leaf via `JSON.parse` (`[[[1]]]` is depth 3).
- `run(body, contentType)`: helper that invokes `limitJsonDepth` with stubbed `Request` (`body`, `is` returning the given content type or `false`), a stubbed `Response` (`status`, `json`, header methods), and a mock `next`. It returns `{ status, json, next }` for assertions.
- `describe('exceedsDepth')`:
  - A body nested exactly to `MAX_JSON_DEPTH` is allowed, and one level deeper is refused.
  - Objects and arrays count together, including when they alternate.
  - Leaves are not counted, and depth in a late sibling is still found.
  - A body 50,000 levels deep returns `true` without a `RangeError`. This is the reason the implementation is iterative.
  - Scalars, `null` and empty containers are shallow.
- `describe('limitJsonDepth')`:
  - An over-deep JSON body gets status 400 and a JSON error with `code: 'BAD_REQUEST'` and `details: { reason: 'body-too-deep', maxDepth: MAX_JSON_DEPTH }`. `next` is never called.
  - A body within the limit calls `next()` with no arguments and sets no status.
  - A non-JSON request (`is` returns `false`) is not judged, even if the body is too deep, and `next()` is called.

## Relationships
- Imports `MAX_JSON_DEPTH`, `exceedsDepth` and `limitJsonDepth` from `src/infrastructure/http/middlewares/json-depth.ts`, the module under test.
- Uses `asStub` (imported via the `@tests/stub` alias, which corresponds to `tests/support/stub.ts`) to build partial Express `Request` and `Response` objects.

## Notes
- The 50,000-level test is a regression guard. A recursive implementation would throw `RangeError` there.
- The content-type check goes through `req.is(...)`, which the tests mock directly rather than setting headers.
