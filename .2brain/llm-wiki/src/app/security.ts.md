---
source: src/app/security.ts
source_sha256: 72d4c3eb2471b09b407a453e10cce4c0b576e9f42a5e86d58568619edc9ace37
context_sha256: 9708b7f0bbcba58e5cf97946a21b9c236791a9c6a917d005650ba071bc49dabb
generated_at: 2026-12-29T05:13:19.511756+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/security.ts

## Purpose
Groups the transport-level protections and body parsing for the Express app in one place, because their order matters: `trust proxy` before anything reading `request.ip`, body guards before the parser, and the parser before anything reading `request.body`. It exposes two install steps so `src/app.ts` can serve static files, run the global limiter and open the access log between them. Infrastructure supplies the handlers. This file decides which ones the application installs and in what order.

## Key elements
- **`RAW_BODY_PATHS`** (internal) is built once at import from `enabledModules`. It joins each module's `rawBodyPaths` to its first mount's `basePath` and lowercases the result.
- **`isRawBodyPath(url)`** (internal) does a case-insensitive match at a segment boundary: exact, or followed by `?` or `/`. `/inbound-test` does not match `/inbound`.
- **`applyServerTimeouts(server)`** sets `headersTimeout`, `requestTimeout` and `keepAliveTimeout` on a Node `Server` from `appConfig()`. The purpose is to bound how long a client may take to send a request (slowloris and slow-POST).
- **`installSecurity(app)`** installs the following, in this order:
  - Strong ETags.
  - `dropUnownedValidators`.
  - `trust proxy`, set from `NODE_TRUST_PROXY_HOPS`.
  - `stampClientAddress`.
  - `secureHeaders`.
  - A middleware adding `Vary: Origin` to every response.
  - Strict `cors`.
  - `answerOptions(OPERATION_ROUTES, servedModuleNames, REQUEST_CONTENT_TYPES)`.
- **`installRequestParsing(app)`** installs the body guards, the JSON parser and the cookie parser. It starts with `requireDeclaredContentType(REQUEST_CONTENT_TYPES)`. The rest of the function is not shown in the excerpt I was given. The file also imports `limitJsonDepth`, `JSON_BODY_TYPES`, `requireJsonObjectBody`, `express` and `cookieParser`, which this function presumably wires up.

## Relationships
- **`src/app.ts`** calls `installSecurity` and `installRequestParsing` separately, with static files, the global limiter, the access log and telemetry in between. The parsing step is mounted after the limiter and the access log and telemetry.
- **`src/app/worker-process.ts`** is a neighbor, and `applyServerTimeouts` takes "the API's, or the worker's" server, so the worker is presumably a caller.
- **`src/app/config.ts`** supplies `appConfig()`: `NODE_TRUST_PROXY_HOPS` and the `NODE_HTTP_*_TIMEOUT_MS` values.
- **`src/app/secure-headers.ts`** supplies the `secureHeaders` middleware.
- **`src/modules.ts`** supplies `enabledModules` (for raw-body paths) and `servedModuleNames` (for `answerOptions`).
- **`src/infrastructure/http/middlewares/`** supplies `content-type.ts` (`requireDeclaredContentType`), `json-depth.ts` (`limitJsonDepth`, `JSON_BODY_TYPES`), `json-object.ts` (`requireJsonObjectBody`) and `method-not-allowed.ts` (`answerOptions`).
- **`src/infrastructure/http/origins.ts`** supplies `isAllowedOrigin` for the CORS origin check.
- **`src/infrastructure/http/preconditions.ts`** supplies `dropUnownedValidators`. The `If-Match` allowed header is also documented against this file.
- **`src/infrastructure/runtime/otel-sdk.ts`** supplies `stampClientAddress`, which sets the span's `client.address`.
- **`@api/request-content-types` and `@api/operation-routes`** supply `REQUEST_CONTENT_TYPES` and `OPERATION_ROUTES`.
- **Tests:** `tests/cross-cutting/security-headers-conformance.test.ts` and `tests/integration/raw-body.test.ts` are related. Raw-body handling is the subject of the second.
- **`package.json`** declares the `express`, `cors` and `cookie-parser` dependencies.

## Notes
- **`trust proxy`:** it is set to the hop count, never `true`, so Express counts back from the forgeable end of `X-Forwarded-For`. A count of `0` becomes `false` rather than `0`. `express-rate-limit` checks `=== false` to warn about an `X-Forwarded-For` from an uncounted proxy.
- **CORS:** a refused origin gets `callback(null, false)`, never an `Error`. An error would turn a valid call into a generic 500. Requests with no `Origin` are allowed.
- **`preflightContinue: true`:** `cors` sets its headers and then every `OPTIONS` goes to `answerOptions`. The status and `Allow` therefore never depend on the caller's origin.
- **`Vary: Origin`:** it is set on every response so a shared cache cannot serve a header-less variant to the real frontend.
- **`allowedHeaders` and `exposedHeaders`:** these are explicit lists. They include `Idempotency-Key`, `If-Match`, `Session-Passive`, `antibot-challenge-token`, `analytics-consent`, `ETag`, `Location`, `Content-Disposition` and the RateLimit headers. A new client-visible header must be added here or browsers will fail the preflight or be unable to read it.
- **`keepAliveTimeout`:** the proxy's idle-to-app timeout must stay below it. Otherwise the proxy can send a request into a socket the server has already closed and answer 502.
- **`requestTimeout`:** it is deliberately generous because it also caps legitimate uploads (`NODE_MAX_UPLOAD_BYTES`).
- **Further reading:** `docs/understand/security.md` is the referenced documentation.
