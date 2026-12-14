---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: src/infrastructure/http/
files: 33
updated: 2026-12-14T09:39:59.959489+00:00
---

# src/infrastructure/http/

## Purpose

`src/infrastructure/http/` is the shared HTTP layer for the Express API. It holds the transport plumbing that every module's controllers and routes rely on. That covers reading and validating input, serialising success and RFC 9457 problem-details responses, and mapping database and infrastructure failures to HTTP statuses. It also holds the cross-cutting middleware for rate limiting, idempotency, caching, CSRF/origin checks, body guards, locale negotiation and logging. Domain-specific behaviour stays in the modules. Here, each module only supplies its own link kinds, rate-limit budgets and SSE stream contents.

## Key parts

- **Config and origins**: `config.ts` declares the environment-driven config slices (own addresses, rate-limit store, upload limits, cache bounds, idempotency retention, SSE caps) and a factory that turns rate-limit budgets into a slice. `origins.ts` is the single allowlist of browser origins that may call the API with credentials.
- **Controller toolkit**: `controller.ts` (plain helpers for read, validate, call service, branch, catch), `request.ts` (`readInput`, which binds route params, query and body fields), `schemas.ts` (shared Zod scalars such as pagination and delete mode), `ids.ts` (one answer per position for malformed ids: 404 in a path, 422 in a body or query), `cookies.ts`, `validation-messages.ts` (a global Zod error map that localises messages).
- **Responses and errors**: `response.ts` holds the only serialisers that write to the wire. `errors.ts` maps Mongo, Mongoose and Redis failures to statuses and provides helpers to log and send them. `preconditions.ts` is the HTTP half of conditional writes (`If-Match`, `ETag`, `Content-Location`).
- **Request guards** (`middlewares/`):
  - `content-type.ts` (415), `json-depth.ts` and `json-object.ts` (400 and 422 on bad JSON bodies).
  - `origin.ts` (CSRF guard for cookie-only endpoints).
  - `method-not-allowed.ts` (405 and `OPTIONS`, with `Allow` computed from the generated path table).
  - `route-flag.ts` (turns URL spellings into route params).
  - `locale.ts` (`Accept-Language` negotiation, request-scoped and ambient `t`).
- **Rate limiting and anti-automation**:
  - `rate-limit.ts` holds `buildRateLimiter` and the global, api-key and image-upload budgets.
  - `rate-limit-store.ts` backs counters with the `limits` Redis, falling back to an in-process `MemoryStore`.
  - `store-breaker.ts` is a circuit breaker so a dead Redis doesn't add a 1 s wait to every request.
  - `human-challenge.ts` gates signup, reset and contact when an antibot provider is selected.
  - `antibot-log.ts` is the shared log line and refusal shape for the anti-automation rungs.
- **Idempotency and caching**: `idempotency.ts` and `idempotency-model.ts` implement `Idempotency-Key` handling with a Mongo ledger, deliberately not Redis, because Redis runs with `allkeys-lru`. `cache.ts` holds the response-cache envelope, TTL policy and size gate.
- **Uploads, SSE and outbound calls**: `middlewares/upload.ts` is the multer write side and `uploads.ts` the read side. `sse.ts` is the shared plumbing for opening streams, enforcing caps, re-checking authorisation and tearing down. `read-capped-body.ts` reads third-party responses with a byte cap. `frontend-link.ts` builds links into the paired frontend from a template that the caller supplies.
- **Lifecycle and observability**: `request-logger.ts` writes one access-log entry per request, with severity chosen from the status code. `connection-close.ts` sets `Connection: close` while the server drains for shutdown.

## How it connects

- **`src/infrastructure/adapters/`**: the cache middleware sits on top of the byte-only cache adapter, and the rate-limit store depends on the `limits` Redis.
- **`src/infrastructure/persistence/`**: `preconditions.ts` opens the scope that the repository checks in `persistence/versioning.ts`. `idempotency-model.ts` is an infrastructure-owned Mongoose model.
- **`src/infrastructure/config/`**: `config.ts` declares its slices with `defineConfig`.
- **`src/infrastructure/observability/` and `runtime/`**: the middleware here emits logs, audit records and metrics. The shutdown-draining behaviour (`connection-close.ts`, SSE teardown) relates to the runtime's server lifecycle.
- **`src/kernel/`**: shared names such as the refresh-token cookie (`@kernel/cookies`) are owned there. This module only provides the generic cookie reader.
- **`src/modules/notes/`**: domain modules use these helpers in their controllers and build their budgets through `buildRateLimiter`. The route-flag example (`/notes/:id/hard`) comes from this use.
- **`src/app/`**: the app wiring mounts this middleware and uses the generated path table.
- **`scripts/docs/`, `scenarios/`**: these sit in the dependency graph. The code gives no details of how they use this module.

## Where to start

- `request.ts` and `controller.ts`: together they show the standard controller flow of `readInput`, validate, call one service method, branch, catch.
- `response.ts`: it shows how every outcome, success or failure, reaches the wire.

## Connected modules
```mermaid
flowchart LR
    m_src_infrastructure_http["src/infrastructure/http/"]
    m_scenarios["scenarios/<br/>29 files"]
    m_scripts_docs["scripts/docs/<br/>19 files"]
    m_src["src/<br/>21 files"]
    m_src_app["src/app/<br/>16 files"]
    m_src_infrastructure["src/infrastructure/<br/>22 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>19 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_notes["src/modules/notes/<br/>52 files"]
    m_src_infrastructure_http --- m_scenarios
    m_src_infrastructure_http --- m_scripts_docs
    m_src_infrastructure_http --- m_src
    m_src_infrastructure_http --- m_src_app
    m_src_infrastructure_http --- m_src_infrastructure
    m_src_infrastructure_http --- m_src_infrastructure_adapters
    m_src_infrastructure_http --- m_src_infrastructure_config
    m_src_infrastructure_http --- m_src_infrastructure_observability
    m_src_infrastructure_http --- m_src_infrastructure_persistence
    m_src_infrastructure_http --- m_src_infrastructure_runtime
    m_src_infrastructure_http --- m_src_kernel
    m_src_infrastructure_http --- m_src_modules_notes
    style m_src_infrastructure_http stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scenarios|scenarios/]] · [[target-repo_scripts_docs|scripts/docs/]] · [[target-repo_src|src/]] · [[target-repo_src_app|src/app/]] · [[target-repo_src_infrastructure|src/infrastructure/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_infrastructure_config|src/infrastructure/config/]] · [[target-repo_src_infrastructure_observability|src/infrastructure/observability/]] · [[target-repo_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[target-repo_src_infrastructure_runtime|src/infrastructure/runtime/]] · [[target-repo_src_kernel|src/kernel/]] · [[target-repo_src_modules_notes|src/modules/notes/]]

## Files
- `src/infrastructure/http/config.ts` — Declares the HTTP layer's environment-driven configuration as a set of named, typed config slices built with `defineConfig`. It covers this deployment's own addresses, the rate limiter's store, upload limits, response-cache bounds, idempotency retention, and SSE stream caps. It also exports a factory that turns rate-limit budgets into a config slice.
- `src/infrastructure/http/controller.ts` — Shared helpers for the steps every Express controller repeats: read input, validate it, call one service method, branch on the result, and catch errors. They are plain helpers and not a `defineController()` wrapper. A wrapper would add a stack frame, push the service result through a generic, and hide the `.catch()` call that the `controller-chain-must-catch` rule looks for in the AST.
- `src/infrastructure/http/cookies.ts` — Provides a single helper for reading one named cookie from an incoming Express request. It is generic transport plumbing: deciding which cookie counts as a credential is left to callers (`@kernel/cookies` names the refresh token).
- `src/infrastructure/http/errors.ts` — The single place where a database or infrastructure failure (Mongo, Mongoose, or an unreachable Redis) is mapped to an HTTP status, so every model answers a duplicate key, a bad ObjectId or an outage the same way. It also provides the helpers controllers and services use to log and send that answer. It deliberately has no "throw with a status from anywhere" facility. A middleware that already holds the `Response` calls `rejectResponse` directly instead.
- `src/infrastructure/http/frontend-link.ts` — Turns a path template plus parameters into a link into the paired frontend: the frontend's origin, a served locale segment, and the filled-in path. Infrastructure only builds URLs here; it does not know which links exist. Each module that sends links owns its own link kinds, `NODE_FRONTEND_LINK_*` env vars and default templates, and passes in an already-resolved template.
- `src/infrastructure/http/ids.ts` — Gives a malformed id one answer per position in a request. An id in the URL path is refused with a 404, the same as an unknown id. An id in a body field or query filter is refused with a 422 `VALIDATION_ERROR` that names the field. A well-formed id is always returned in its lower-case stored spelling. "Malformed" means not this backend's own id (24 hex characters). The contract's shared `Id` schema is looser, so a value can pass it and still be rejected here.
- `src/infrastructure/http/middlewares/antibot-log.ts` — Provides the single shared log line and the single HTTP-refusal shape used by every anti-automation rung. A `rung` field distinguishes a rate-limit refusal from an email-policy or human-challenge one in the same log stream, so each module doesn't write its own message format.
- `src/infrastructure/http/middlewares/cache.ts` — HTTP response caching for the Express API: the stored envelope, the TTL policy and the per-entry size gate. The underlying adapter (`src/infrastructure/adapters/cache.ts`) only stores opaque bytes under a key. The response-specific concerns live here because this file is their only consumer.
- `src/infrastructure/http/middlewares/connection-close.ts` — Express middleware that, once the server is draining for shutdown, makes every response carry `Connection: close`. Node keeps a connection alive on a response already in flight when `server.close()` runs, so a pooled client (e.g. a load balancer's upstream pool) could reuse a socket that is about to be cut. Telling the client to close makes it open a fresh connection, which a load balancer can route to another instance. See `docs/operate/health-checks.md#shutting-down-behind-a-load-balancer`.
- `src/infrastructure/http/middlewares/content-type.ts` — Implements the 415 guard: an Express middleware that refuses a write request whose body is in a media type the operation does not declare. It exists because the JSON body parser only parses the types it is told to. Any other body arrives as `{}`, and an all-optional PATCH schema would accept that as a 200 that changed nothing. The honest answer is 415 Unsupported Media Type (RFC 9110 §15.5.16).
- `src/infrastructure/http/middlewares/human-challenge.ts` — Express middleware that gates `signup`, `reset` and `contact` routes when a human-challenge (antibot) provider is selected. The caller must send a token the provider vouches for. With the default `none` provider, the gate does only a registry lookup and calls `next()`, with no header parsing and no network call.
- `src/infrastructure/http/middlewares/idempotency-model.ts` — Defines the Mongoose schema and model for the idempotency ledger: one document per `(key, caller)` that stores a retried write's fingerprint and, once the handler has answered, its outcome. It is infrastructure-owned rather than belonging to a domain module, the same exception `rate-limit.ts`'s store has, because the collection belongs to no domain. The read/write flow built on it lives in `idempotency.ts`.
- `src/infrastructure/http/middlewares/idempotency.ts` — Express middleware that makes retried writes safe via the `Idempotency-Key` header. It is mounted per route (never globally), and stores its ledger in Mongo rather than Redis. Redis runs with `allkeys-lru`, which could evict a live record and cause a silent duplicate write. Most routes treat the header as optional. "Do-not-retry" routes (a repeat would move money or stock twice) require it and refuse a missing key with 400.
- `src/infrastructure/http/middlewares/json-depth.ts` — Guards against deeply nested JSON request bodies. The JSON body parser only caps bytes, so a small body like `[[[…]]]` can be tens of thousands of levels deep and parse fine, then crash the first recursive walker (idempotency fingerprint, cache key, Zod schema) with a `RangeError` and a repeatable 500. This middleware sits right after the parser and returns a 400 for any body nested deeper than `MAX_JSON_DEPTH`, so every downstream walker is protected.
- `src/infrastructure/http/middlewares/json-object.ts` — Express middleware that rejects parsed JSON request bodies that are not plain objects. The body parser runs non-strict, so scalars, `null` and arrays can parse successfully. The body readers would turn those into `{}`, which would make a scalar PATCH a silent 200 no-op and a scalar search an unfiltered list. This guard returns a 422 instead.
- `src/infrastructure/http/middlewares/locale.ts` — Express middleware that negotiates the request's language from `Accept-Language` once, before routing, and exposes the result both explicitly (`request.locale`, `request.t`) and ambiently via AsyncLocalStorage, so services, repositories and Zod thunks can import `t` from `@infrastructure/i18n` without holding the request. It also sets `Content-Language` and `Vary: Accept-Language` on responses, except for language-neutral reads.
- `src/infrastructure/http/middlewares/method-not-allowed.ts` — Express middlewares that handle the "known path, wrong method" case. `methodNotAllowed` answers 405 with an `Allow` header (RFC 9110 §15.5.6) instead of the catch-all 404. `answerOptions` answers every `OPTIONS` request with the methods a path accepts. Both compute `Allow` from the generated path table.
- `src/infrastructure/http/middlewares/origin.ts` — An Express middleware that guards endpoints authenticated only by a cookie (refresh, logout, and the SSE stream) against CSRF. If a request carries an `Origin` header naming an origin that isn't on the allowlist, it is refused with 403 and an audit record is written. CORS only stops a foreign page from reading the response. This middleware stops the request from acting at all.
- `src/infrastructure/http/middlewares/rate-limit-store.ts` — Builds the counter stores used by the rate limiters. `express-rate-limit`'s default in-process `Map` gives each process its own budget (`budget × processes` when scaled out). This module backs counters with the separate `limits` Redis instance so there is one shared budget. If Redis fails, it falls back to an in-process `MemoryStore`. It does not refuse to boot without the limits Redis, because setting it up stays the operator's job.
- `src/infrastructure/http/middlewares/rate-limit.ts` — Holds the shared rate-limiting machinery for the HTTP layer, plus the three budgets no single module owns: the global burst brake, the api-key budget, and the image-upload budget. Every module's own `rate-limits.ts` budget is built through the same factory, `buildRateLimiter`, so refusals, headers, auditing and metrics behave uniformly.
- `src/infrastructure/http/middlewares/request-logger.ts` — Express middleware that writes one access-log entry per request. It times each request with `process.hrtime.bigint()` for sub-millisecond precision and picks the log severity from the response status code, so server failures are as visible as they should be.
- `src/infrastructure/http/middlewares/route-flag.ts` — Express middleware factory that turns a route-level detail spelled in the URL (e.g. a `/hard` path suffix) into a route param. `readInput` can then read it like any other param, so two spellings of one operation (`DELETE /notes/:id/hard` and `DELETE /notes/:id?hardDelete=true`) share one controller entry point.
- `src/infrastructure/http/middlewares/store-breaker.ts` — A hand-rolled circuit breaker for the single shared Redis behind all rate-limit budgets. Without it, a dead Redis makes every request wait the full connect timeout (1 s) before the store error, on every budget, for the whole outage. It is written by hand because breaker libraries wrap a function call, while `express-rate-limit`'s `Store` is a four-method interface that needs one state shared across all of its methods. Background is in `docs/understand/security.md#when-the-limits-redis-is-down`.
- `src/infrastructure/http/middlewares/upload.ts` — Configures multer-based `multipart/form-data` handling for image uploads. It defines where uploads are staged, how stored files are named, which declared MIME types are accepted, and the size and part limits. The result is attached per-route as middleware. Reading back an uploaded image is done by `readUploadedImage` in `../uploads`, not here.
- `src/infrastructure/http/origins.ts` — Single source of truth for which browser origins may call this API with credentials. The CORS middleware and the origin guard both use it, so a request that CORS would refuse in the browser can't still act on the server.
- `src/infrastructure/http/preconditions.ts` — The HTTP half of conditional writes (RFC 9110 §13.1.1). It reads `If-Match` off a write request, opens the precondition scope that the repository checks, and sets the `ETag` (and `Content-Location` for writes) on the response. The version itself and the check live in `src/infrastructure/persistence/versioning.ts`. This file knows nothing about row shape.
- `src/infrastructure/http/read-capped-body.ts` — Reads the body of a third party's HTTP response without trusting its size. The built-in `Response` methods for reading JSON and text buffer everything that arrives, so a compromised, misconfigured or redirected provider could make the process hold gigabytes. The helpers here stop reading at a byte cap. They are meant to be used wherever the app calls out and reads the answer (OAuth providers, the breached-password range lookup, the antibot siteverify), always together with `redirect: 'error'`.
- `src/infrastructure/http/request.ts` — Multi-source input binding for Express routes. A value can arrive as a route param, a query string, or a JSON/multipart body field, and one controller often serves an operation plus its aliases (e.g. `GET /notes?text=x` and `POST /notes/search {text}`). This module owns the binding rules behind one entry point, `readInput`, so controllers don't re-assemble them.
- `src/infrastructure/http/response.ts` — Response serialisers for the HTTP layer. A success puts the resource itself on the wire (or a list object, or a bodiless 202/204). A failure is sent as RFC 9457 problem details (`application/problem+json`) whose `errors` extension carries machine codes. Internally both outcomes stay one `ServiceResult` union discriminated on `success`. Only the serialisers in this file write to the wire.
- `src/infrastructure/http/schemas.ts` — Shared zod schemas for contract scalars that more than one HTTP endpoint accepts (pagination, delete mode, locale, trimmed text, booleans). `readInput` decodes a transport but does not validate, so these schemas are written once here instead of per controller. Bounds are declared locally rather than imported from the orval-generated client, and `tests/cross-cutting/contract-scalars.test.ts` checks they match the generated constants.
- `src/infrastructure/http/sse.ts` — Shared plumbing for every Server-Sent Events stream: opening it (headers, flush), enforcing per-process and per-account stream caps, periodically re-checking that the caller is still authorized, and tearing down. What each stream writes (frames, heartbeat) and its own connection registry stay in the module that owns the stream.
- `src/infrastructure/http/uploads.ts` — Read-side helpers for file uploads. After the upload middleware (the write side, in `src/infrastructure/http/middlewares/upload.ts`) has run, this module normalizes what is on the request into the image fields a write controller needs. It also provides the undo for those fields and handles claiming an upload so it isn't cleaned up.
- `src/infrastructure/http/validation-messages.ts` — Provides localized validation messages for Zod. It installs a global Zod error map, so generated schemas (`@api/schemas.zod`) get translated copy without carrying messages themselves and without changes to codegen. The map runs at parse time and reads the request-scoped `t`, so each message comes out in the caller's language.

---
[[target-repo_INDEX|← target-repo index]]
