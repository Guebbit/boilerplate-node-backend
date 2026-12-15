---
source: tests/unit/infrastructure/http/middlewares/request-logger.test.ts
source_sha256: 2f97d79718aadebe7305edf14cd71b3f5aa3287b50583bfce9c01272f549296f
context_sha256: adcf199843194f372efdb2ac1afaa282d2dcd28616ec65404e79ade65639f9dd
generated_at: 2026-12-14T13:50:09.448090+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/request-logger.test.ts

## Purpose
Jest unit tests for the `requestLogger` Express middleware. They check that the middleware calls `next()` right away, logs one access line when the response finishes, and picks the log level from the status code. They also check that the logged metadata is limited to a small set of fields.

## Key elements
- **`jest.mock('@infrastructure/adapters/logger')`**: replaces `logger` with `jest.fn()` versions of `log`, `info`, `warn` and `error`.
- **`jest.mock('@infrastructure/observability/metrics-http')`**: stubs `getRouteLabel` to always return `'/products'`.
- **`mockLog`**: the mocked `logger.log`, used to assert on the access line.
- **`buildRequest(overrides)`**: returns a stub `Request` with `method: 'GET'`, `path` and `originalUrl` set to `/products`, and `requestId: 'req-1'`. Each case overrides only the fields it needs.
- **`buildResponse(statusCode)`**: returns a stub `Response` with a minimal event emitter. `once` registers handlers and `emit` runs them, then clears them for that event. This lets tests fire `'finish'` by hand.
- **Test cases**:
  - `next()` is called once, immediately.
  - Nothing is logged before `finish`.
  - A parameterised case (`it.each`) expects the level `info` for 200, `warn` for 404 and `error` for 500. The level is the first argument to `logger.log`.
  - The metadata (third argument) equals `{ requestId, method, route, statusCode, durationMs }`. `durationMs` is any number. `headers`, `user_id`, `ip` and `userAgent` are undefined.
  - Emitting `finish` twice logs only once.

## Relationships
- **`src/infrastructure/http/middlewares/request-logger.ts`**: the code under test (`requestLogger`).
- **`src/infrastructure/adapters/logger.ts`**: its `logger` export is mocked, so no real logging happens. The tests inspect the mocked logger's calls.
- **`tests/support/stub.ts`**: provides `asStub`, imported through the `@tests/stub` alias. It builds the partial `Request` and `Response` stubs.

## Notes
- `buildResponse` clears a handler list after emitting. That is why the second `finish` in the double-fire test reaches no handler. The "log once" assertion therefore depends on this stub, not only on guard logic in the middleware.
- The `response` object is referenced inside `once` before it is declared. This works because the callbacks only run after it exists.
- `jest.clearAllMocks()` runs in `beforeEach`, so call counts don't carry over between tests.
- The module mocks are declared before the `logger` import that the tests use. Jest hoists `jest.mock` calls anyway.
