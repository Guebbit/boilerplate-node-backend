---
source: src/app/error-handling.ts
source_sha256: 304348f104e11d084dbeb66a8b3480fde500e5b313c54d99f015430b388c9060
context_sha256: 916993f116e4b117e262aae96d93ddfdbdda2aaecb431e038d76b858b0f5d950
generated_at: 2026-12-19T04:37:44.914671+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/error-handling.ts

## Purpose
Defines what happens to a failure nobody else handled, at two levels. Inside a request, it provides the Express global error handler. Outside a request, it provides the `unhandledRejection` and `uncaughtException` process handlers. `installErrorHandling` wires both up.

## Key elements
- `handleUncaughtError(thrown, request, response, next)` is the exported global Express error handler. It does the following:
  - Wraps non-`Error` throws in an `Error`.
  - Calls `next(error)` if headers are already sent.
  - Resolves one status, which is used for both the log line and the response.
  - Records the error on the active span only for status >= 500.
  - Logs at `error` for 5xx and `warn` for 4xx.
  - Builds the response by branch:
    - `MulterError`: a translated "upload refused" item. It keeps multer's `code`, and adds `details.field` via `fieldError` when a field is known.
    - 503: increments `queryTimeoutsTotal` if `isQueryTimeout(error)`, then calls `rejectServiceUnavailable`.
    - Other 5xx: a constant 500 from `rejectResponse`.
    - Other 4xx: `rejectResponse(response, status)`.
- `resolveStatus(error)` (internal) picks the status in this order:
  1. `MulterError`: 413 for `LIMIT_FILE_SIZE` or `LIMIT_FIELD_VALUE`, otherwise 400.
  2. A declared client error from `clientErrorStatus`.
  3. The status from `databaseErrorInterpreter`, as a safety net for controllers that forgot a `.catch()`.
- `clientErrorStatus(error)` (internal) reads the `http-errors` contract. It requires `expose === true` and a numeric `status` or `statusCode` in 400–499. It deliberately does not branch on `.type` strings.
- `loggableError(error, declaredClientError)` (internal) logs only `{ type }` for declared client errors, such as body-parser errors. Their messages quote the client-controlled body. Any other error is passed through unchanged.
- `handleUnhandledRejection(reason)` is exported. It increments `processUnhandledRejectionsTotal` and writes an `auditLogger.error('process.unhandledRejection', ...)` entry. The process keeps running.
- `installErrorHandling(app)` mounts `handleUncaughtError` with `app.use`. It then registers the process handlers unless `isTestEnvironment()` is true. The `uncaughtException` handler audit-logs and then calls `process.exit(1)`.

## Relationships
- **`src/app.ts`**: the app setup that mounts this. `installErrorHandling` has to be called after the routes are installed (`installRoutes`).
- **`src/infrastructure/http/response.ts`**: supplies `rejectResponse` and `fieldError` for building error bodies.
- **`src/infrastructure/http/errors.ts`**: supplies `databaseErrorInterpreter` and `rejectServiceUnavailable`.
- **`src/infrastructure/persistence/mongo-errors.ts`**: supplies `isQueryTimeout`.
- **`src/infrastructure/adapters/logger.ts`**: supplies `logger` and `auditLogger`. Its `redactFormat` serializes `Error` objects, which is why raw errors are passed to the logger.
- **`src/infrastructure/adapters/log-scrub.ts`**: `scrubError` decides whether the message can safely go in the log headline.
- **`src/infrastructure/observability/*`**:
  - `tracer.ts`: `recordErrorOnActiveSpan`.
  - `metrics-database.ts`: `queryTimeoutsTotal`.
  - `metrics-process.ts`: `processUnhandledRejectionsTotal`.
- **`src/infrastructure/i18n/index.ts`**: provides `t`, used for the upload-refused text. The `src/infrastructure/i18n/context.ts` neighbor is not referenced directly in this file.
- **`src/infrastructure/runtime/config.ts`**: provides `isTestEnvironment`.
- **`tests/integration/auth-hardening.test.ts`** and **`tests/integration/kernel/session-failure-fails-closed.test.ts`**: integration tests in the dependency graph. This file does not say how they use it.

## Notes
- Clients never receive `error.message`. The 5xx and 4xx bodies use constants derived from the status. Detail goes only to the log, with the request id and trace id.
- The handler is mounted after the 404 catch-all, so a test can't reach it by adding a throwing route to `app`. That is why `handleUncaughtError` is exported, so tests can call it directly.
- Under a test runner, no process-level handlers are registered. Otherwise `unhandledRejection` would be swallowed into an audit line instead of being attributed to the failing test by Jest.
- An uncaught exception always ends in `process.exit(1)`, in every environment, after it is logged. An unhandled rejection does not exit.
- The log call is wrapped in `// Stryker disable all` / `restore` markers, so mutation testing skips it.
