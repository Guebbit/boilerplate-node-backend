---
source: src/infrastructure/http/middlewares/request-logger.ts
source_sha256: f622fda7a387473bb7bad78cda4b1ba7a441ea4afd6ae52ed18146c249dd593d
context_sha256: c97bd976e517e22ab167baa215034701c6d3539d0966e0bd77ad2ac20c1c1d41
generated_at: 2026-12-29T05:18:55.999794+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/request-logger.ts

## Purpose
Express access-log middleware that emits one log entry per request. The entry records who made the request and from where, and how long the response took. Its severity comes from the response status code, so server errors are logged as loudly as they should be.

## Key elements
- **`requestLogger(request, response, next)`**: the only export. It does the following:
  - On entry it records a start time with `process.hrtime.bigint()` and reads `request.ip`.
  - It registers a one-time `finish` listener on the response, then calls `next()` straight away.
  - When `finish` fires, it computes the duration in milliseconds and resolves the route label with `getRouteLabel(request)`. It then logs through `logger.log(level, message, meta)`.
- **Severity**: status `>= 500` logs as `error`, `>= 400` as `warn`, and anything else as `info`.
- **Message format**: `"<METHOD> <route> <status> <duration>ms"`, with the duration shown to one decimal place.
- **Metadata**: `requestId`, `clientRequestId`, `actorUserId` (from `request.authContext?.id`), `ip`, `method`, `route`, `statusCode`, and `durationMs` rounded to two decimals.

## Relationships
- **`src/infrastructure/adapters/logger.ts`**: provides the `logger` used to write the entry.
- **`src/infrastructure/observability/metrics-http.ts`**: provides `getRouteLabel`. The access log uses the same route label as the HTTP metrics.
- **`src/app/request-context.ts`**: no import is visible in this file. The `requestId`, `clientRequestId` and `authContext` values are read as properties of `request`, so something upstream must populate them.
- **`tests/unit/infrastructure/http/middlewares/request-logger.test.ts`**: the unit tests for this middleware.

## Notes
- `ip` is read on entry. A client that disconnects before `finish` leaves no socket address to read later.
- The listener is on `finish`, not `close`. Requests where the response was never sent (for example, the client aborted) therefore produce no log entry.
- `route` is the matched route template, not the concrete path. It is read inside the `finish` handler because Express has only populated it by then.
- `actorUserId` is read at `finish` time because `getAuth` sets `authContext` during the request. It is `undefined` for unauthenticated requests.
- `ip` is treated as a personal field. The log format hashes, redacts or keeps it according to `NODE_LOG_PERSONAL_FIELDS`.
- The middleware should be mounted after whatever sets `requestId` and `clientRequestId`, or those fields may be missing. The file does not show where that happens.
