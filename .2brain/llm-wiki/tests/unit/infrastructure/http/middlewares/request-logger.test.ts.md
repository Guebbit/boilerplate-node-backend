---
source: tests/unit/infrastructure/http/middlewares/request-logger.test.ts
source_sha256: 2f97d79718aadebe7305edf14cd71b3f5aa3287b50583bfce9c01272f549296f
context_sha256: adcf199843194f372efdb2ac1afaa282d2dcd28616ec65404e79ade65639f9dd
generated_at: 2026-12-24T04:36:25.332317+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/request-logger.test.ts

## Purpose
Unit tests for the `requestLogger` Express middleware. They check that it calls `next()` right away and logs one access line per request after the response finishes. They also check the log level, which is chosen from the status code, and the log metadata.

## Key elements
- **Module mocks**
  - `@infrastructure/adapters/logger` is mocked with `jest.fn()` for `log`, `info`, `warn` and `error`.
  - `@infrastructure/observability/metrics-http` is mocked so `getRouteLabel` always returns `'/products'`.
- **`mockLog`**: the mocked `logger.log`. Tests assert on its calls.
- **`buildRequest(overrides)`**: builds a stub `Request` with `method: 'GET'`, `path` and `originalUrl` set to `'/products'`, and `requestId: 'req-1'`. Tests can override any of these fields.
- **`buildResponse(statusCode)`**: builds a stub `Response` with a `statusCode`, plus a minimal `once` and `emit` pair backed by a listener map. `emit` runs the handlers for an event and then removes them, so a listener fires only once per event.
- **Test cases**
  - `next()` is called exactly once.
  - Nothing is logged before `finish`.
  - A parameterized case (`it.each`) maps status 200 to `info`, 404 to `warn` and 500 to `error`. It checks the first argument of `logger.log`.
  - The metadata passed as the third argument to `logger.log` equals exactly `{ requestId, method, route, statusCode, durationMs }`, where `durationMs` is any number. `headers`, `user_id`, `ip` and `userAgent` must be undefined.
  - Emitting `finish` twice logs only once.

## Relationships
- Tests `requestLogger` from `src/infrastructure/http/middlewares/request-logger.ts`.
- Replaces `src/infrastructure/adapters/logger.ts` with the mock above, so the real logger is never used.
- Uses `asStub` from `tests/support/stub.ts` (imported as `@tests/stub`) to build typed partial `Request` and `Response` objects.

## Notes
- The tests call `logger.log(level, ..., meta)` directly. They read the level from `callArgs[0]` and the metadata from `callArgs[2]`. The middle argument is not inspected.
- `jest.clearAllMocks()` runs in `beforeEach`.
- The `emit` and `once` helpers need `response` to exist before they run. They only run after `buildResponse` returns, so the closure is safe.
