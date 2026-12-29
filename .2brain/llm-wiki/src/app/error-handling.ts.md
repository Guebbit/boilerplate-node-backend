---
source: src/app/error-handling.ts
source_sha256: 2811b99b1597acc3ebcbb494d1051ccd95f72d534f95b3115fb9952d01d1e9dc
context_sha256: c5290542f1cab7a9156f015542180cde18a447a8c1aced209c7629ab55c7af26
generated_at: 2026-12-29T05:13:01.643098+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/error-handling.ts

## Purpose
Defines what happens to a failure nobody else handled, at two levels: inside a request (the Express global error handler) and outside one (process-level `unhandledRejection` and `uncaughtException` handlers). It logs each failure once and gives the client a safe, generic response.

## Key elements
- `installErrorHandling(app)`: mounts `handleUncaughtError` with `app.use`, then calls `installProcessErrorHandlers()`. It must run after the routes are installed, because an Express error handler only catches what was mounted before it.
- `handleUncaughtError(thrown, request, response, next)`: the exported Express error middleware.
  - It wraps non-`Error` throws in an `Error`.
  - If headers are already sent, it calls `next(error)`.
  - Otherwise it resolves a status, records the error on the active span for 5xx only, and logs at `error` for 5xx or `warn` for 4xx. The log entry includes `requestId`, `statusCode` and the error.
  - It then responds:
    - `MulterError`: a translated "upload refused" message, keeping multer's `code`. It adds `details.field` through `fieldError` when a field is known.
    - 503: increments `queryTimeoutsTotal` if `isQueryTimeout(error)`, then calls `rejectServiceUnavailable`.
    - Other 5xx: `rejectResponse(response, 500)`.
    - Other 4xx: `rejectResponse(response, status)`.
- `resolveStatus(error)` (internal): picks the status in this order:
  1. `MulterError`: 413 for `LIMIT_FILE_SIZE` or `LIMIT_FIELD_VALUE`, otherwise 400.
  2. A status declared by the error itself (`clientErrorStatus`).
  3. The first element returned by `databaseErrorInterpreter`.
- `clientErrorStatus(error)` (internal): follows the `http-errors` contract. It requires `expose === true` and a numeric `status` or `statusCode` in 400–499. It does not match on `.type` strings.
- `loggableError(error, declaredClientError)` (internal): for a client-declared error with a string `type` (body-parser style), it logs only `{ type }`. Otherwise it passes the error through unchanged.
- `handleUnhandledRejection(reason)`: increments `processUnhandledRejectionsTotal` and writes an `auditLogger.error` entry. The process keeps running.
- `installProcessErrorHandlers()`: registers the `unhandledRejection` handler. It also registers an `uncaughtException` handler that audit-logs the error and its `origin`, then calls `process.exit(1)`. It does nothing in a test environment.

## Relationships
- **`src/app.ts`** and **`src/app/worker-process.ts`**: the web and worker processes call `installErrorHandling` and/or `installProcessErrorHandlers`, so both end failures the same way. The code comments say this explicitly for the worker. `app.ts` is the app that `installErrorHandling` takes.
- **`infrastructure/adapters/logger.ts`**: supplies `logger` and `auditLogger`. Its `redactFormat` serializes `Error` objects, which is why the raw error is passed to the log call.
- **`infrastructure/adapters/log-scrub.ts`**: `scrubError` decides whether the message is safe to put in the log headline.
- **`infrastructure/http/response.ts`**: `rejectResponse` and `fieldError` build the error response bodies.
- **`infrastructure/http/errors.ts`**: `databaseErrorInterpreter` and `rejectServiceUnavailable` handle database errors and 503 responses.
- **`infrastructure/persistence/mongo-errors.ts`**: `isQueryTimeout` detects query timeouts.
- **`infrastructure/observability/*`**: `metrics-database.ts` supplies `queryTimeoutsTotal`, `metrics-process.ts` supplies `processUnhandledRejectionsTotal`, and `tracer.ts` supplies `recordErrorOnActiveSpan`.
- **`infrastructure/i18n`**: `t('generic.error-upload-refused')` supplies the upload-refusal text. `i18n/context.ts` is also listed as a neighbor, but the file does not use it directly.
- **`infrastructure/runtime/config.ts`**: `isTestEnvironment()` gates installation of the process handlers.
- **`tests/integration/auth-hardening.test.ts`**: a related test. The file does not show how it uses this module.
- **`package.json`**: listed as a neighbor. The file imports `multer` and `express` types, which are presumably dependencies there.

## Notes
- The client never receives `error.message`. 5xx responses are a constant, and 4xx responses use the status's own code and copy, because `expose: true` is not treated as permission to forward library text.
- The handler is mounted last, after the 404 catch-all. A test therefore cannot reach it by adding a throwing route to `app`, which is why it is exported for direct use.
- Skipping the process handlers under tests lets Jest attribute unhandled rejections to the test that caused them.
- `uncaughtException` always exits with code 1, because the process state is unknown after one. An unhandled rejection does not exit.
- Mutation testing (Stryker) is disabled around the main log call.
- The JSDoc references `docs/understand/request-flow.md` for the 500 branch and the database safety-net branch.
