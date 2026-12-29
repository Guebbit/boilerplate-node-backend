---
source: src/infrastructure/http/middlewares/request-logger.ts
source_sha256: f622fda7a387473bb7bad78cda4b1ba7a441ea4afd6ae52ed18146c249dd593d
context_sha256: c97bd976e517e22ab167baa215034701c6d3539d0966e0bd77ad2ac20c1c1d41
generated_at: 2026-12-29T06:07:02.138326+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/request-logger.ts

## Purpose
Express access-log middleware that writes one log entry per request, recording who made it and from where. It times each request with `process.hrtime.bigint()` for sub-millisecond precision. It sets the log severity from the response status, so server errors are as visible as the failures they report.

## Key elements
- `requestLogger(request, response, next)`: the only export. It records the start time and `request.ip`, registers a one-shot `finish` listener on the response, and calls `next()` straight away.
- Severity: `error` for status >= 500, `warn` for status >= 400, otherwise `info`.
- Message format: `${method} ${route} ${statusCode} ${durationMs}ms`, with the duration to one decimal place.
- Structured metadata: `requestId`, `clientRequestId`, `actorUserId` (from `request.authContext?.id`), `ip`, `method`, `route`, `statusCode`, and `durationMs` rounded to two decimals.

## Relationships
- `@infrastructure/adapters/logger` (`src/infrastructure/adapters/logger.ts`): supplies the `logger`, which receives each entry through `logger.log(level, message, meta)`.
- `@infrastructure/observability/metrics-http` (`src/infrastructure/observability/metrics-http.ts`): supplies `getRouteLabel(request)`. It resolves the matched route template, so the log and the HTTP metrics use the same route label.
- `src/app/request-context.ts`: the file does not import it. `request.requestId` and `request.clientRequestId` are read off the request, so something upstream must have set them. The file doesn't show what sets them, but this module is the likely source.
- `tests/unit/infrastructure/http/middlewares/request-logger.test.ts`: the unit tests for this middleware.

## Notes
- The listener uses `finish`, not `close`, so only responses that were actually sent are logged. A request whose client disconnects first produces no entry.
- `ip` is read when the middleware runs, because the socket address may be gone by the time `finish` fires.
- `route` and `actorUserId` are read inside the `finish` handler. Express has populated the matched route by then, and `getAuth` sets `authContext` during handling. `actorUserId` is `undefined` for unauthenticated requests.
- The log output format treats `ip` as a personal field. It hashes, redacts or keeps it according to `NODE_LOG_PERSONAL_FIELDS`.
- The log uses the route template, never the concrete path.
- The middleware must be registered after whatever populates `requestId`, `clientRequestId` and `authContext`. Otherwise those fields will be missing from the entries.
