---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/infrastructure/http/
files: 33
updated: 2026-12-29T06:49:05.252683+00:00
---

# src/infrastructure/http/

## Purpose

`src/infrastructure/http/` is the shared HTTP transport layer for the Express API. It has no domain logic. It holds the plumbing every module's controllers and routes rely on:

- reading input from params, query and body
- serialising responses and errors
- guarding requests
- caching, rate limiting, idempotency, conditional writes, uploads and SSE
- configuration for all of the above

Each module keeps its own link kinds, rate-limit budgets and stream contents. This layer supplies the mechanism.

## Key parts

- **Config** (`config.ts`): environment-driven, validated config slices built with `defineConfig`. They cover URLs and CORS origins, rate limiting, uploads, cache bounds, idempotency retention and SSE caps. It also has a factory that builds a config slice from rate-limit budgets.
- **Controller and request/response helpers** (`controller.ts`, `request.ts`, `response.ts`, `schemas.ts`, `ids.ts`, `cookies.ts`, `route-flag.ts`):
  - `controller.ts` holds plain helpers for naming handlers, rejecting refused results, catching errors and validating bodies. It is deliberately not a `defineController()` wrapper.
  - `readInput` in `request.ts` is the single entry point for binding values from params, query and body.
  - `response.ts` writes successes and RFC 9457 `application/problem+json` failures.
  - `schemas.ts` holds shared zod scalars.
  - `ids.ts` gives a malformed id a 404 in a path and a 422 in a body or query.
  - `cookies.ts` reads one named cookie.
  - `route-flag.ts` turns a URL detail such as `/hard` into a route param.
- **Errors and validation** (`errors.ts`, `validation-messages.ts`): `errors.ts` is the one place that maps Mongo, Mongoose and Redis failures to HTTP statuses. `validation-messages.ts` installs a global Zod error map that localizes issues with the request-scoped `t`.
- **Request guards** (`middlewares/`):
  - `json-depth`, `json-object` and `content-type` reject deeply nested bodies, non-object bodies and undeclared media types. They return 400, 422 and 415 respectively.
  - `origin.ts` is the CSRF check for cookie-only endpoints, and `origins.ts` is the allowlist shared with CORS.
  - `method-not-allowed` answers 405 and `OPTIONS` with `Allow`.
  - `locale` negotiates the language once per request.
  - `connection-close` sends `Connection: close` while the server drains.
  - `request-logger` writes the access log.
- **Anti-abuse** (`middlewares/`):
  - `rate-limit.ts` holds the global, api-key and image-upload budgets, plus the factory for module budgets.
  - `rate-limit-store.ts` keeps counters in the separate `limits` Redis, with an in-process fallback.
  - `store-breaker.ts` is a circuit breaker for that Redis.
  - `human-challenge.ts` gates signup, reset and contact behind an antibot provider.
  - `antibot-log.ts` gives every anti-automation rung one log line and one refusal shape.
- **Safe retries and caching** (`middlewares/`):
  - `idempotency.ts` and `idempotency-model.ts` implement `Idempotency-Key` support with a Mongo-backed ledger.
  - `cache.ts` caches responses with a refresh-ahead `staleAt`.
  - `preconditions.ts` handles `If-Match` and `ETag`.
- **Uploads and streaming**:
  - `middlewares/upload.ts` is the multer write side, and `uploads.ts` is the read-side normalisation for controllers.
  - `sse.ts` has shared Server-Sent Events plumbing: admission caps, headers, a fail-closed permission recheck and teardown.
- **Outbound helpers**: `read-capped-body.ts` reads third-party responses with a byte cap. `frontend-link.ts` builds links into the paired frontend from an already-resolved template.

## How it connects

- **Config:** `config.ts` follows the `defineConfig` pattern of `src/infrastructure/config/`. Other modules, including `src/app/` and `src/modules/*`, consume its slices.
- **Persistence:** `preconditions.ts` opens the precondition scope that `src/infrastructure/persistence/versioning.ts` checks, and it knows nothing about row shape. `errors.ts` maps persistence failures to HTTP responses. `idempotency-model.ts` and the rate-limit store follow the same exception: infrastructure owns collections that belong to no domain.
- **Adapters:** `cache.ts` stores its envelope through `src/infrastructure/adapters/` cache, which only stores opaque bytes. The rate-limit store uses the separate `limits` Redis.
- **Observability:** the request logger and the antibot and rate-limit refusal logs feed the log stream.
- **Kernel:** `kernel/cookies` decides which cookie is the refresh token, and `cookies.ts` only reads a named one.
- **Modules:** `src/modules/*` controllers and routes use the helpers and middlewares here. Modules own their rate-limit budgets (built through the factory here), their frontend link kinds and templates, and their SSE stream contents. `src/app/` mounts the global middleware.
- **i18n:** `locale.ts` and `validation-messages.ts` bind the request locale for `@infrastructure/i18n`'s `t`.
- **Tooling:** `scripts/audit/` and `scripts/docs/` sit in the dependency graph. The controller helpers are written so the `controller-chain-must-catch` rule can find their `.catch()` call in the AST.

## Where to start

- `request.ts` and `response.ts`: the input-binding and output-serialising contract that every controller uses.
- `controller.ts`: the small handler helpers, with the reasoning for why they are not a wrapper.

For the middleware stack, read `middlewares/rate-limit.ts` or `middlewares/idempotency.ts` as a representative example.

## Connected modules
```mermaid
flowchart LR
    m_src_infrastructure_http["src/infrastructure/http/"]
    m_scripts_audit["scripts/audit/<br/>27 files"]
    m_scripts_docs["scripts/docs/<br/>20 files"]
    m_src_app["src/app/<br/>17 files"]
    m_src_infrastructure["src/infrastructure/<br/>37 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules["src/modules/<br/>15 files"]
    m_src_modules_access["src/modules/access/<br/>18 files"]
    m_src_modules_account["src/modules/account/<br/>70 files"]
    m_src_modules_account_controllers["src/modules/account/controllers/<br/>44 files"]
    m_src_modules_account_services["src/modules/account/services/<br/>38 files"]
    m_src_modules_account_session["src/modules/account/session/<br/>20 files"]
    m_src_infrastructure_http --- m_scripts_audit
    m_src_infrastructure_http --- m_scripts_docs
    m_src_infrastructure_http --- m_src_app
    m_src_infrastructure_http --- m_src_infrastructure
    m_src_infrastructure_http --- m_src_infrastructure_adapters
    m_src_infrastructure_http --- m_src_infrastructure_config
    m_src_infrastructure_http --- m_src_infrastructure_observability
    m_src_infrastructure_http --- m_src_infrastructure_persistence
    m_src_infrastructure_http --- m_src_kernel
    m_src_infrastructure_http --- m_src_modules
    m_src_infrastructure_http --- m_src_modules_access
    m_src_infrastructure_http --- m_src_modules_account
    m_src_infrastructure_http --- m_src_modules_account_controllers
    m_src_infrastructure_http --- m_src_modules_account_services
    m_src_infrastructure_http --- m_src_modules_account_session
    style m_src_infrastructure_http stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts_audit|scripts/audit/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules|src/modules/]] · [[boilerplate-node-backend_src_modules_access|src/modules/access/]] · [[boilerplate-node-backend_src_modules_account|src/modules/account/]] · [[boilerplate-node-backend_src_modules_account_controllers|src/modules/account/controllers/]] · [[boilerplate-node-backend_src_modules_account_services|src/modules/account/services/]] · … and 11 more

## Files
- `src/infrastructure/http/config.ts` — Declares the HTTP layer's environment-driven configuration as typed, validated config slices built with `defineConfig`. It covers this deployment's own URLs and CORS origins, the rate limiter's window and Redis store, upload limits, the response cache's bounds, the idempotency ledger's retention, and SSE stream caps. It also provides a factory that turns rate-limit budgets into a config slice.
- `src/infrastructure/http/controller.ts` — Holds the small helpers that every Express controller repeats: naming the handler, rejecting a refused service result, catching errors, and validating the request body. They are plain helpers rather than a `defineController()` wrapper. A wrapper would add a stack frame, push the service result through a generic, and hide the `.catch()` call that the `controller-chain-must-catch` rule looks for in the AST.
- `src/infrastructure/http/cookies.ts` — Provides a single helper for reading one named cookie off an incoming Express request. It is generic transport plumbing: deciding which cookie counts as a credential is left to the caller (`@kernel/cookies` names the refresh token).
- `src/infrastructure/http/errors.ts` — The single place where a database or infrastructure failure (Mongo, Mongoose, unreachable Redis) is mapped to an HTTP status and response, so every model answers duplicate keys, bad ObjectIds and outages the same way. It deliberately has no "throw with a status from anywhere" facility. Middleware that already holds the `Response` calls `rejectResponse` directly instead.
- `src/infrastructure/http/frontend-link.ts` — Turns a path template plus parameters into a link into the paired frontend, using the frontend's origin and the caller's locale. It sits in infrastructure and builds URLs only. It doesn't know which links exist. Each module that sends a link owns its own link kinds, `NODE_FRONTEND_LINK_*` env vars and default templates, and passes in a template that is already resolved.
- `src/infrastructure/http/ids.ts` — Gives a malformed id one answer per position in a request. A malformed id in the URL path gets a 404, the same as a well-formed unknown id. A malformed id in a body field or query filter gets a 422 `VALIDATION_ERROR` that names the field. Well-formed ids are returned in their stored, lower-case spelling. "Malformed" means not this backend's own id, which is 24 hex characters. The contract's shared `Id` is looser, so a value can pass the schema and still be rejected here.
- `src/infrastructure/http/middlewares/antibot-log.ts` — Provides the single log line and single HTTP-refusal shape shared by every anti-automation rung. A `rung` field distinguishes rate-limit, email-policy, and human-challenge refusals in one log stream, so each rung doesn't write its own message format.
- `src/infrastructure/http/middlewares/cache.ts` — HTTP response caching for the Express API. It defines the stored response envelope, the TTL policy and the per-entry size gate. These live here and not in `adapters/cache.ts` because that adapter only stores opaque bytes under a key, and this file is the only consumer of the envelope, TTL clamp and size limit. Entries support refresh-ahead: a soft `staleAt` expiry comes before Redis' own TTL, which is `ttl + grace`.
- `src/infrastructure/http/middlewares/connection-close.ts` — Express middleware that makes every response carry `Connection: close` while the server is draining for shutdown. Node keeps a connection alive on a response already in flight when `server.close()` runs, so a pooled client (e.g. a load balancer's upstream pool) could send its next request down a socket that is about to be cut. `Connection: close` makes the client open a fresh connection, which a load balancer can route to another copy.
- `src/infrastructure/http/middlewares/content-type.ts` — The 415 guard. A write request whose body is in a media type the operation does not declare is refused with `415 Unsupported Media Type`. Without it, the JSON body parser only parses the types it is told to, so any other body arrives as `{}`, and an all-optional PATCH schema would accept that `{}` and return a 200 that changed nothing.
- `src/infrastructure/http/middlewares/human-challenge.ts` — Express middleware that gates `signup`, `reset` and `contact` behind a human-challenge (antibot) provider. When a provider is selected, the caller must send a token the provider vouches for. With the default `none` provider, the gate does one registry lookup and calls `next()`, with no header parsing and no network call.
- `src/infrastructure/http/middlewares/idempotency-model.ts` — Defines the Mongoose schema and model for the idempotency ledger. It holds one document per `(key, caller)`, recording a retried write's fingerprint and, once the handler has answered, its outcome. The read/write flow built on it lives in `idempotency.ts`. The file is infrastructure-owned rather than module-owned, because the collection belongs to no domain. `rate-limit.ts`'s store is under the same exception.
- `src/infrastructure/http/middlewares/idempotency.ts` — Express middleware implementing `Idempotency-Key` support so retried writes are safe. It is mounted per route (never globally). Most routes treat the header as optional. Do-not-retry routes (a repeat would move money or stock twice) use `requireIdempotencyKey`, which refuses a missing key with 400. The ledger is stored in Mongo rather than Redis, because the Redis cache runs with `allkeys-lru` and could evict a live record, which would silently allow a duplicate write.
- `src/infrastructure/http/middlewares/json-depth.ts` — Guards against deeply nested JSON request bodies. The JSON body parser only caps bytes, so a small body like `[[[…]]]` can be tens of thousands of levels deep and parse fine, then crash the first recursive walker (idempotency fingerprint, cache key, Zod schema) with a `RangeError` and a repeatable 500. This middleware sits right after the parser and returns a 400 for any body nested deeper than `MAX_JSON_DEPTH`, so every downstream walker is protected.
- `src/infrastructure/http/middlewares/json-object.ts` — Express middleware that rejects parsed JSON request bodies that are not plain objects. The body parser runs non-strict, so scalars, `null` and arrays can parse successfully. The body readers would turn those into `{}`, which would make a scalar PATCH a silent 200 no-op and a scalar search an unfiltered list. This guard returns a 422 instead.
- `src/infrastructure/http/middlewares/locale.ts` — Express middleware that negotiates the request's language once, before routing. It exposes the result explicitly (`request.locale`, `request.t`) and ambiently through AsyncLocalStorage, so services, repositories and Zod thunks that import `t` from `@infrastructure/i18n` get the same binding. It also sets `Content-Language` and `Vary: Accept-Language` on responses, except for language-neutral reads (see Notes).
- `src/infrastructure/http/middlewares/method-not-allowed.ts` — Express middlewares that handle HTTP method mismatches against the generated contract path table. `methodNotAllowed` answers 405 with an `Allow` header (RFC 9110 §15.5.6) for a known path asked with an unsupported method, instead of the catch-all 404. `answerOptions` answers every `OPTIONS` request with 204 and `Allow`.
- `src/infrastructure/http/middlewares/origin.ts` — An Express middleware that guards endpoints authenticated by a cookie alone (refresh, logout, the SSE stream) against cross-site request forgery. It rejects any request whose `Origin` header names an origin outside the frontend allowlist. CORS only stops a foreign page from reading the response. This check stops the request from taking effect at all.
- `src/infrastructure/http/middlewares/rate-limit-store.ts` — Provides the counter stores used by the rate limiters. `express-rate-limit`'s default store is an in-process `Map`, so with several processes the effective budget becomes `budget × processes`. This module backs counters with the separate `limits` Redis instance, which gives one shared budget across processes and instances. Being a separate instance from the response cache, a flood of cache keys can't evict a counter. When Redis is unavailable, it falls back to in-process memory counters.
- `src/infrastructure/http/middlewares/rate-limit.ts` — Holds the shared rate-limiting machinery and the three budgets that no single module owns: the global burst brake, the api-key budget and the image-upload budget. It also exposes the factory that every module's own `rate-limits.ts` budget is built through. Refusals use the shared error envelope instead of express-rate-limit's plain-text body.
- `src/infrastructure/http/middlewares/request-logger.ts` — Express access-log middleware that writes one log entry per request, recording who made it and from where. It times each request with `process.hrtime.bigint()` for sub-millisecond precision. It sets the log severity from the response status, so server errors are as visible as the failures they report.
- `src/infrastructure/http/middlewares/route-flag.ts` — Provides an Express middleware factory that turns a route-level detail in the URL (for example a `/hard` path suffix) into a route param. The controller's `readInput` can then read it like any other param. This lets two spellings of one operation (`DELETE /notes/:id/hard` and `DELETE /notes/:id?hardDelete=true`) share a single controller entry point.
- `src/infrastructure/http/middlewares/store-breaker.ts` — A hand-rolled circuit breaker for the single shared Redis behind every rate-limit budget. Without it, a dead Redis costs every request its full connect timeout (1 s) before the store error, on every budget, for the whole outage. It is written by hand because breaker libraries wrap a function call, whereas `express-rate-limit`'s `Store` is a four-method interface whose breaker state must be shared across all of them. Background is in `docs/understand/security.md#when-the-limits-redis-is-down`.
- `src/infrastructure/http/middlewares/upload.ts` — Multer-based file upload middleware for Express. It defines where uploads are staged, what they are renamed to, which declared MIME types are accepted, and the size and part limits. It also wraps multer so the request's locale survives the multipart parse and upload errors are answered correctly. The resulting `upload` middleware is attached per route. The read side (`readUploadedImage`) lives in `../uploads`, not here.
- `src/infrastructure/http/origins.ts` — Single source of truth for which browser origins may call this API with credentials. The CORS middleware and the origin guard both use it, so a request that CORS would refuse in the browser can't still act on the server.
- `src/infrastructure/http/preconditions.ts` — The HTTP half of conditional writes (RFC 9110 §13.1.1). It reads `If-Match` from a write request, opens the precondition scope that the repository checks, and sets the `ETag` on responses. The version value and the actual check live in `src/infrastructure/persistence/versioning.ts`. This file knows nothing about row shape.
- `src/infrastructure/http/read-capped-body.ts` — Reads responses from third-party services without trusting their size. `response.json()` and `response.text()` buffer whatever arrives, so a compromised, misconfigured or redirected provider could make the process hold gigabytes before parsing. The helpers here stop reading once a byte cap is exceeded. They are meant to be used beside `redirect: 'error'`.
- `src/infrastructure/http/request.ts` — Multi-source input binding for Express routes. A value can arrive as a route param, a query string or a JSON/multipart body field. One controller can therefore serve an operation and its aliases, such as `GET /notes?text=x` and `POST /notes/search {text}`. The file owns the binding rules behind a single entry point, `readInput`, so controllers don't re-assemble them.
- `src/infrastructure/http/response.ts` — Response serialisers for the HTTP layer. A success goes on the wire as the resource itself, a list as an object, or a 204 with no body. A failure goes out as RFC 9457 problem details (`application/problem+json`) whose `errors` extension carries machine codes. Internally both outcomes share one `ServiceResult` union discriminated on `success`. Only the serialisers in this file write to the wire.
- `src/infrastructure/http/schemas.ts` — Holds the zod schemas for the few contract scalars that more than one endpoint accepts: pagination, the hard-delete switch, booleans, trimmed text, and well-formed locales. `readInput` decodes a transport but does not validate, so these are written once here instead of being re-derived in each controller. Bounds are declared locally. `tests/cross-cutting/contract-scalars.test.ts` checks that they match the orval-generated constants.
- `src/infrastructure/http/sse.ts` — Shared plumbing for every Server-Sent Events stream: admission caps, response headers, a periodic permission recheck that fails closed, and teardown. What each stream writes (frames, heartbeat) and its own connection registry stay with the module that owns the stream.
- `src/infrastructure/http/uploads.ts` — Read-side helpers for file uploads. The write side (where files land and how they are named) lives in `middlewares/upload`. This module normalizes what multer and the upload middleware left on the Express request, so write controllers can persist image fields and clean up if the write fails.
- `src/infrastructure/http/validation-messages.ts` — Provides localized validation messages by installing a global Zod error map. Generated schemas (`@api/schemas.zod`) carry no messages, so this file translates every Zod issue into the caller's language at parse time, using the request-scoped `t`. No codegen changes are needed.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
