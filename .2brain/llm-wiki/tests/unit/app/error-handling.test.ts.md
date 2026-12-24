---
source: tests/unit/app/error-handling.test.ts
source_sha256: a5a5e33af05195460bcceeaf539f50c5b006ad4099fbec412f87cc0d289c62f6
context_sha256: c2237035b565b40248700cf651faf55edb68578bbf172bd18ef16a8fb28f59e8
generated_at: 2026-12-24T23:39:43.479757+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/error-handling.test.ts

## Purpose
Unit tests for the Express error handlers in `src/app/error-handling.ts`. They call `handleUncaughtError` and `handleUnhandledRejection` directly, with no HTTP layer, to check status resolution (`resolveStatus` / `clientErrorStatus`), response codes, log content and level, span status, and the unhandled-rejection counter. The header says two integration suites cover the other angles. `auth-hardening.test.ts` covers a synchronous throw reaching the handler. `bad-bodies.test.ts` covers real body-parser rejections.

## Key elements
- `requestStub()`: a minimal `Request` stub with `requestId`, `path` and `method`, built with `asStub`.
- `NEXT`: a shared `jest.fn()` `NextFunction`. Most cases don't assert on it.
- `describe('handleUncaughtError')`:
  - **Status resolution:**
    - `statusCode` is used when `status` is absent.
    - `status` wins over `statusCode` when both are set.
    - A `statusCode` of 599 falls through to 500.
  - **Error codes:**
    - 413 maps to `CONTENT_TOO_LARGE`.
    - An unnamed 4xx such as 416 maps to `CLIENT_ERROR`.
    - A `CastError` gets `UNPROCESSABLE_CONTENT` whether `rejectDatabaseError` caught it or it escaped to the handler.
  - **Edge cases:**
    - A thrown non-Error string gives a generic 500 and the message is not leaked.
    - If `headersSent` is true, the error is passed to `next` and `status` is not called.
  - **Outage sub-suite:** an error named `MongoServerSelectionError` gets 503 with a `Retry-After` header, and the driver message does not appear in the body.
- `loggedCall(error)`: spies on `logger.warn` and `logger.error`, runs the handler, and returns the first log call.
- `describe('log content')`:
  - A body-parser error logs only `{ type }`, with no quoted body.
  - A Mongo error is named by class in the headline, and `serializeError` scrubs it.
  - Other errors are logged whole.
- `describe('log level')`: a 4xx logs at `warn` and a 5xx logs at `error`.
- `spanAfter(error)`: stubs `trace.getActiveSpan` with a fake span and runs the handler.
- `describe('span status')`: a 4xx leaves the span status unset and a 5xx calls `setStatus` with code 2.
- `rejectionsCounted()`: reads the current value of `processUnhandledRejectionsTotal`.
- `describe('handleUnhandledRejection')`: it increments the counter once per call, and it returns without throwing.

## Relationships
- `src/app/error-handling.ts`: the unit under test (`handleUncaughtError`, `handleUnhandledRejection`).
- `src/infrastructure/http/errors.ts`: `rejectDatabaseError` is used in the `CastError` parity test to compare the controller-caught path with the escaped path.
- `src/infrastructure/adapters/logger.ts`: `logger` is spied on, and `serializeError` is used to check scrubbed output.
- `src/infrastructure/observability/metrics-process.ts`: `processUnhandledRejectionsTotal` is read to verify the rejection count.
- `tests/support/express.ts`: `makeResponseStub` supplies the mock response.
- `tests/support/stub.ts`: `asStub` builds the partial `Request` and `Span` stubs.

## Notes
- The `log content`, `log level` and `span status` suites call `jest.restoreAllMocks()` in `afterEach`. The status suite relies on the real logger.
- `handleUnhandledRejection` is checked by counter delta (`before + 2`), not an absolute value, because the registry is shared.
- Errors are built with `Object.assign(new Error(...), { expose, status | statusCode })` to imitate http-errors or Node-style throwers.
