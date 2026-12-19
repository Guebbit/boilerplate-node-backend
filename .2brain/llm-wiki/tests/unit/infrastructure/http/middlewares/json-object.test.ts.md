---
source: tests/unit/infrastructure/http/middlewares/json-object.test.ts
source_sha256: f56d122dfe7fb054d968b4ad17f08c71e47c0559f4477cc8649972b5d20c5b85
context_sha256: 9e50b659f764e4c62a5226d5095c0e1f0059b426f17ae474a2df68026cad07b3
generated_at: 2026-12-19T06:35:44.468374+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/json-object.test.ts

## Purpose
Unit tests for `requireJsonObjectBody`, the JSON shape guard middleware. The tests pin down its contract: a parsed JSON body that is not an object is refused with a 422, and every other request passes through to `next`.

## Key elements
- `run(body, contentType)`: local helper. It builds a stub `Response` (with `status`, `json` and the header methods as `jest.fn()`) and a stub `Request` with the given `body` and an `is` mock that returns `contentType`. It calls `requireJsonObjectBody` and returns the `status` and `next` mocks.
- `requireJsonObjectBody` test suite, with these cases:
  - Table test (`it.each`): `5`, `'x'`, `true`, `null`, `[]` and `[{ a: 1 }]` under `application/json` are refused. `status` is called with `422` and `next` is not called.
  - Objects pass through, including `{}` and `{ a: [1] }` sent as `application/merge-patch+json`. `next` is called once.
  - A request with no parsed body (`undefined`, content type `false`) passes through.
  - A non-JSON request (`'plain text'` body, content type `false`) passes through. This case is named "judges only a JSON body".

## Relationships
- Tests `requireJsonObjectBody` from `src/infrastructure/http/middlewares/json-object.ts` (imported through the `@infrastructure` alias).
- Uses `asStub` from `tests/support/stub.ts` (imported as `@tests/stub`) to cast partial objects to Express `Request` and `Response` types.

## Notes
- The request's `is()` mock stands in for content-type detection. Returning `false` models a request that is not JSON, and a string models a matching JSON type.
- Arrays count as non-objects. This holds even for an array that contains objects.
- `null` is refused, but `undefined` is not. This applies when the content type is not JSON.
- The tests only assert on `status(422)` and `next`. They never check the JSON payload sent through `json`.
