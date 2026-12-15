---
source: tests/unit/infrastructure/http/middlewares/json-object.test.ts
generated_at: 2026-12-14T13:47:53.928665+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/json-object.test.ts

## Purpose
Unit tests for the `requireJsonObjectBody` Express middleware, the JSON shape guard. A parsed JSON body that is not an object is refused with a 422. Anything else is passed on to `next()`.

## Key elements
- `run(body, contentType)`: test helper. It builds a stub `Response` (`status` is a mock that returns the mock's own `this` via `mockReturnThis()`, plus `json` and header-method mocks) and a stub `Request` with the given `body` and an `is` mock returning `contentType`. It calls `requireJsonObjectBody` and returns the `status` and `next` mocks.
- `describe('requireJsonObjectBody')` cases:
  - Refuses `5`, `'x'`, `true`, `null`, `[]` and `[{ a: 1 }]` (with content type `application/json`). Each time, `status` is called with `422` and `next` is not called.
  - Lets `{}` and `{ a: [1] }` through, the second with `application/merge-patch+json`. `next` is called once in each case.
  - Lets a request through when there is no parsed body (`undefined`, `is` returns `false`).
  - Lets a non-JSON body through (`'plain text'`, `is` returns `false`), so only JSON bodies are judged.

## Relationships
- Tests `requireJsonObjectBody` from `src/infrastructure/http/middlewares/json-object.ts`, imported through the `@infrastructure` alias.
- Uses `asStub` from `tests/support/stub.ts` (imported as `@tests/stub`) to cast partial mocks to `Request` and `Response`.

## Notes
- The content type is simulated through `req.is(...)`. A truthy return, such as `application/merge-patch+json`, marks the body as JSON, and `false` marks it as non-JSON.
- Arrays, including arrays of objects, and `null` count as non-objects and are refused.
- The tests only check that `status` was called with 422. They don't assert the `json` payload.
