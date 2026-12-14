---
source: tests/unit/infrastructure/surfaces/create-item-controller.test.ts
source_sha256: 044b55732f6c13dc0c934c623b63f51d3cf2cca619d7595e74f0edfcb8506adf
context_sha256: 8cd0e331e917cf91c5da426dada16bad7c77e8f5cf86c7c5ed034e3bb4390969
generated_at: 2026-12-14T09:14:56.970773+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/surfaces/create-item-controller.test.ts

## Purpose
Unit tests for `createItemController`, the read-one handler factory shared by `products` and `users`. They pin the generated operation name (`get<Entity>Item`), which callers rely on, and the found/not-found response behaviour that a rename must not disturb. They also check the ETag header set on a hit.

## Key elements
- `OBJECT_ID`: a well-formed id (`65dc8a99604c307b702b5ccc`). The controller rejects other ids before it calls the database.
- `makeRequest(id)`: builds an Express `Request` stub with `params.id`, empty `query`, undefined `body` and an `is()` that returns `null`.
- `makeResponse()`: builds an Express `Response` stub. `status` and `json` are chainable mocks, and `setHeader`, `getHeader` and `removeHeader` are mocks.
- Operation naming test: `fetch` rejects with `db down`. The test expects the mocked logger's `error` to be called with a message containing `getWidgetItem` and a second argument. The name is read from the log line `rejectDatabaseError` writes.
- Found/not-found tests:
  - A hit returns 200 with the fetched row as JSON.
  - A `fetch` that resolves to `undefined` returns 404 with a body matching `{ type: 'about:blank', status: <number> }`.
  - A malformed id (`'not-an-id'`) also returns 404, and `fetch` is never called.
- ETag test: a row with `editRevision: 12` produces an `ETag` header matching `/^"12\.[\w-]+"$/`. It has two parts: the edit counter, then a digest of the body. The test says this lets an edit form send the value back as `If-Match`.

## Relationships
- `src/infrastructure/surfaces/create-item-controller.ts`: the code under test. Each test builds a handler from it with an options object containing `entity`, `fetch` and `notFoundKey`.
- `src/infrastructure/adapters/logger.ts`: replaced with a mock whose `error` method is a Jest mock function. The naming test asserts on it.
- `tests/support/stub.ts`: supplies `asStub`, used to cast the partial request and response objects to `Request` and `Response`.

## Notes
- The ETag test builds its own response stub. It adds `req: { headers: {} }` and omits `getHeader` and `removeHeader`, so the controller presumably reads `response.req.headers`. The file does not show this.
- Tests use a fake `widget` entity rather than the real `products` or `users`, so the factory is tested in isolation.
