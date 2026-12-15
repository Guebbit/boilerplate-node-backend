---
source: tests/unit/infrastructure/surfaces/create-item-controller.test.ts
source_sha256: 044b55732f6c13dc0c934c623b63f51d3cf2cca619d7595e74f0edfcb8506adf
context_sha256: 8cd0e331e917cf91c5da426dada16bad7c77e8f5cf86c7c5ed034e3bb4390969
generated_at: 2026-12-14T13:59:01.084426+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/surfaces/create-item-controller.test.ts

## Purpose
Unit tests for `createItemController`, the read-one handler factory shared by `products` and `users`. They pin the generated operation name (`get<Entity>Item`), the found/not-found response behaviour, and the ETag header, so changes to naming or response handling can be checked against the existing behaviour.

## Key elements
- `OBJECT_ID`: a well-formed id (`65dc8a99604c307b702b5ccc`). The controller rejects any other id before it calls the database.
- `makeRequest(id)`: builds an Express `Request` stub with `params.id`, an empty `query`, an undefined `body` and an `is()` that returns `null`.
- `makeResponse()`: builds an Express `Response` stub. `status` and `json` are chainable mocks, and `setHeader`, `getHeader` and `removeHeader` are also mocked.
- **Operation naming**: with a rejecting `fetch` (`'db down'`) and `entity: 'widget'`, the logger's `error` method must be called with a message containing `getWidgetItem`. The name is observed through the log line written by `rejectDatabaseError`.
- **Found/not-found round trip**:
  - A hit returns status 200 and the fetched row as JSON.
  - A `fetch` that resolves to `undefined` returns 404 with a body matching `{ type: 'about:blank', status: <number> }`.
  - A malformed id (`'not-an-id'`) returns the same 404, and `fetch` is never called.
- **ETag**: for a row with `editRevision: 12`, `setHeader` is called with `'ETag'` and a value matching `/^"12\.[\w-]+"$/`. That is the edit counter followed by a digest of the body. The stated purpose is that an edit form can send the value back as `If-Match`.

## Relationships
- `src/infrastructure/surfaces/create-item-controller.ts` (imported as `@infrastructure/surfaces/create-item-controller`): the unit under test. Each case builds a handler with `{ entity, fetch, notFoundKey }`.
- `src/infrastructure/adapters/logger.ts` (imported as `@infrastructure/adapters/logger`): replaced with a mock whose `logger` exposes only an `error` mock. The naming test asserts on that mock.
- `tests/support/stub.ts` (imported as `@tests/stub`): supplies `asStub`, which casts the partial request and response objects to Express types.

## Notes
- Operation naming is tested through log output, not through a returned value.
- The ETag test builds its own response stub. It adds `req: { headers: {} }` and keeps a local `setHeader` mock, and it does not use `makeResponse()`.
- The ETag assertion checks only the shape (`"<editRevision>.<digest>"`), not the exact digest.
