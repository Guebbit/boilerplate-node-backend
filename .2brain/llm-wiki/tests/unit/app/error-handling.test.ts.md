---
source: tests/unit/app/error-handling.test.ts
source_sha256: e9906a6d642d0174ad837f5285132fb29729035a6f1522d58f7c21a9be204496
context_sha256: c2237035b565b40248700cf651faf55edb68578bbf172bd18ef16a8fb28f59e8
generated_at: 2026-12-14T08:53:37.632218+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/error-handling.test.ts

## Purpose
Unit tests for `handleUncaughtError` and `handleUnhandledRejection` from `@app/error-handling`. The handler is driven directly with stub request/response objects, with no HTTP layer, because the property under test is the handler's own status resolution and logging/telemetry behavior. The file header says the express-level "does a throw reach this handler" check and real body-parser rejections live in `tests/integration/auth-hardening.test.ts`.

## Key elements
- `requestStub()` — a minimal `Request` stub (`requestId`, `path`, `method`) built with `asStub`.
- `NEXT` — a shared `jest.fn()` `NextFunction`. Cases assert it was not called, except the mid-stream case, which passes its own `next`.
- `describe('handleUncaughtError')` — status and body resolution:
  - A client status is read from `status`, falling back to `statusCode`. `status` wins when both are present.
  - A status outside the 4xx range, or a thrown non-Error, gives a generic 500. The non-Error's text is not echoed in the body.
  - A declared client status maps to its catalogue code (413 → `CONTENT_TOO_LARGE`). A status the catalogue does not name (416) gives `CLIENT_ERROR`.
  - A `CastError`-like error (`kind: 'ObjectId'`) gets the same code (`UNPROCESSABLE_CONTENT`) from `rejectDatabaseError` (controller-caught) as from `handleUncaughtError` (escaped).
  - When `headersSent` is true, the error is passed to `next(error)` and `status` is not called.
  - A nested block covers a `MongoServerSelectionError` outage: status 503, a `Retry-After` header via `setHeader`, and no driver message in the body.
- `loggedCall(error)` — spies on `logger.warn` and `logger.error`, runs the handler, and returns the first `[headline, meta]` call.
- `describe('... log content')` — checks what gets logged:
  - A body-parser error logs only `{ type }`, never the quoted body.
  - A `MongoServerError` is named by class in the headline, and `serializeError` scrubs its message.
  - Any other error is logged whole, with headline `Error: boom`.
- `describe('... log level')` — a client error (409) logs at `warn`. A server error logs at `error`.
- `spanAfter(error)` — stubs `trace.getActiveSpan` with a fake `Span` and runs the handler.
- `describe('... span status')` — a 4xx leaves `setStatus` uncalled. A 5xx calls `setStatus` with `code: 2`.
- `rejectionsCounted()` — reads `processUnhandledRejectionsTotal` from the metrics registry.
- `describe('handleUnhandledRejection')` — checks that each call increments the counter, and that the function returns without throwing.

## Relationships
- `src/app/error-handling.ts` — the unit under test (`handleUncaughtError`, `handleUnhandledRejection`).
- `src/infrastructure/http/errors.ts` — provides `rejectDatabaseError`, used to compare the controller-caught path with the escaped path for a CastError.
- `src/infrastructure/adapters/logger.ts` — `logger` is spied on to capture log calls, and `serializeError` is used to assert that sensitive content is scrubbed.
- `src/infrastructure/observability/metrics-process.ts` — `processUnhandledRejectionsTotal` is read to verify counting.
- `tests/support/express.ts` — `makeResponseStub` supplies the response stub.
- `tests/support/stub.ts` — `asStub` builds the request and span stubs.

## Notes
- Mocks are restored with `jest.restoreAllMocks()` in the `afterEach` of the log, span and rejection suites. The status suite spies on nothing.
- The rejection-counter test compares against a `before` value, so it does not depend on the counter starting at zero.
- The span test checks `code: 2` as a literal, which is the OTel error status code.
