---
source: tests/unit/infrastructure/http/middlewares/request-logger.test.ts
generated_at: 2026-12-14T09:07:07.586214+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/request-logger.test.ts

## Purpose
Jest unit tests for the `requestLogger` Express middleware. They verify that the middleware passes control on immediately, writes a single access-log line only once the response finishes, picks the log level from the status code, and logs only a slim set of metadata fields.

## Key elements
- **Module mocks**
  - `@infrastructure/adapters/logger` is replaced with a `logger` whose `log`, `info`, `warn` and `error` are `jest.fn()`.
  - `@infrastructure/observability/metrics-http` is replaced so that `getRouteLabel` always returns `'/products'`.
- **`mockLog`**: the mocked `logger.log`, used to assert on the access line.
- **`buildRequest(overrides)`**: builds a `Request` stub via `asStub` with `method: 'GET'`, `path` and `originalUrl` of `/products`, and `requestId: 'req-1'`. Callers can override any field.
- **`buildResponse(statusCode = 200)`**: builds a `Response` stub that has a `statusCode` and minimal `once` and `emit` methods. `once` registers handlers per event and `emit` runs them, then removes them. This lets tests trigger `'finish'` by hand.
- **Test cases** (in `describe('requestLogger')`, with `jest.clearAllMocks()` before each):
  - `next()` is called exactly once, immediately.
  - Nothing is logged before `finish`.
  - A `finish` event logs at level `info` for 200, `warn` for 404 and `error` for 500. The level is read from the first argument of the logged call.
  - The metadata (third argument of the logged call) equals `{ requestId, method, route, statusCode, durationMs: any Number }`. The `headers`, `user_id`, `ip` and `userAgent` fields are asserted to be undefined.
  - Emitting `finish` twice logs only once.

## Relationships
- Tests `requestLogger` from `src/infrastructure/http/middlewares/request-logger.ts`.
- Mocks `src/infrastructure/adapters/logger.ts`. The mock is declared before the `logger` import, and the test reads the mocked `logger.log` calls to check the level and metadata.
- Uses `asStub` from `tests/support/stub.ts` (imported via the `@tests/stub` alias) to build typed `Request` and `Response` stubs.

## Notes
- `emit` removes an event's listeners after running them. The "finish twice" test therefore passes even if the middleware has no guard of its own, unless it registers a handler that stays attached. It still checks that exactly one log call is made.
- The route in the log comes from the mocked `getRouteLabel`, not from the request's `path`.
- Only the first argument (level) and third argument (metadata) of the logged call are inspected. The message argument in between is not asserted.
