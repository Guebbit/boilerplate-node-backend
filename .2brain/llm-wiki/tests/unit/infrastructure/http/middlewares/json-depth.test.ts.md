---
source: tests/unit/infrastructure/http/middlewares/json-depth.test.ts
source_sha256: bb0c0e58b5d5951b22ea3fe6428bc919b52f6bcd79619bf35b42604fe5fdf580
context_sha256: 9a39067f4e21d8877164b97cd8c08d01e0a1f7e98298be731990b0b4096f230a
generated_at: 2026-12-14T13:47:42.328285+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/json-depth.test.ts

## Purpose
Unit tests for the JSON depth guard middleware. They cover three things: what counts as "too deep", that the depth check cannot overflow the stack on extremely nested input, and that only JSON bodies are judged.

## Key elements
- `nestedArrays(levels)`: helper that builds `levels` nested arrays around a leaf via `JSON.parse` (`[[[1]]]` has depth 3).
- `run(body, contentType)`: helper that invokes `limitJsonDepth` with stubbed `Request` and `Response` objects. The request stub carries `body` and an `is` mock that returns `contentType`. The response stub has mocked `status`, `json`, `setHeader`, `getHeader` and `removeHeader`. It returns the `status`, `json` and `next` mocks.
- `describe('exceedsDepth')` tests:
  - A body nested exactly to `MAX_JSON_DEPTH` is allowed. One level deeper is refused.
  - Objects and arrays count together toward depth.
  - Leaves don't add depth, and depth in a late sibling key is still found.
  - A body 50,000 levels deep is walked without a stack overflow. The comment says a recursive walk would throw `RangeError` here, which is why the implementation is iterative.
  - A bare scalar, `null` and an empty container are shallow.
- `describe('limitJsonDepth')` tests:
  - An over-deep JSON body gets status 400 with a `BAD_REQUEST` error. Its `details` are `{ reason: 'body-too-deep', maxDepth: MAX_JSON_DEPTH }`, and `next` is never called.
  - A body within the limit calls `next()` with no arguments and sends no status.
  - A body whose content type check returns `false` (not JSON) is passed through even if it is deeper than the limit.

## Relationships
- Tests `MAX_JSON_DEPTH`, `exceedsDepth` and `limitJsonDepth`, all imported from `src/infrastructure/http/middlewares/json-depth.ts`.
- Uses `asStub` from `tests/support/stub.ts`, imported through the `@tests/stub` alias, to cast partial mocks to `Request` and `Response`.

## Notes
- The stub `Response` includes `setHeader`, `getHeader` and `removeHeader` mocks besides `status` and `json`. The tests don't assert on them.
- The tests assert only that `errors[0]` contains `code` and `details`. They don't check the full error shape, since `expect.objectContaining` is used.
