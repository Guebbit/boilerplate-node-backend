---
source: src/app/error-handling.ts
source_sha256: 2811b99b1597acc3ebcbb494d1051ccd95f72d534f95b3115fb9952d01d1e9dc
context_sha256: c5290542f1cab7a9156f015542180cde18a447a8c1aced209c7629ab55c7af26
generated_at: 2026-12-29T06:00:06.414240+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/error-handling.ts

## Purpose
Defines what happens to a failure nobody else handled, at two levels: inside a request (the Express global error handler) and outside one (process-level `unhandledRejection` and `uncaughtException` handlers). It logs each failure once and answers the client with a safe, constant response.

## Key elements
- `handleUncaughtError(thrown, request, response, next)`: exported Express error handler.
  - Wraps non-`Error` throws in an `Error`.
  - If headers were already sent, it calls `next(error)` and returns.
  - Otherwise it resolves a status, records the error on the active span for 5xx, logs, and responds.
  - It logs at `error` for 5xx and `warn` for 4xx. The log entry carries `requestId`, `statusCode` and the error.
  - Response by case:
    - `MulterError`: translated message `generic.error-upload-refused`, with multer's `code` kept and the field name added when known.
    - 503: increments `queryTimeoutsTotal` if the error is a query timeout, then calls `rejectServiceUnavailable`.
    - Other 5xx: a bare 500 via `rejectResponse`.
    - Other statuses: `rejectResponse(response, status)`.
- `resolveStatus(error)`: picks the status in this order:
  1. `MulterError`: 413 for `LIMIT_FILE_SIZE` or `LIMIT_FIELD_VALUE`, otherwise 400.
  2. A status declared by the error itself (see `clientErrorStatus`).
  3. The status from `databaseErrorInterpreter`.
- `clientErrorStatus(error)`: reads the `http-errors` contract. It returns `status` or `statusCode` only when `expose === true` and the value is in the 4xx range. It does not branch on `.type` strings.
- `loggableError(error, declaredClientError)`: for a declared client error with a string `type` (body-parser), it logs only `{ type }`, because the message can quote the client-controlled body. Any other error is passed through unchanged.
- `handleUnhandledRejection(reason)`: increments `processUnhandledRejectionsTotal` and writes an audit-log error. The process keeps running.
- `installProcessErrorHandlers()`: registers the `unhandledRejection` and `uncaughtException` handlers. The `uncaughtException` handler audit-logs the error and origin, then calls `process.exit(1)`. It does nothing in a test environment.
- `installErrorHandling(app)`: mounts `handleUncaughtError` with `app.use` and calls `installProcessErrorHandlers()`.

## Relationships
- `src/app.ts` and `src/app/worker-process.ts` are the likely callers. The source says the web process and the worker both call `installProcessErrorHandlers`, and that `installErrorHandling` must run after route installation.
- `src/infrastructure/http/response.ts` supplies `rejectResponse` and `fieldError`, which build the error responses.
- `src/infrastructure/http/errors.ts` supplies `databaseErrorInterpreter` (status fallback) and `rejectServiceUnavailable` (503 response).
- `src/infrastructure/persistence/mongo-errors.ts` supplies `isQueryTimeout`.
- `src/infrastructure/adapters/logger.ts` supplies `logger` and `auditLogger`. Its `redactFormat` serializes `Error` objects into `{name, message, stack}`.
- `src/infrastructure/adapters/log-scrub.ts` supplies `scrubError`, which decides whether the headline may include the message.
- `src/infrastructure/observability/*` supplies `queryTimeoutsTotal` (metrics-database), `processUnhandledRejectionsTotal` (metrics-process) and `recordErrorOnActiveSpan` (tracer).
- `src/infrastructure/i18n` supplies `t`, used for the upload-refused message.
- `src/infrastructure/runtime/config.ts` supplies `isTestEnvironment`.
- `tests/integration/auth-hardening.test.ts` is a related test neighbor. This page does not describe its contents.

## Notes
- The 500 response and the generic 4xx response never include `error.message`. The text comes from constants derived from the status, so internal details cannot leak. The detail goes to the log only.
- Only 5xx errors are recorded on the span. This follows the OpenTelemetry HTTP semantic conventions.
- The handler is mounted after the 404 catch-all. A test therefore cannot reach it by adding a throwing route to `app`, which is why `handleUncaughtError` is exported for direct calls.
- The unhandled-rejection handler deliberately does not exit, but the uncaught-exception handler always does, because the state after an uncaught exception is unknown.
- The log call is wrapped in `// Stryker disable all` / `restore` comments, which exclude it from mutation testing.
