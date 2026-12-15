---
source: tests/unit/app/error-handling.test.ts
source_sha256: e9906a6d642d0174ad837f5285132fb29729035a6f1522d58f7c21a9be204496
context_sha256: c2237035b565b40248700cf651faf55edb68578bbf172bd18ef16a8fb28f59e8
generated_at: 2026-12-14T13:34:57.121719+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/error-handling.test.ts

## Purpose
Unit tests for `handleUncaughtError` and `handleUnhandledRejection` from `@app/error-handling`. The handler is called directly, with no HTTP layer, to check `resolveStatus` branching, response codes, log content and level, and span status. The express-level property that a synchronous throw reaches the handler is covered in `tests/integration/auth-hardening.test.ts`.

## Key elements
- **`requestStub()`**: a `Request` stub carrying `requestId`, `path` and `method`.
- **`NEXT`**: a shared `jest.fn()` `NextFunction`. Cases assert it is not called, except in the mid-stream case, which passes its own `next`.
- **`describe('handleUncaughtError')`**: tests status and body resolution.
  - `status` and `statusCode` fallback: a client error is read from `statusCode` when `status` is absent, and `status` wins when both are present. A `statusCode` of 599 falls through to 500.
  - Error codes: 413 maps to `CONTENT_TOO_LARGE`, and an unnamed 4xx such as 416 maps to `CLIENT_ERROR`.
  - A `CastError` gets `UNPROCESSABLE_CONTENT` whether `rejectDatabaseError` handled it or it escaped to the handler.
  - A thrown non-Error string yields a generic 500 that does not echo the string.
  - If `headersSent` is true, the error goes to `next(error)` and `status` is not called.
- **Nested outage block**: a `MongoServerSelectionError` yields 503, a `Retry-After` header (set through `setHeader`), and a body that does not leak the driver message.
- **`loggedCall(error)`**: spies on `logger.warn` and `logger.error`, runs the handler, and returns the first log call.
- **`log content` tests**:
  - A body-parser error logs only `{ type }`, so the quoted body (`hunter2`) never appears.
  - A Mongo error is logged with its class name as the headline. `serializeError` is then applied to the logged error, and the result must exclude the email in the message.
  - Any other error is logged whole.
- **`log level` tests**: a 4xx logs at `warn` and a 5xx logs at `error`.
- **`spanAfter(error)`**: stubs `trace.getActiveSpan` with a stub span and runs the handler. In the **span status** tests, a 4xx does not call `setStatus` and a 5xx calls it with `code: 2`.
- **`handleUnhandledRejection`**: increments `processUnhandledRejectionsTotal` once per call, read via `rejectionsCounted()`, and does not throw.

## Relationships
- **`src/app/error-handling.ts`**: the code under test.
- **`src/infrastructure/http/errors.ts`**: `rejectDatabaseError` is used to compare the controller-caught and escaped `CastError` paths.
- **`src/infrastructure/adapters/logger.ts`**: `logger` is spied on, and `serializeError` is used to check scrubbing.
- **`src/infrastructure/observability/metrics-process.ts`**: provides `processUnhandledRejectionsTotal`, which is read to verify the rejection count.
- **`tests/support/express.ts`**: `makeResponseStub` builds the response stub.
- **`tests/support/stub.ts`**: `asStub` builds the request and span stubs.

## Notes
- The log-content, log-level and span-status suites restore mocks in `afterEach` with `jest.restoreAllMocks()`. The 503 block does not spy on anything.
- `handleUnhandledRejection` is only checked for counting and not throwing.
- The rejection count test compares against a `before` value, because the counter is global.
