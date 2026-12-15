---
source: src/app/security.ts
source_sha256: b0fca9257d160169ac4d5024677a09028072e547a48879513215fa16a8f44fb6
context_sha256: 542337d6014d27c664b7326f658b0bcd95d0da6ef9bafd2a5ff4a12d00e9be70
generated_at: 2026-12-14T10:27:52.915329+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/security.ts

## Purpose
Groups the transport-level protections and body parsing for the Express app, because their order matters: `trust proxy` before the rate limiter (which keys on the client IP), the rate limiter before body parsers (a throttled flood shouldn't pay for parsing), and parsers before anything reading the request body. It exposes two install steps so `src/app.ts` can serve static files between them. Infrastructure supplies the handlers; this file decides which are installed and in what order.

## Key elements
- `RAW_BODY_PATHS` (internal) – built once at import from `enabledModules`. Each module's `rawBodyPaths` is prefixed with its first mount's `basePath` and lowercased.
- `isRawBodyPath(url)` (internal) – case-insensitive match of a URL against those paths. It matches at a segment boundary (exact, `?`, or `/`), so `/inbound-test` does not match `/inbound`.
- `applyServerTimeouts(server)` – sets `headersTimeout`, `requestTimeout` and `keepAliveTimeout` on the Node `http.Server` from `appConfig()` (`NODE_HTTP_HEADERS_TIMEOUT_MS`, `NODE_HTTP_REQUEST_TIMEOUT_MS`, `NODE_HTTP_KEEP_ALIVE_TIMEOUT_MS`). These bound slowloris/slow-POST clients while receiving a request, not handler time.
- `installSecurity(app)` – installs, in order:
  1. Strong ETags (`etag` = `'strong'`).
  2. `dropUnownedValidators`.
  3. `trust proxy`, from `NODE_TRUST_PROXY_HOPS`.
  4. `stampClientAddress`.
  5. `helmet()`.
  6. A `Vary: Origin` middleware applied to every response.
  7. Strict `cors`.
  8. `answerOptions(OPERATION_ROUTES, servedModuleNames, REQUEST_CONTENT_TYPES)`.
- `installRequestParsing(app)` – installs `rateLimiter` first, then `requireDeclaredContentType(REQUEST_CONTENT_TYPES)`, then the body parsing. The visible part of the file ends partway through the JSON parser section.

## Relationships
- **`src/app.ts`** – calls the two installers, with static file serving in between.
- **`src/app/config.ts`** – supplies `appConfig()` values for the timeouts and the proxy hop count.
- **`src/modules.ts`** – supplies `enabledModules` (for raw body paths and mount base paths) and `servedModuleNames` (for `answerOptions`).
- **`src/infrastructure/http/middlewares/`**
  - `rate-limit.ts` – `rateLimiter`.
  - `content-type.ts` – `requireDeclaredContentType`.
  - `json-depth.ts` – `limitJsonDepth`, `JSON_BODY_TYPES`.
  - `json-object.ts` – `requireJsonObjectBody`.
  - `method-not-allowed.ts` – `answerOptions`.
- **`src/infrastructure/http/origins.ts`** – `isAllowedOrigin` decides which CORS origins are accepted.
- **`src/infrastructure/http/preconditions.ts`** – `dropUnownedValidators`. The `If-Match` header it deals with is allowed in CORS.
- **`src/infrastructure/runtime/otel-sdk.ts`** – `stampClientAddress`, installed right after `trust proxy` so the client address it records on the span follows the resolved address rather than the caller's own `X-Forwarded-For`.
- **`package.json`** – declares the `helmet`, `cors`, `cookie-parser` and `express` dependencies.
- **Tests** – `security-headers-conformance.test.ts` (headers), `raw-body.test.ts` (raw body handling) and `span-client-address.test.ts` (client address on spans).

## Notes
- `trust proxy` is set to `false` when the hop count is `0`, not to the number `0`. `express-rate-limit` distinguishes "off" with `=== false` and only then warns about an `X-Forwarded-For` header from an uncounted proxy. It is never set to `true`, so Express counts back from the forgeable end of `X-Forwarded-For`.
- `Vary: Origin` is added to all responses because `cors` only adds it when it reflects an allowed origin. Without it, a shared cache could serve a header-less variant to the real frontend.
- The CORS origin callback passes `false`, never an `Error`, for a refused origin. An error would turn a valid request into a 500. A request with no `Origin` header (curl, healthchecks) is allowed.
- `preflightContinue: true` hands every `OPTIONS` to `answerOptions`, so the status and `Allow` header don't depend on the Origin.
- The CORS allow and expose lists are contract-driven. They include `Idempotency-Key`, `If-Match`, `Session-Passive`, `antibot-challenge-token` and `analytics-consent`. The exposed headers include `ETag`, `Location`, `Content-Disposition` and the rate-limit headers.
- `keepAliveTimeout` must stay above the reverse proxy's idle-to-app timeout. Otherwise the proxy can reuse a closed socket and return 502.
- `requestTimeout` is also the ceiling on legitimate uploads (`NODE_MAX_UPLOAD_BYTES`).
