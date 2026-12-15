---
source: tests/support/express.ts
source_sha256: 2b03456b4aa602eacaa829d65573de97673fd492e690d27326ef59f161e172b3
context_sha256: 99785e3b7d5fe8df09ca8d16ed2099246fe6424d80c5d29b99bf09bd679d10ce
generated_at: 2026-12-14T13:26:29.655823+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/express.ts

## Purpose
Provides a chainable, jest-mocked Express `Response` stub for unit tests where the code under test *writes* a response (middlewares, error responders, a controller's rejection path) and the assertion is on what reached `status()`/`json()`. It is not for testing whole endpoints. The header comment points to `tests/support/http.ts`, which drives the real app over supertest, for that.

## Key elements
- `ResponseStub` (type): `Response` intersected with `jest.Mock` members `status`, `json`, `end`, `setHeader`, `hasHeader`, `getHeader`, `removeHeader` and `vary`. Keeping the mock type lets tests assert call order and count.
- `makeResponseStub()`: builds a fresh stub with `asStub<ResponseStub>(...)`.
  - `status`, `json` and `end` return the response itself, so `response.status(404).json(body)` works as in production code.
  - Headers are kept in an internal `Map` with lower-cased names. `setHeader`, `getHeader`, `hasHeader` and `removeHeader` read and write that map.
  - `vary` is a plain `jest.fn()`.

## Relationships
- Imports `asStub` from `tests/support/stub.ts` to cast the partial object to `ResponseStub`.
- Used by the unit tests listed as neighbors, which cover:
  - HTTP errors, response helpers and middlewares (human-challenge, idempotency, upload)
  - app error handling
  - the metrics scraper
  - the get-refresh-token flow
  - the create/update controller
  - kernel authorizations and step-up

## Notes
- A bare `jest.fn()` for `status`/`json` returns `undefined`. A chained `.json(...)` would then throw before recording, and the failure would look like a bug in the code under test. The stub avoids this by returning the response.
- Header methods behave truthfully because `rejectResponse` calls `hasHeader` before adding a default challenge and reads `x-request-id`.
- A stub only shows what a function *tried* to send. It skips routing, the middleware chain, auth, serialization and the global error handler.
