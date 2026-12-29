---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/infrastructure/http/
files: 33
updated: 2026-12-29T05:32:30.969587+00:00
---

# src/infrastructure/http/

## Purpose

`src/infrastructure/http/` is the shared HTTP transport layer for the Express API. It holds what every controller and route needs but no single domain module should own. That covers reading and validating input, serialising responses and errors, mapping infrastructure failures to statuses, and the guard middlewares (rate limits, CSRF origin checks, idempotency, content-type and body-shape checks). It also holds the shared plumbing for uploads, SSE streams, caching and conditional writes. It builds URLs and contains no domain logic.

## Key parts

- **Input and output helpers** (`request.ts`, `response.ts`, `controller.ts`, `schemas.ts`, `ids.ts`, `validation-messages.ts`)
  - `readInput` binds a value from route params, query or body.
  - `response.ts` writes success bodies and RFC 9457 problem details from a `ServiceResult`.
  - `controller.ts` has plain helpers for the repeated controller steps. It is deliberately not a wrapper, so the `controller-chain-must-catch` rule can still see the `.catch()`.
  - `schemas.ts` holds shared Zod scalars (pagination and similar).
  - `ids.ts` answers a malformed id with a 404 in the path and a 422 in a body or query.
  - `validation-messages.ts` installs a localized global Zod error map.
- **Error mapping** (`errors.ts`): the one place Mongo, Mongoose and Redis failures become HTTP statuses.
- **Request-hardening middlewares** (`middlewares/`)
  - Body checks: `json-depth`, `json-object`, `content-type` (415).
  - Routing answers: `method-not-allowed` (405 and `OPTIONS`).
  - CSRF and origins: `origin`, backed by `origins.ts`.
  - Anti-bot: `human-challenge` and `antibot-log`.
- **Rate limiting** (`middlewares/rate-limit*.ts`, `store-breaker.ts`)
  - `rate-limit.ts` holds the global, api-key and upload budgets, plus the factory modules use for their own budgets.
  - `rate-limit-store.ts` backs the counters with a dedicated `limits` Redis.
  - `store-breaker.ts` is a hand-rolled circuit breaker around that Redis.
- **Write safety** (`middlewares/idempotency*.ts`, `preconditions.ts`)
  - `Idempotency-Key` records are kept in Mongo, because the Redis cache can evict entries.
  - `If-Match` and `ETag` handling is the HTTP half of conditional writes.
- **Request context and lifecycle** (`locale.ts`, `request-logger.ts`, `connection-close.ts`, `route-flag.ts`)
  - `locale.ts` negotiates the language once and exposes it per request and through AsyncLocalStorage.
  - `request-logger.ts` is the access log.
  - `connection-close.ts` sends `Connection: close` while the server drains.
  - `route-flag.ts` turns a URL suffix such as `/hard` into a route param.
- **Caching** (`middlewares/cache.ts`): the cached-response envelope, TTL policy and size gate.
- **Uploads** (`middlewares/upload.ts` for the multer write side, `uploads.ts` for the read side and claim/cleanup).
- **Streaming and outbound calls** (`sse.ts`, `read-capped-body.ts`)
  - `sse.ts` handles admission caps, headers, permission rechecks and teardown for SSE streams.
  - `read-capped-body.ts` reads third-party responses up to a byte cap.
- **Small utilities** (`cookies.ts`, `frontend-link.ts`)
  - `cookies.ts` reads one named cookie from a request.
  - `frontend-link.ts` fills a path template into a frontend link.
- **Configuration** (`config.ts`): typed, environment-driven config slices for this layer, built with `defineConfig`. They cover the rate limiter and its Redis, upload limits, cache bounds, idempotency retention and SSE caps.

## How it connects

- **`src/infrastructure/persistence/`**: `preconditions.ts` opens the precondition scope that `persistence/versioning.ts` checks, and the idempotency ledger is a Mongoose model. `errors.ts` maps Mongo/Mongoose failures.
- **`src/infrastructure/i18n/`**: `locale.ts` and `validation-messages.ts` supply the request-scoped `t` that services, repositories and Zod messages import from `@infrastructure/i18n`.
- **`src/infrastructure/config/`**: `config.ts` declares its slices with `defineConfig`.
- **`src/infrastructure/adapters/`**: the cache adapter only stores opaque bytes. The envelope, TTL and size rules in `middlewares/cache.ts` sit on top of it.
- **`src/kernel/`**: `@kernel/cookies` names the refresh-token cookie that `cookies.ts` reads.
- **`src/modules/notes/`** (controllers and services) and **`src/modules/admin-key/`**: these modules use the controller, input and response helpers. Modules also use the rate-limit factory for their own budgets and own their own frontend link kinds.
- **`src/infrastructure/observability/`, `security/`, `runtime/`, `surfaces/`, `src/app/`**: they sit alongside this module in the dependency graph. The inputs here don't describe the specific relationships, so only the ones above are documented.

## Where to start

- `request.ts` and `response.ts`: they show how input enters and results leave every controller, and the `ServiceResult` shape the rest of the layer builds on.
- `controller.ts`: it shows how the helpers combine into a controller. Read `middlewares/rate-limit.ts` next if you are working on route protection.

## Connected modules
```mermaid
flowchart LR
    m_src_infrastructure_http["src/infrastructure/http/"]
    m_scripts_docs["scripts/docs/<br/>20 files"]
    m_src["src/<br/>10 files"]
    m_src_app["src/app/<br/>17 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_i18n["src/infrastructure/i18n/<br/>8 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_src_infrastructure_security["src/infrastructure/security/<br/>7 files"]
    m_src_infrastructure_surfaces["src/infrastructure/surfaces/<br/>6 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_admin_key["src/modules/admin-key/<br/>6 files"]
    m_src_modules_notes["src/modules/notes/<br/>29 files"]
    m_src_modules_notes_controllers["src/modules/notes/controllers/<br/>7 files"]
    m_src_infrastructure_http --- m_scripts_docs
    m_src_infrastructure_http --- m_src
    m_src_infrastructure_http --- m_src_app
    m_src_infrastructure_http --- m_src_infrastructure_adapters
    m_src_infrastructure_http --- m_src_infrastructure_config
    m_src_infrastructure_http --- m_src_infrastructure_i18n
    m_src_infrastructure_http --- m_src_infrastructure_observability
    m_src_infrastructure_http --- m_src_infrastructure_persistence
    m_src_infrastructure_http --- m_src_infrastructure_runtime
    m_src_infrastructure_http --- m_src_infrastructure_security
    m_src_infrastructure_http --- m_src_infrastructure_surfaces
    m_src_infrastructure_http --- m_src_kernel
    m_src_infrastructure_http --- m_src_modules_admin_key
    m_src_infrastructure_http --- m_src_modules_notes
    m_src_infrastructure_http --- m_src_modules_notes_controllers
    style m_src_infrastructure_http stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_src|src/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_i18n|src/infrastructure/i18n/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_infrastructure_runtime|src/infrastructure/runtime/]] · [[boilerplate-node-backend_src_infrastructure_security|src/infrastructure/security/]] · [[boilerplate-node-backend_src_infrastructure_surfaces|src/infrastructure/surfaces/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_admin-key|src/modules/admin-key/]] · [[boilerplate-node-backend_src_modules_notes|src/modules/notes/]] · … and 3 more

## Files
- `src/infrastructure/http/config.ts` — Declares the HTTP layer's environment-driven configuration as typed, validated config slices built with `defineConfig`. It covers the deployment's own addresses, the rate limiter's window and Redis store, upload limits, the response cache's bounds, the idempotency ledger's retention, SSE stream caps, and a factory for per-budget rate-limit slices.
- `src/infrastructure/http/controller.ts` — Shared helpers for the steps every Express controller repeats: read input, validate it, call one service method, branch on the result, and catch errors. They are plain helpers and not a `defineController()` wrapper. A wrapper would add a stack frame, push the service result through a generic, and hide the `.catch()` call that the `controller-chain-must-catch` rule looks for in the AST.
- `src/infrastructure/http/cookies.ts` — Provides a single helper for reading one named cookie from an incoming Express request. It is generic transport plumbing: deciding which cookie counts as a credential is left to callers (`@kernel/cookies` names the refresh token).
- `src/infrastructure/http/errors.ts` — The single place where database and infrastructure failures (Mongo, Mongoose, unreachable Redis) are mapped to an HTTP status. Every model and controller therefore answers a duplicate key, a bad ObjectId, or an outage the same way. It deliberately has no "throw with a status from anywhere" facility. A middleware that already holds the `Response` calls `rejectResponse` directly instead.
- `src/infrastructure/http/frontend-link.ts` — Turns a path template plus parameters into a link into the paired frontend: the frontend's origin, a served locale segment, and the filled-in path. Infrastructure only builds URLs here; it does not know which links exist. Each module that sends links owns its own link kinds, `NODE_FRONTEND_LINK_*` env vars and default templates, and passes in an already-resolved template.
- `src/infrastructure/http/ids.ts` — Gives a malformed id one answer per position in a request. An id in the URL path is refused with a 404, the same as an unknown id. An id in a body field or query filter is refused with a 422 `VALIDATION_ERROR` that names the field. A well-formed id is always returned in its lower-case stored spelling. "Malformed" means not this backend's own id (24 hex characters). The contract's shared `Id` schema is looser, so a value can pass it and still be rejected here.
- `src/infrastructure/http/middlewares/antibot-log.ts` — Provides the single shared log line and the single HTTP-refusal shape used by every anti-automation rung. A `rung` field distinguishes a rate-limit refusal from an email-policy or human-challenge one in the same log stream, so each module doesn't write its own message format.
- `src/infrastructure/http/middlewares/cache.ts` — HTTP response caching for the Express API. It defines the cached-response envelope, the TTL policy (including a development clamp) and a per-entry size gate. These live here rather than in `adapters/cache.ts` because the adapter only stores opaque bytes under a key. Only response caching needs the envelope, TTL and size rules.
- `src/infrastructure/http/middlewares/connection-close.ts` — Express middleware that makes every response carry `Connection: close` while the server is draining for shutdown. Node keeps a connection alive on a response already in flight when `server.close()` runs, so a pooled client (e.g. a load balancer's upstream pool) could send its next request down a socket that is about to be cut. `Connection: close` makes the client open a fresh connection, which a load balancer can route to another copy.
- `src/infrastructure/http/middlewares/content-type.ts` — Implements the 415 guard: an Express middleware that refuses a write request whose body is in a media type the operation does not declare. It exists because the JSON body parser only parses the types it is told to. Any other body arrives as `{}`, and an all-optional PATCH schema would accept that as a 200 that changed nothing. The honest answer is 415 Unsupported Media Type (RFC 9110 §15.5.16).
- `src/infrastructure/http/middlewares/human-challenge.ts` — Express middleware that gates `signup`, `reset` and `contact` routes when a human-challenge (antibot) provider is selected. The caller must send a token the provider vouches for. With the default `none` provider, the gate does only a registry lookup and calls `next()`, with no header parsing and no network call.
- `src/infrastructure/http/middlewares/idempotency-model.ts` — Defines the Mongoose schema and model for the idempotency ledger. It stores one document per `(key, caller)` pair. Each document holds a retried write's fingerprint and, once the guarded handler has answered, that response. The read/write flow lives in `idempotency.ts`. The file is infrastructure-owned instead of belonging to a module, because the collection belongs to no domain. The same exception applies to `rate-limit.ts`'s store.
- `src/infrastructure/http/middlewares/idempotency.ts` — Express middleware implementing `Idempotency-Key` handling so retried writes are safe. It is mounted per route (never globally). On most routes the header is optional, so callers who omit it get no protection. "Do-not-retry" routes (repeats would move money or stock twice) use `requireIdempotencyKey`, which refuses a missing key with 400. Records live in Mongo rather than Redis, because the Redis cache runs with `allkeys-lru` and could evict a live record, which would cause a silent duplicate write.
- `src/infrastructure/http/middlewares/json-depth.ts` — Guards against deeply nested JSON request bodies. The JSON body parser only caps bytes, so a small body like `[[[…]]]` can be tens of thousands of levels deep and parse fine, then crash the first recursive walker (idempotency fingerprint, cache key, Zod schema) with a `RangeError` and a repeatable 500. This middleware sits right after the parser and returns a 400 for any body nested deeper than `MAX_JSON_DEPTH`, so every downstream walker is protected.
- `src/infrastructure/http/middlewares/json-object.ts` — Express middleware that rejects parsed JSON request bodies that are not plain objects. The body parser runs non-strict, so scalars, `null` and arrays can parse successfully. The body readers would turn those into `{}`, which would make a scalar PATCH a silent 200 no-op and a scalar search an unfiltered list. This guard returns a 422 instead.
- `src/infrastructure/http/middlewares/locale.ts` — Express middleware that negotiates the request's language from `Accept-Language` once, before routing, and exposes the result both explicitly (`request.locale`, `request.t`) and ambiently via AsyncLocalStorage, so services, repositories and Zod thunks can import `t` from `@infrastructure/i18n` without holding the request. It also sets `Content-Language` and `Vary: Accept-Language` on responses, except for language-neutral reads.
- `src/infrastructure/http/middlewares/method-not-allowed.ts` — Express middlewares that handle the "known path, wrong method" case. `methodNotAllowed` answers 405 with an `Allow` header (RFC 9110 §15.5.6) instead of the catch-all 404. `answerOptions` answers every `OPTIONS` request with the methods a path accepts. Both compute `Allow` from the generated path table.
- `src/infrastructure/http/middlewares/origin.ts` — An Express middleware that guards endpoints authenticated only by a cookie (refresh, logout, and the SSE stream) against CSRF. If a request carries an `Origin` header naming an origin that isn't on the allowlist, it is refused with 403 and an audit record is written. CORS only stops a foreign page from reading the response. This middleware stops the request from acting at all.
- `src/infrastructure/http/middlewares/rate-limit-store.ts` — Builds the counter stores used by the rate limiters. `express-rate-limit`'s default store is an in-process `Map`, so each process has its own budget, and the effective budget becomes `budget × processes`. This file backs the counters with a dedicated `limits` Redis, which gives one shared budget across processes and instances. That Redis is a separate instance from the response cache, so a flood of cache keys can't evict a counter. Nothing refuses to boot without it. Setting it is left to the operator.
- `src/infrastructure/http/middlewares/rate-limit.ts` — Holds the shared rate-limiting machinery for the HTTP layer and the three budgets that no single module owns: the global burst brake (`rateLimiter`), the api-key budget (`apiKeyLimiter`, keyed by credential), and the image-upload budget (`uploadLimiter`, shared by every module that accepts image uploads). It also exposes the factory that module-owned budgets use, so all limiters are built, counted, and refused the same way. It is backed by a Redis-or-memory store that falls back to in-memory counting on a store error. It answers through the shared error envelope rather than express-rate-limit's plain-text body.
- `src/infrastructure/http/middlewares/request-logger.ts` — Express access-log middleware that emits one log entry per request. The entry records who made the request and from where, and how long the response took. Its severity comes from the response status code, so server errors are logged as loudly as they should be.
- `src/infrastructure/http/middlewares/route-flag.ts` — Express middleware factory that turns a route-level detail spelled in the URL (e.g. a `/hard` path suffix) into a route param. `readInput` can then read it like any other param, so two spellings of one operation (`DELETE /notes/:id/hard` and `DELETE /notes/:id?hardDelete=true`) share one controller entry point.
- `src/infrastructure/http/middlewares/store-breaker.ts` — A hand-rolled circuit breaker for the single shared Redis behind all rate-limit budgets. Without it, a dead Redis makes every request wait the full connect timeout (1 s) before the store error, on every budget, for the whole outage. It is written by hand because breaker libraries wrap a function call, while `express-rate-limit`'s `Store` is a four-method interface that needs one state shared across all of its methods. Background is in `docs/understand/security.md#when-the-limits-redis-is-down`.
- `src/infrastructure/http/middlewares/upload.ts` — Configures multer-based `multipart/form-data` handling for image uploads. It defines where uploads are staged, how stored files are named, which declared MIME types are accepted, and the size and part limits. The result is attached per-route as middleware. Reading back an uploaded image is done by `readUploadedImage` in `../uploads`, not here.
- `src/infrastructure/http/origins.ts` — Single source of truth for which browser origins may call this API with credentials. The CORS middleware and the origin guard both use it, so a request that CORS would refuse in the browser can't still act on the server.
- `src/infrastructure/http/preconditions.ts` — The HTTP half of conditional writes (RFC 9110 §13.1.1). It reads `If-Match` off a write request, opens the precondition scope that the repository checks, and sets the `ETag` (and `Content-Location` for writes) on the response. The version itself and the check live in `src/infrastructure/persistence/versioning.ts`. This file knows nothing about row shape.
- `src/infrastructure/http/read-capped-body.ts` — Reads responses from third-party services without trusting their size. `response.json()` and `response.text()` buffer whatever arrives, so a compromised, misconfigured or redirected provider could make the process hold gigabytes before parsing. These helpers stop reading once a byte cap is exceeded. The module doc says they are used wherever the app calls out and reads the answer (OAuth providers, the breached-password range lookup, the antibot siteverify, PostHog person deletion), always alongside `redirect: 'error'`.
- `src/infrastructure/http/request.ts` — Multi-source input binding for Express routes. A value can arrive as a route param, a query string or a JSON/multipart body field, and one controller can serve an operation and its aliases (`GET /notes?text=x` and `POST /notes/search {text}`). This file owns the binding and decoding rules behind one entry point, `readInput`, so controllers don't re-assemble them.
- `src/infrastructure/http/response.ts` — Response serialisers for the HTTP layer. A success goes on the wire as the resource itself, a list as an object, or 204 with no body. A failure goes out as RFC 9457 problem details (`application/problem+json`), with an `errors` extension carrying machine codes. Internally, both outcomes are one `ServiceResult` union discriminated on `success`. Only the serialisers in this file write anything to the wire.
- `src/infrastructure/http/schemas.ts` — Holds the Zod schemas for contract scalars that more than one endpoint accepts, such as pagination, the delete switch, booleans and locales. They are written once here instead of being re-derived in each controller. `readInput` decodes a transport but does not validate, so these schemas do the validating. The bounds are declared locally, not imported from the orval-generated client. `tests/cross-cutting/contract-scalars.test.ts` checks that they match the generated constants.
- `src/infrastructure/http/sse.ts` — Shared plumbing for every Server-Sent Events stream: it admits or refuses the open (per-process and per-account caps), sends the SSE headers, rechecks the caller's permission on a timer, and tears the stream down. What each stream writes (frames, heartbeat) and its connection registry stay with the module that owns the stream.
- `src/infrastructure/http/uploads.ts` — Read-side helpers for file uploads. After the upload middleware (the write side, in `middlewares/upload`) has run multer and recorded what it stored, this module turns the request state into the image fields a write controller persists. It also provides the claim/cleanup protocol that decides whether an upload survives the request.
- `src/infrastructure/http/validation-messages.ts` — Provides localized validation messages for Zod. It installs a global Zod error map, so generated schemas (`@api/schemas.zod`) get translated copy without carrying messages themselves and without changes to codegen. The map runs at parse time and reads the request-scoped `t`, so each message comes out in the caller's language.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
