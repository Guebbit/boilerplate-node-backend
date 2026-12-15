---
source: src/app/error-handling.ts
generated_at: 2026-12-14T10:26:34.461807+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/error-handling.ts

## Purpose
Defines what happens to a failure nobody else handled, at two levels: inside a request (the global Express error handler) and outside one (process-level `unhandledRejection` / `uncaughtException` handlers). It decides the response status, logs once, and ensures the client never sees internal error text.

## Key elements
- `handleUncaughtError(thrown, request, response, next)` — exported global Express error handler.
  - Wraps non-`Error` throws in an `Error`.
  - If headers were already sent, calls `next(error)` so Express closes the connection.
  - Resolves a status, then records the error on the active span only for status >= 500.
  - Logs at `error` for 5xx and `warn` for 4xx, with `requestId` and `statusCode`.
  - Responds as follows:
    - `MulterError`: a translated "upload refused" message, keeping multer's `code` and the `field` when present.
    - 503: increments `queryTimeoutsTotal` if the error is a query timeout, then calls `rejectServiceUnavailable`.
    - Other 5xx: a constant 500 via `rejectResponse`.
    - 4xx: `rejectResponse(response, status)`, whose code and copy derive from the status.
- `handleUnhandledRejection(reason)` — exported. Increments `processUnhandledRejectionsTotal` and audit-logs `process.unhandledRejection`. The process keeps running.
- `installErrorHandling(app)` — mounts `handleUncaughtError` on the app. Outside test environments it also registers the process handlers. The `uncaughtException` handler audit-logs, then calls `process.exit(1)`.
- `resolveStatus` (internal) — status precedence:
  1. `MulterError`: 413 for `LIMIT_FILE_SIZE` / `LIMIT_FIELD_VALUE`, otherwise 400.
  2. A declared client error.
  3. The status from `databaseErrorInterpreter`.
- `clientErrorStatus` (internal) — reads the `http-errors` contract. It requires `expose === true` and a numeric `status` or `statusCode` in 400–499. It does not switch on `.type` strings.
- `loggableError` (internal) — for a declared client error with a string `type` (body-parser), logs only `{ type }`, because the message can quote the client's body. Any other error is passed through unchanged.

## Relationships
- `src/app.ts` — the app is configured through `installErrorHandling`. It must be called after `installRoutes`, since an error handler only catches what was mounted before it.
- `src/infrastructure/http/response.ts` — `rejectResponse` and `fieldError` build the error responses.
- `src/infrastructure/http/errors.ts` — `databaseErrorInterpreter` supplies the fallback status. `rejectServiceUnavailable` handles 503s.
- `src/infrastructure/persistence/mongo-errors.ts` — `isQueryTimeout` identifies query timeouts.
- `src/infrastructure/adapters/logger.ts` — `logger` is used for request errors and `auditLogger` for process-level events. Its `redactFormat` serializes `Error` objects.
- `src/infrastructure/adapters/log-scrub.ts` — `scrubError` decides whether the error message can go in the log headline.
- `src/infrastructure/observability/tracer.ts` — `recordErrorOnActiveSpan` records 5xx errors on the active span.
- `src/infrastructure/observability/metrics-database.ts` — `queryTimeoutsTotal` counts query timeouts.
- `src/infrastructure/observability/metrics-process.ts` — `processUnhandledRejectionsTotal` counts unhandled rejections.
- `src/infrastructure/i18n/index.ts` — its `t` function supplies the translated multer message (`generic.error-upload-refused`).
- `src/infrastructure/runtime/config.ts` — `isTestEnvironment()` gates the process handlers.
- `docs/understand/defences/runtime.md` — related documentation.
- `tests/integration/auth-hardening.test.ts` — a related test neighbor.

## Notes
- Clients get constants, never `error.message`, so field paths, hosts and URLs with keys don't leak. Detail goes to the log only.
- Log messages are protected in two ways. Body-parser errors are reduced to `type`. Database and SMTP errors are scrubbed by the logger's serializer.
- The raw `Error` is passed to the logger on purpose, so the stack is preserved outside production.
- The handler is mounted after the 404 catch-all, so a test cannot reach it by adding a throwing route to `app`. It is exported to be called directly.
- No process-level handlers are registered under a test runner, so Jest can attribute unhandled rejections to the test that caused them.
- `uncaughtException` always exits with code 1, after logging, in every environment.
- The source comments also reference `docs/understand/request-flow.md` for the reasoning behind the 500 and database branches.
