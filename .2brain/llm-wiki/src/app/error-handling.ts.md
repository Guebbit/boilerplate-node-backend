---
source: src/app/error-handling.ts
generated_at: 2026-12-14T07:36:23.543790+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/error-handling.ts

## Purpose
Defines what happens to a failure nobody else handled, at two levels: inside a request (the global Express error handler) and outside one (process-level `unhandledRejection` / `uncaughtException` handlers). It decides the status, logs once, and answers the client with a constant, non-leaking body.

## Key elements
- `handleUncaughtError(thrown, request, response, next)` — exported global error handler.
  - Wraps non-`Error` throws in an `Error`.
  - If `headersSent`, delegates to `next(error)`.
  - Resolves the status, then records the error on the active span for 5xx only.
  - Logs at `error` for 5xx and `warn` for 4xx, with `requestId`, `statusCode` and a scrubbed error.
  - Responds by case:
    - `MulterError`: a translated "upload refused" message, keeping multer's `code`, with `fieldError` shaping the item when a field is known.
    - 503: increments `queryTimeoutsTotal` if the error is a query timeout, then calls `rejectServiceUnavailable`.
    - other 5xx: a bare `rejectResponse(response, 500)`.
    - 4xx: `rejectResponse(response, status)`.
- `handleUnhandledRejection(reason)` — exported. Increments `processUnhandledRejectionsTotal`, writes an audit log line, and lets the process continue.
- `installErrorHandling(app)` — mounts `handleUncaughtError` on the app, then registers the process handlers. It returns early before registering them when `isTestEnvironment()` is true. The `uncaughtException` handler audit-logs and calls `process.exit(1)` in every environment.
- Internal helpers:
  - `clientErrorStatus` — returns a status only if the error has `expose === true` and a `status`/`statusCode` in the 4xx range (the `http-errors` contract, not a list of `.type` strings).
  - `MULTER_SIZE_LIMIT_CODES` — `LIMIT_FILE_SIZE` and `LIMIT_FIELD_VALUE`, which map to 413.
  - `resolveStatus` — decides the status in this order: `MulterError` (413 for size limits, otherwise 400), then a declared client error, then `databaseErrorInterpreter`.
  - `loggableError` — for declared client errors with a string `type`, logs only `{ type }` because the message can quote the request body. Otherwise it returns the error unchanged.

## Relationships
- `src/app.ts` — presumably the caller; the doc says `installErrorHandling` must run after `installRoutes`, since an Express error handler only catches what was mounted before it.
- `src/infrastructure/http/response.ts` — `rejectResponse` and `fieldError` build all client responses.
- `src/infrastructure/http/errors.ts` — `databaseErrorInterpreter` (status fallback) and `rejectServiceUnavailable` (503 path).
- `src/infrastructure/persistence/mongo-errors.ts` — `isQueryTimeout`.
- `src/infrastructure/adapters/logger.ts` — `logger` for request errors, `auditLogger` for process-level events.
- `src/infrastructure/adapters/log-scrub.ts` — `scrubError` decides whether the message may appear in the log headline.
- `src/infrastructure/observability/metrics-database.ts` (`queryTimeoutsTotal`), `src/infrastructure/observability/metrics-process.ts` (`processUnhandledRejectionsTotal`) and `src/infrastructure/observability/tracer.ts` (`recordErrorOnActiveSpan`).
- `src/infrastructure/i18n/index.ts` — `t()` supplies the translated multer message (the `generic.error-upload-refused` key).
- `src/infrastructure/runtime/config.ts` — `isTestEnvironment()` gates the process handlers.
- `package.json` — `multer`, which supplies `MulterError`, is presumably declared here.
- Tests: `tests/integration/auth-hardening.test.ts` and `tests/integration/kernel/session-failure-fails-closed.test.ts` are related in the graph.

## Notes
- The handler is mounted last, after the 404 catch-all. A test cannot reach it by adding a throwing route to `app`, so it is exported for direct invocation.
- Client responses never include `error.message`. The 5xx and 4xx bodies are constants derived from the status. Details go only to the log, with request and trace ids.
- Message logging is deliberately restricted. Body-parser messages are never logged, and the headline includes `error.message` only when `scrubError` returns `undefined`.
- The raw `Error` is passed to the logger on purpose. `redactFormat` in `src/infrastructure/adapters/logger.ts` serializes it into `{name, message, stack}`, which keeps the stack outside production.
- `uncaughtException` exits with code 1, while `unhandledRejection` only counts and logs it. The file calls this a documented choice, since a lost promise doesn't mean the process state is unknown.
- The `// Stryker disable all` markers around the logger call exclude it from mutation testing.
- The doc comments link to `docs/understand/request-flow.md`, which covers the 500 and database branches.
