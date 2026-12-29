---
source: src/app/security.ts
source_sha256: 72d4c3eb2471b09b407a453e10cce4c0b576e9f42a5e86d58568619edc9ace37
context_sha256: 9708b7f0bbcba58e5cf97946a21b9c236791a9c6a917d005650ba071bc49dabb
generated_at: 2026-12-29T06:00:23.457596+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/security.ts

## Purpose
Groups the transport-level protections and body parsing for the Express app. It exists because ordering matters: `trust proxy` must come before anything reading `request.ip`, body guards before the parser, and the parser before anything reading `request.body`. It exposes two install steps, so `src/app.ts` can serve static files, run the global limiter and open the access log between them. Infrastructure supplies the handlers. This file decides which ones the application installs and in what order.

## Key elements
- **`RAW_BODY_PATHS`**: built once at import from `enabledModules`. Each module's `rawBodyPaths` is prefixed with its first mount's `basePath` and lowercased.
- **`isRawBodyPath(url)`**: case-insensitive match against `RAW_BODY_PATHS`. It matches at a segment boundary (exact, `?`, or `/`), never as a bare prefix.
- **`applyServerTimeouts(server)`**: sets `headersTimeout`, `requestTimeout` and `keepAliveTimeout` from `appConfig()` (`NODE_HTTP_HEADERS_TIMEOUT_MS`, `NODE_HTTP_REQUEST_TIMEOUT_MS`, `NODE_HTTP_KEEP_ALIVE_TIMEOUT_MS`). These defend against slowloris and slow-POST. They bound only receiving, not handlers. It takes the API's server or the worker's.
- **`installSecurity(app)`**: first install. In order, it:
  - sets strong ETags;
  - installs `dropUnownedValidators`;
  - sets `trust proxy` from `NODE_TRUST_PROXY_HOPS`;
  - installs `stampClientAddress`, then `secureHeaders`;
  - adds `Vary: Origin` on every response;
  - installs strict `cors`;
  - installs `answerOptions(OPERATION_ROUTES, servedModuleNames, REQUEST_CONTENT_TYPES)` as the single `OPTIONS` answer.
- **`installRequestParsing(app)`**: second install. It runs after the global limiter, the access log and telemetry. It starts with `requireDeclaredContentType(REQUEST_CONTENT_TYPES)` before every parser. The rest of this function (the JSON parser, the raw-body exception, the cookie parser) falls past the end of the provided content, so this page does not describe it.

## Relationships
- **`src/app.ts`**: calls the two installs, with static files, the limiter and the access log between them. The comments describe this arrangement.
- **`src/app/config.ts`**: `appConfig()` supplies the trust-proxy hop count and the three HTTP timeouts.
- **`src/app/secure-headers.ts`**: supplies the `secureHeaders` middleware.
- **`src/app/worker-process.ts`**: a graph neighbor. The doc on `applyServerTimeouts` says it accepts "the API's, or the worker's" server.
- **`src/modules.ts`**: `enabledModules` (for raw-body paths and mount base paths) and `servedModuleNames`.
- **`src/infrastructure/http/middlewares/`**:
  - `content-type.ts`: `requireDeclaredContentType`.
  - `json-depth.ts`: `limitJsonDepth` and `JSON_BODY_TYPES`.
  - `json-object.ts`: `requireJsonObjectBody`.
  - `method-not-allowed.ts`: `answerOptions`.
- **`src/infrastructure/http/origins.ts`**: `isAllowedOrigin` decides which CORS origins pass.
- **`src/infrastructure/http/preconditions.ts`**: `dropUnownedValidators`. The `If-Match` allowed header refers to this file.
- **`src/infrastructure/runtime/otel-sdk.ts`**: `stampClientAddress`, which sets the span's `client.address`.
- **`package.json`**: declares the `cors`, `cookie-parser` and `express` dependencies this file imports.
- **Tests**: `tests/cross-cutting/security-headers-conformance.test.ts` and `tests/integration/raw-body.test.ts` cover the headers and the raw-body behavior.
- **Aliased imports**: `@api/request-content-types` (`REQUEST_CONTENT_TYPES`) and `@api/operation-routes` (`OPERATION_ROUTES`).

## Notes
- **Trust proxy**: it is set to `false` when the hop count is `0`, not to `0`. `express-rate-limit` checks `=== false` to warn about an unexpected `X-Forwarded-For`. It is always a hop count, never `true`.
- **CORS refusals**: a disallowed origin gets `callback(null, false)`, never an `Error`. An error would turn a valid call into a generic 500. Requests with no `Origin` header are allowed.
- **Preflight handling**: `preflightContinue: true` hands every `OPTIONS` to `answerOptions`, so the status and `Allow` header never depend on the Origin.
- **`Vary: Origin`**: it is added on every response, because `cors` only adds it when it reflects an origin. Without it, a shared cache could serve a header-less variant to the real frontend.
- **Allowed and exposed headers**: the CORS allow-list includes `Idempotency-Key`, `If-Match`, `antibot-challenge-token`, `analytics-consent` and `Session-Passive`. The exposed list includes rate-limit, `ETag`, `Location`, `Content-Location`, `Content-Disposition` and `Idempotent-Replayed`. A new custom header needs adding to the right list or browsers will fail the preflight or be unable to read it.
- **`keepAliveTimeout`**: the proxy's idle-to-app timeout must stay below it. Otherwise the proxy can reuse a closed socket and return 502.
