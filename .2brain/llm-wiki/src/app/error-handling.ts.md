---
source: src/app/error-handling.ts
source_sha256: 304348f104e11d084dbeb66a8b3480fde500e5b313c54d99f015430b388c9060
context_sha256: 3ea07fa9cd179eba64bcb3c0f3ab8bdbe7696be38512b59b2bef60b019ec70c4
generated_at: 2026-12-24T23:40:18.774363+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/error-handling.ts

## Purpose
Defines what happens to a failure nobody else handled, at two levels: inside a request (the global Express error handler) and outside one (process-level `unhandledRejection` / `uncaughtException` handlers). `installErrorHandling` wires both into the app.

## Key elements
- `handleUncaughtError(thrown, request, response, next)` (exported): the global Express error handler.
  - It wraps non-`Error` throws in an `Error`.
  - If headers were already sent, it passes the error to `next`.
  - Otherwise it resolves one status, which is used for both the log line and the response.
  - It records the error on the active span only for 5xx.
  - It logs at `error` for 5xx and `warn` for 4xx.
  - It then responds according to the status (see Notes).
- `handleUnhandledRejection(reason)` (exported): increments `processUnhandledRejectionsTotal` and audit-logs `process.unhandledRejection`. The process keeps running.
- `installErrorHandling(app)` (exported): mounts `handleUncaughtError`, then registers the process handlers. For `uncaughtException` it audit-logs the error and origin, then calls `process.exit(1)`.
- `clientErrorStatus(error)` (internal): reads the `http-errors` contract. It returns the status only if `expose === true` and `status` or `statusCode` is in 400–499. It does not branch on `.type` strings.
- `resolveStatus(error)` (internal): picks the status in this order.
  1. `MulterError`: 413 for `LIMIT_FILE_SIZE` or `LIMIT_FIELD_VALUE`, otherwise 400.
  2. A declared client error.
  3. The first element returned by `databaseErrorInterpreter`.
- `loggableError(error, declaredClientError)` (internal): for a declared client error with a string `type`, it logs only `{ type }`. Any other error is logged unchanged.

## Relationships
- `src/infrastructure/adapters/logger.ts`: provides `logger` for request errors and `auditLogger` for process events. The comments note that `redactFormat` serializes `Error` objects, which is why raw errors are passed.
- `src/infrastructure/adapters/log-scrub.ts`: `scrubError` decides whether the headline may include the error's message.
- `src/infrastructure/http/response.ts`: `rejectResponse` builds the error responses, and `fieldError` builds the per-field item for multer errors.
- `src/infrastructure/http/errors.ts`: `databaseErrorInterpreter` supplies the fallback status. `rejectServiceUnavailable` answers 503.
- `src/infrastructure/persistence/mongo-errors.ts` and `src/infrastructure/observability/metrics-database.ts`: `isQueryTimeout` triggers an increment of the `queryTimeoutsTotal` counter on a 503.
- `src/infrastructure/observability/tracer.ts`: `recordErrorOnActiveSpan`.
- `src/infrastructure/observability/metrics-process.ts`: `processUnhandledRejectionsTotal`.
- `src/infrastructure/i18n/index.ts`: `t` supplies the translated multer upload-refusal text.
- `src/infrastructure/runtime/config.ts`: `isTestEnvironment()` gates the process-level handlers.
- `src/app.ts`: presumably calls `installErrorHandling`. The doc comment says it must run after `installRoutes`.
- `docs/understand/defences/runtime.md` and `tests/integration/auth-hardening.test.ts`: related documentation and test files from the dependency graph.

## Notes
- **Mount order:** the handler is mounted last, after the 404 catch-all. A route added afterwards can't reach it, so tests should call `handleUncaughtError` directly.
- **Response bodies are constants:** the error's message is never sent to the client.
  - Status ≥500 gets `rejectResponse(response, 500)`.
  - Other client errors get `rejectResponse(response, status)`.
  - The 503 path goes through `rejectServiceUnavailable`.
  - A `MulterError` gets the translated upload-refused text plus its `code`, with `details.field` when multer names a field.
- **Log hygiene:** body-parser-style client errors log only `type`, because their messages quote the client-controlled body. Other errors rely on the logger's scrubbing.
- **Test environment:** `installErrorHandling` mounts the Express handler but returns before registering the `process.on` handlers when running under a test runner. This lets Jest attribute rejections to the test that caused them.
- **Fatal exceptions:** `uncaughtException` always exits with code 1 in every environment, after logging.
- **Mutation testing:** the logging call is wrapped in `Stryker disable all` / `restore all`.
