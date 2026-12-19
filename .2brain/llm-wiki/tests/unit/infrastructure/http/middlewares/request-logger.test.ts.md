---
source: tests/unit/infrastructure/http/middlewares/request-logger.test.ts
generated_at: 2026-12-19T04:47:13.486395+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/request-logger.test.ts

## Purpose
Jest unit tests for the `requestLogger` Express middleware. They check that the middleware calls `next()` right away, logs a single access line when the response finishes, picks the log level from the status code, and logs only a small set of metadata fields.

## Key elements
- **`jest.mock('@infrastructure/adapters/logger')`**: replaces `logger` with `log`, `info`, `warn` and `error` as `jest.fn()`.
- **`jest.mock('@infrastructure/observability/metrics-http')`**: stubs `getRouteLabel` so it always returns `'/products'`.
- **`mockLog`**: the mocked `logger.log`, used for assertions.
- **`buildRequest(overrides)`**: returns a stubbed `Request` with `method: 'GET'`, `path` and `originalUrl` of `/products`, and `requestId: 'req-1'`. Tests can override any of these fields.
- **`buildResponse(statusCode)`**: returns a stubbed `Response` with a minimal event emitter. It implements `once` and `emit`, and `emit` removes the listeners for that event after calling them. Tests call `res.emit('finish')` to simulate the response finishing.
- **Test cases** (`describe('requestLogger')`, with `jest.clearAllMocks()` before each):
  - `next` is called exactly once.
  - Nothing is logged before `finish`.
  - A table test (`it.each`) expects status 200 to log at `info`, 404 at `warn` and 500 at `error`. It checks the first argument of the mocked log call.
  - The metadata (third argument) equals `{ requestId, method, route, statusCode, durationMs: any Number }`. `headers`, `user_id`, `ip` and `userAgent` are all undefined.
  - Emitting `finish` twice produces only one log call.

## Relationships
- **`src/infrastructure/http/middlewares/request-logger.ts`**: the code under test, which provides `requestLogger`.
- **`src/infrastructure/adapters/logger.ts`**: mocked entirely with `jest.mock`. The tests assert on calls to the mocked `logger` and never run the real logger.
- **`tests/support/stub.ts`**: provides `asStub`, imported via the `@tests/stub` alias. It is used to build typed partial `Request` and `Response` objects.

## Notes
- The tests assume the middleware calls the mocked log function with the level as the first argument and the metadata as the third. The second argument is never inspected.
- The route comes from the mocked `getRouteLabel`, so the `route: '/products'` assertion does not exercise real route resolution.
- The `response` stub is defined after the closures that reference it. This is safe because they only run after it exists.
