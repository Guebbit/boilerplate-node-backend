---
source: src/app/request-context.ts
source_sha256: 317587b46d4be79362c3923287dcf7f7f9b6cf180bf657a4755d4c356381c08e
context_sha256: 439d50fc65e97613e27d41d24b91423d1fff8c436197fedf24b8fcce43df619a
generated_at: 2026-12-14T10:27:12.036986+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/request-context.ts

## Purpose
Sets up per-request context for the Express app: a request-id middleware and the installation of the access log / observability handle. Everything here attaches data that later request handling reads, so it must be mounted before the routes.

## Key elements
- `REQUEST_ID_PATTERN` (private): regex matching a canonical UUID (any RFC 4122 version/variant). It is the only shape accepted from a client's `x-request-id`, because the value reaches Winston and audit entries verbatim and would otherwise be a log-injection vector.
- `requestIdMiddleware`: Express `RequestHandler` that:
  - reads `x-request-id`, and keeps it only if it matches the UUID pattern;
  - sets `request.requestId` to a fresh `crypto.randomUUID()`, unless the client id is valid and `tracingConfig().NODE_TRUSTED_INGRESS` is true, in which case the client id is used;
  - sets `request.clientRequestId` to the validated client value, or `undefined`;
  - writes the chosen id to the `x-request-id` response header.
- `installRequestContext(app)`: mounts `requestLogger` (Winston access log plus OpenTelemetry trace injection) via `app.use`.

## Relationships
- `src/infrastructure/http/middlewares/request-logger.ts`: provides `requestLogger`, which `installRequestContext` mounts.
- `src/infrastructure/runtime/config.ts`: provides `tracingConfig()`, which `requestIdMiddleware` reads for `NODE_TRUSTED_INGRESS`.
- `src/app.ts`: `createApp` mounts `requestIdMiddleware` before `installSecurity`, and installs the request context.
- `tests/cross-cutting/request-headers-conformance.test.ts` and `tests/integration/refusal-request-id.test.ts`: tests covering the request-id header behavior, including on refused requests.
- `package.json`: no direct interaction is visible in this file's content.

## Notes
- `requestIdMiddleware` is deliberately mounted separately and earlier than `installRequestContext`. This way a request refused by the global rate limiter still carries `x-request-id`, and the access log and audit entries can record it. The access log itself sits after the limiter and never sees such requests.
- The service normally answers with an id it generated itself. A caller's id is only exposed as `clientRequestId` (the shape an AWS ALB gives its own id), unless a trusted ingress is configured.
- Malformed `x-request-id` values are silently ignored and replaced, not rejected.
