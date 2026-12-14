---
source: tests/support/express.ts
source_sha256: 2b03456b4aa602eacaa829d65573de97673fd492e690d27326ef59f161e172b3
context_sha256: 7684eec1e005b62d52b8aae22dc6cf1bb2ccf2d8ecadcd58fb8f21931d31e8a6
generated_at: 2026-12-14T08:47:36.294895+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/express.ts

## Purpose
Provides a chainable, jest-mocked Express `Response` stub for unit tests where the code under test *writes* a response (middlewares, error responders, controller rejection paths) and the assertion is on what reached `status()`/`json()`. It answers "what did this function try to send", not "what does the API return". Whole-endpoint tests belong in `tests/support/http.ts`, which drives the real app over supertest.

## Key elements
- `ResponseStub` — type: Express `Response` intersected with `jest.Mock` members (`status`, `json`, `end`, `setHeader`, `hasHeader`, `getHeader`, `removeHeader`, `vary`). Keeping the mock type lets tests assert call order and count.
- `makeResponseStub()` — builds the stub via `asStub` from `./stub`:
  - `status`, `json` and `end` return the response itself, so `status(404).json(body)` works as in production code.
  - `setHeader`, `getHeader`, `hasHeader` and `removeHeader` are backed by an in-memory `Map` with lower-cased names, mirroring Express's case-insensitive header lookup.
  - `vary` is a plain `jest.fn()`.

## Relationships
- Imports `asStub` from `tests/support/stub.ts` to cast the partial object to `ResponseStub`.
- Consumed by the unit tests listed as neighbors: `error-handling`, HTTP `errors` and `response`, the `human-challenge`, `idempotency` and `upload` middlewares, `create-update-controller`, and the kernel `authorizations` and `step-up` tests.

## Notes
- A bare `jest.fn()` for `status`/`json` would return `undefined`, so `.json()` would throw and the failure would look like a bug in the code under test. This is why the chaining is wired in.
- The header methods are stateful because `rejectResponse` checks `hasHeader` before adding a default challenge and reads `x-request-id`.
- The stub skips routing, middleware chain, auth, serialization and the global error handler, so don't use it for endpoint-level assertions.
