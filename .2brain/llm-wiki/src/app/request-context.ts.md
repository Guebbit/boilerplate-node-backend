---
source: src/app/request-context.ts
source_sha256: 317587b46d4be79362c3923287dcf7f7f9b6cf180bf657a4755d4c356381c08e
context_sha256: 439d50fc65e97613e27d41d24b91423d1fff8c436197fedf24b8fcce43df619a
generated_at: 2026-12-14T07:36:50.001256+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/request-context.ts

## Purpose
Sets up per-request context for the Express app: the request id and the access log / observability handle. The request id is handled separately from the rest because it is mounted earlier, since the access log and every audit entry record it. Everything else here attaches something the rest of the request reads, so it must be installed before the routes.

## Key elements
- `requestIdMiddleware` — Express `RequestHandler` that always assigns a fresh `crypto.randomUUID()` as `request.requestId` and sets it as the `x-request-id` response header. A well-formed client `x-request-id` is stored separately as `request.clientRequestId`.
- `REQUEST_ID_PATTERN` (module-private) — regex for a canonical UUID (any version/variant, case-insensitive). It is the only shape accepted from the client header.
- `installRequestContext(app)` — mounts `requestLogger` (Winston access log plus OpenTelemetry trace injection) on the app via `app.use`.

## Relationships
- `src/app.ts` — `createApp` mounts `requestIdMiddleware` before `installSecurity`. `installRequestContext` is presumably called from there too, ahead of the routes.
- `src/infrastructure/http/middlewares/request-logger.ts` — provides `requestLogger`, which `installRequestContext` mounts.
- `src/infrastructure/runtime/config.ts` — provides `tracingConfig()`. Its `NODE_TRUSTED_INGRESS` flag decides whether the client id is adopted as the request id.
- `tests/cross-cutting/request-headers-conformance.test.ts` and `tests/integration/refusal-request-id.test.ts` — tests that cover request-id and header behavior, including the id on refused requests.
- `package.json` — a graph neighbor; the file imports nothing from it directly.

## Notes
- The client id is validated against the UUID pattern because the value reaches Winston and every audit entry verbatim. An unvalidated value would allow log injection (newlines, control characters, very long strings).
- By default the client's id is never used as `request.requestId`; the service answers with an id it chose. The client value is only logged and audited as `clientRequestId`. The exception is when `NODE_TRUSTED_INGRESS` is set: the ingress vouches for the header, so a valid client value becomes the request id.
- The request id middleware is mounted before the global rate limiter so that even rate-limited refusals carry `x-request-id`. The access log is mounted after the limiter and never sees those requests.
