---
source: src/app/security.ts
source_sha256: b0fca9257d160169ac4d5024677a09028072e547a48879513215fa16a8f44fb6
context_sha256: 542337d6014d27c664b7326f658b0bcd95d0da6ef9bafd2a5ff4a12d00e9be70
generated_at: 2026-12-14T07:37:30.363497+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/security.ts

## Purpose
Groups the transport-level protections and body parsing for the Express app. Order matters: `trust proxy` comes before the rate limiter (which keys on the resolved client IP), the rate limiter before body parsers (so a throttled flood doesn't pay for parsing), and parsers before anything reading the request body. It is split into two installs so `src/app.ts` can serve static files between them. Infrastructure supplies the handlers; this file decides which are installed and in what order.

## Key elements
- `applyServerTimeouts(server)`: sets `headersTimeout`, `requestTimeout` and `keepAliveTimeout` on the Node HTTP server from `appConfig()` (`NODE_HTTP_HEADERS_TIMEOUT_MS`, `NODE_HTTP_REQUEST_TIMEOUT_MS`, `NODE_HTTP_KEEP_ALIVE_TIMEOUT_MS`). This guards against slowloris and slow-POST attacks. The timeouts bound only receiving, never the handler.
- `installSecurity(app)`: installs, in order:
  - strong ETags (`etag: 'strong'`);
  - `dropUnownedValidators`;
  - `trust proxy`, set from `NODE_TRUST_PROXY_HOPS`;
  - `stampClientAddress`;
  - `helmet()`;
  - a middleware that adds `Vary: Origin` to every response;
  - strict `cors` (allowlist of origins, credentials, `preflightContinue: true`, explicit allowed and exposed header lists);
  - `answerOptions(OPERATION_ROUTES, servedModuleNames, REQUEST_CONTENT_TYPES)`, the single `OPTIONS` handler.
- `installRequestParsing(app)`: installs `rateLimiter` first, then `requireDeclaredContentType(REQUEST_CONTENT_TYPES)`, then the JSON parsing steps. The visible source ends partway through this function.
- `RAW_BODY_PATHS` (internal): built once at import from `enabledModules`. Each module's `rawBodyPaths` is prefixed with its first mount's `basePath` and lowercased.
- `isRawBodyPath(url)` (internal): case-insensitive match at a segment boundary (exact, `?`, or `/`), so `/inbound-test` does not match `/inbound`.

## Relationships
- `src/app.ts` calls `installSecurity`, then serves static files, then calls `installRequestParsing`. It presumably also calls `applyServerTimeouts` on the listening server.
- `src/app/config.ts`: `appConfig()` supplies the trust-proxy hop count and the three HTTP timeouts.
- `src/modules.ts`: `enabledModules` supplies the raw-body paths and mount base paths. `servedModuleNames` is passed to `answerOptions`.
- `src/infrastructure/http/middlewares/`:
  - `rate-limit.ts` provides `rateLimiter`;
  - `content-type.ts` provides `requireDeclaredContentType`;
  - `json-depth.ts` provides `limitJsonDepth` and `JSON_BODY_TYPES`;
  - `json-object.ts` provides `requireJsonObjectBody`;
  - `method-not-allowed.ts` provides `answerOptions`.
- `src/infrastructure/http/origins.ts`: `isAllowedOrigin` decides the CORS allowlist.
- `src/infrastructure/http/preconditions.ts`: `dropUnownedValidators`. The `If-Match` header it handles is also listed in the CORS allowed headers.
- `src/infrastructure/runtime/otel-sdk.ts`: provides `stampClientAddress`, installed after `trust proxy` so the span's client address follows the resolved address rather than the caller's own `X-Forwarded-For`.
- `@api/request-content-types` and `@api/operation-routes` supply `REQUEST_CONTENT_TYPES` and `OPERATION_ROUTES`.
- Tests: `tests/cross-cutting/security-headers-conformance.test.ts`, `tests/integration/raw-body.test.ts` and `tests/integration/span-client-address.test.ts` cover the headers, raw-body handling and client-address stamping.
- `package.json` provides the `express`, `helmet`, `cors` and `cookie-parser` dependencies.

## Notes
- `trust proxy` is set to `false` when the hop count is 0, not `0`. `express-rate-limit` checks `=== false` before it warns about an unexpected `X-Forwarded-For`. It is never set to `true`, so Express counts hops from the unforgeable end.
- `Vary: Origin` is added on every response, not only when `cors` reflects an origin. Otherwise a shared cache could serve a header-less variant to the real frontend.
- The CORS origin callback passes `false`, never an `Error`, for a refused origin. An error would turn a valid request into a 500. A request with no `Origin` header (curl, healthchecks) is allowed.
- `preflightContinue: true` hands every `OPTIONS` to `answerOptions`, so status and `Allow` don't depend on the caller's Origin.
- New custom request or response headers must be added to the `allowedHeaders` or `exposedHeaders` lists, or browser clients will fail preflight or be unable to read them.
- `keepAliveTimeout` must stay above the reverse proxy's idle-to-app timeout. Otherwise the proxy can reuse a socket the app has closed and answer 502.
- `requestTimeout` is deliberately generous because it is also the ceiling for legitimate uploads (`NODE_MAX_UPLOAD_BYTES`).
- `installRequestParsing` is mounted after static files, so static asset loads don't consume the rate-limit budget.
