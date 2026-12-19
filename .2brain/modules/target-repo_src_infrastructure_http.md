---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: src/infrastructure/http/
files: 33
updated: 2026-12-19T06:43:35.800129+00:00
---

# src/infrastructure/http/

## Purpose

`src/infrastructure/http/` is the shared HTTP layer for the Express API. It gives every module the same way to read and validate input, serialise responses (RFC 9457 problem details for failures), interpret database errors, and guard requests (rate limits, CSRF origin checks, idempotency, content-type and body-shape checks). It also holds the plumbing for caching, uploads, SSE streams, locale negotiation and conditional writes. It deliberately knows nothing about domain data. Each module owns its own link kinds, rate-limit budgets and stream contents, and passes them in.

## Key parts

- **Controller toolkit** (`controller.ts`, `request.ts`, `response.ts`, `schemas.ts`, `ids.ts`, `cookies.ts`, `validation-messages.ts`): plain helpers for the steps every controller repeats.
  - `readInput` binds route, query and body values.
  - Shared zod schemas cover contract scalars such as pagination and booleans.
  - `ids.ts` answers a malformed id with 404 in the path and 422 in a body or query.
  - `response.ts` holds the only serialisers that write to the wire.
  - `validation-messages.ts` localises Zod errors.
- **Errors and preconditions** (`errors.ts`, `preconditions.ts`): `errors.ts` maps Mongo, Mongoose and Redis failures to HTTP statuses in one place. `preconditions.ts` handles `If-Match` and `ETag`. The version check itself lives in `persistence/versioning.ts`.
- **Request-shape guards** (`middlewares/json-depth.ts`, `json-object.ts`, `content-type.ts`, `method-not-allowed.ts`, `route-flag.ts`): reject nested, non-object or wrongly typed bodies (400, 422, 415) and answer 405 and `OPTIONS` requests. `route-flag.ts` lets two spellings of one operation share a controller.
- **Anti-abuse stack** (`middlewares/rate-limit.ts`, `rate-limit-store.ts`, `store-breaker.ts`, `human-challenge.ts`, `antibot-log.ts`, `origin.ts`, `origins.ts`):
  - `rate-limit.ts` has the global, api-key and image-upload budgets and the `buildRateLimiter` factory.
  - `rate-limit-store.ts` stores counters in the `limits` Redis and falls back to memory if Redis fails.
  - `store-breaker.ts` is a circuit breaker for that Redis.
  - `human-challenge.ts` gates signup, reset and contact behind an antibot provider.
  - `antibot-log.ts` gives these refusals one log and response shape.
  - `origins.ts` is the single allowlist used by both CORS and the `origin.ts` CSRF guard.
- **Write safety and caching** (`middlewares/idempotency.ts`, `idempotency-model.ts`, `cache.ts`): `Idempotency-Key` handling backed by a Mongo ledger, because the Redis cache can evict entries. `cache.ts` handles response caching, including the stored envelope, TTL and size limit.
- **Cross-cutting request middleware** (`middlewares/locale.ts`, `request-logger.ts`, `connection-close.ts`): locale negotiation exposed on the request and through AsyncLocalStorage, one access-log line per request, and `Connection: close` during shutdown drain.
- **Uploads and streams** (`middlewares/upload.ts`, `uploads.ts`, `sse.ts`): multer staging and limits, read-side normalisation of uploaded images, and shared SSE admission caps, headers, permission recheck and teardown.
- **Outbound and links** (`read-capped-body.ts`, `frontend-link.ts`): byte-capped reading of third-party responses, and building frontend URLs from a template the caller supplies.
- **Config** (`config.ts`): `defineConfig` objects with validated environment variables for addresses, rate-limit window and store, upload limits, cache bounds, idempotency retention and SSE caps.

## How it connects

- The wider `src/infrastructure/` code supplies what this layer builds on: `@infrastructure/i18n` for `t`, `adapters/cache.ts` for byte storage under the response cache, and `persistence/versioning.ts` for conditional writes. This module sits above them and adds HTTP-specific behaviour.
- Domain modules under `src/modules/` (for example `account`, `api-keys`, `notes`, `users`, `webhooks`) use the controller helpers, schemas and middlewares in their controllers and routes. They pass in their own rate-limit budgets, link templates and SSE content. This module does not define those.
- `@kernel/cookies` names the refresh-token cookie. `cookies.ts` only reads a named cookie, and the caller decides which cookie is a credential.
- The generated contract (`@api/schemas.zod`, the orval constants, the contract path table) feeds validation, `schemas.ts` bounds and 405 handling.

## Where to start

- `request.ts`, then `controller.ts`: they show how a controller reads input, calls a service and answers.
- `response.ts`: it defines the `ServiceResult` union and the problem-details wire format that everything else relies on.

## Connected modules
```mermaid
flowchart LR
    m_src_infrastructure_http["src/infrastructure/http/"]
    m_scenarios["scenarios/<br/>36 files"]
    m_scripts["scripts/<br/>93 files"]
    m_src["src/<br/>64 files"]
    m_src_infrastructure["src/infrastructure/<br/>94 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_modules_access["src/modules/access/<br/>21 files"]
    m_src_modules_account["src/modules/account/<br/>182 files"]
    m_src_modules_account_controllers["src/modules/account/controllers/<br/>44 files"]
    m_src_modules_account_services["src/modules/account/services/<br/>36 files"]
    m_src_modules_api_keys["src/modules/api-keys/<br/>34 files"]
    m_src_modules_audit_logs["src/modules/audit-logs/<br/>23 files"]
    m_src_modules_locales["src/modules/locales/<br/>55 files"]
    m_src_modules_notes["src/modules/notes/<br/>53 files"]
    m_src_modules_observability["src/modules/observability/<br/>44 files"]
    m_src_modules_users["src/modules/users/<br/>72 files"]
    m_src_infrastructure_http --- m_scenarios
    m_src_infrastructure_http --- m_scripts
    m_src_infrastructure_http --- m_src
    m_src_infrastructure_http --- m_src_infrastructure
    m_src_infrastructure_http --- m_src_infrastructure_adapters
    m_src_infrastructure_http --- m_src_modules_access
    m_src_infrastructure_http --- m_src_modules_account
    m_src_infrastructure_http --- m_src_modules_account_controllers
    m_src_infrastructure_http --- m_src_modules_account_services
    m_src_infrastructure_http --- m_src_modules_api_keys
    m_src_infrastructure_http --- m_src_modules_audit_logs
    m_src_infrastructure_http --- m_src_modules_locales
    m_src_infrastructure_http --- m_src_modules_notes
    m_src_infrastructure_http --- m_src_modules_observability
    m_src_infrastructure_http --- m_src_modules_users
    style m_src_infrastructure_http stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scenarios|scenarios/]] · [[target-repo_scripts|scripts/]] · [[target-repo_src|src/]] · [[target-repo_src_infrastructure|src/infrastructure/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_modules_access|src/modules/access/]] · [[target-repo_src_modules_account|src/modules/account/]] · [[target-repo_src_modules_account_controllers|src/modules/account/controllers/]] · [[target-repo_src_modules_account_services|src/modules/account/services/]] · [[target-repo_src_modules_api-keys|src/modules/api-keys/]] · [[target-repo_src_modules_audit-logs|src/modules/audit-logs/]] · [[target-repo_src_modules_locales|src/modules/locales/]] · [[target-repo_src_modules_notes|src/modules/notes/]] · [[target-repo_src_modules_observability|src/modules/observability/]] · … and 3 more

## Files
- `src/infrastructure/http/config.ts` — Declares the HTTP layer's configuration: this deployment's own addresses, the rate limiter's window and Redis store, upload limits, response cache bounds, idempotency ledger retention, and SSE stream caps. Each group is a named config object built with `defineConfig`, with typed and validated environment-variable fields.
- `src/infrastructure/http/controller.ts` — Shared helpers for the steps every Express controller repeats: read input, validate it, call one service method, branch on the result, and catch errors. They are plain helper functions instead of a `defineController()` wrapper. A wrapper would add a stack frame that points at the wrapper rather than the handler, push the service result through a generic, and hide the `.catch()` call that the `controller-chain-must-catch` AST rule looks for.
- `src/infrastructure/http/cookies.ts` — Provides a single helper for reading one named cookie off an incoming Express request. It is generic transport plumbing: deciding which cookie counts as a credential is left to the caller (`@kernel/cookies` names the refresh token).
- `src/infrastructure/http/errors.ts` — The database-error interpreter: the single place where a driver failure (Mongo, Mongoose, or an unreachable Redis) is mapped to an HTTP status, so every model answers a duplicate key, bad ObjectId, or outage the same way. It deliberately has no "throw with a status from anywhere" facility. Middleware that already holds the `Response` calls `rejectResponse` directly, and `http-errors` is the suggested answer if such a need ever arises.
- `src/infrastructure/http/frontend-link.ts` — Turns a path template plus parameters into a link into the paired frontend: its origin, the caller's locale, then the filled path. Infrastructure only builds URLs here. It does not know which links exist. Each module owns its own link kinds, `NODE_FRONTEND_LINK_*` env vars and default templates, and passes in an already-resolved template.
- `src/infrastructure/http/ids.ts` — Gives a malformed id one answer per position in a request. A malformed id in the URL path gets a 404, the same as a well-formed unknown id. A malformed id in a body field or query filter gets a 422 `VALIDATION_ERROR` that names the field. Well-formed ids are returned in their stored, lower-case spelling. "Malformed" means not this backend's own id, which is 24 hex characters. The contract's shared `Id` is looser, so a value can pass the schema and still be rejected here.
- `src/infrastructure/http/middlewares/antibot-log.ts` — Provides the single log line and single HTTP-refusal shape shared by every anti-automation rung. A `rung` field distinguishes rate-limit, email-policy, and human-challenge refusals in one log stream, so each rung doesn't write its own message format.
- `src/infrastructure/http/middlewares/cache.ts` — HTTP response caching for the API: the stored envelope, the TTL policy, and the per-entry size gate. The underlying adapter (`src/infrastructure/adapters/cache.ts`) only stores opaque bytes under a key, so everything specific to caching a *response* lives here. A project caching something else inherits none of it.
- `src/infrastructure/http/middlewares/connection-close.ts` — Express middleware that makes every response carry `Connection: close` while the server is draining for shutdown. Node keeps a connection alive on a response already in flight when `server.close()` runs, so a pooled client (e.g. a load balancer's upstream pool) could send its next request down a socket that is about to be cut. `Connection: close` makes the client open a fresh connection, which a load balancer can route to another copy.
- `src/infrastructure/http/middlewares/content-type.ts` — The 415 guard. A write request whose body is in a media type the operation does not declare is refused with `415 Unsupported Media Type`. Without it, the JSON body parser only parses the types it is told to, so any other body arrives as `{}`, and an all-optional PATCH schema would accept that `{}` and return a 200 that changed nothing.
- `src/infrastructure/http/middlewares/human-challenge.ts` — Express middleware that gates `signup`, `reset` and `contact` behind a human-challenge (antibot) provider. When a provider is selected, the caller must send a token the provider vouches for. With the default `none` provider, the gate does one registry lookup and calls `next()`, with no header parsing and no network call.
- `src/infrastructure/http/middlewares/idempotency-model.ts` — Defines the Mongoose schema and model for the idempotency ledger: one document per `(key, caller)` that stores a retried write's fingerprint and, once the handler has answered, its outcome. It is infrastructure-owned rather than belonging to a domain module, the same exception `rate-limit.ts`'s store follows, because the collection belongs to no domain. The read/write flow built on it lives in `idempotency.ts`.
- `src/infrastructure/http/middlewares/idempotency.ts` — Express middleware implementing `Idempotency-Key` handling so retried writes are safe. It is mounted per route (never globally). Most routes treat the header as opt-in: no key means no protection and no refusal. Do-not-retry routes (repeating them moves money or stock twice) require a key and refuse a missing one with 400. The ledger is stored in Mongo rather than Redis, because the Redis cache runs `allkeys-lru` and could evict a live record and cause a silent duplicate write.
- `src/infrastructure/http/middlewares/json-depth.ts` — Guards against deeply nested JSON request bodies. The JSON body parser only caps bytes, so a small body like `[[[…]]]` can be tens of thousands of levels deep and parse fine, then crash the first recursive walker (idempotency fingerprint, cache key, Zod schema) with a `RangeError` and a repeatable 500. This middleware sits right after the parser and returns a 400 for any body nested deeper than `MAX_JSON_DEPTH`, so every downstream walker is protected.
- `src/infrastructure/http/middlewares/json-object.ts` — Express middleware that rejects parsed JSON request bodies that are not plain objects. The body parser runs non-strict, so scalars, `null` and arrays can parse successfully. The body readers would turn those into `{}`, which would make a scalar PATCH a silent 200 no-op and a scalar search an unfiltered list. This guard returns a 422 instead.
- `src/infrastructure/http/middlewares/locale.ts` — Express middleware that negotiates the request's language once, before routing. It exposes the result explicitly (`request.locale`, `request.t`) and ambiently through AsyncLocalStorage, so services, repositories and Zod thunks that import `t` from `@infrastructure/i18n` get the same binding. It also sets `Content-Language` and `Vary: Accept-Language` on responses, except for language-neutral reads (see Notes).
- `src/infrastructure/http/middlewares/method-not-allowed.ts` — Express middlewares that handle HTTP method mismatches against the generated contract path table. `methodNotAllowed` answers 405 with an `Allow` header (RFC 9110 §15.5.6) for a known path asked with an unsupported method, instead of the catch-all 404. `answerOptions` answers every `OPTIONS` request with 204 and `Allow`.
- `src/infrastructure/http/middlewares/origin.ts` — An Express middleware that guards endpoints authenticated by a cookie alone (refresh, logout, the SSE stream) against cross-site request forgery. It rejects any request whose `Origin` header names an origin outside the frontend allowlist. CORS only stops a foreign page from reading the response. This check stops the request from taking effect at all.
- `src/infrastructure/http/middlewares/rate-limit-store.ts` — Provides the counter stores behind the rate limiters. `express-rate-limit`'s default in-process `Map` gives each process its own budget (`budget × processes` when scaled out). This file backs counters with the separate `limits` Redis instance so there is one shared budget, kept apart from the response cache so cache keys can't evict counters. It falls back to in-process memory when Redis fails. Nothing enforces that the limits Redis is configured; that is left to the operator.
- `src/infrastructure/http/middlewares/rate-limit.ts` — Holds the shared rate-limiting machinery and the three budgets that no single module owns: the global burst brake, the api-key budget (keyed by credential) and the image-upload budget (shared by every module whose routes accept uploads). It also exports `buildRateLimiter`, the factory that every module's own `rate-limits.ts` budget goes through. Refusals are answered through the shared error envelope instead of express-rate-limit's plain-text body.
- `src/infrastructure/http/middlewares/request-logger.ts` — Express middleware that writes one access-log entry per request. It times each request with `process.hrtime.bigint()` for sub-millisecond precision and picks the log severity from the response status code, so server failures are as visible as they should be.
- `src/infrastructure/http/middlewares/route-flag.ts` — Provides an Express middleware factory that turns a route-level detail in the URL (for example a `/hard` path suffix) into a route param. The controller's `readInput` can then read it like any other param. This lets two spellings of one operation (`DELETE /notes/:id/hard` and `DELETE /notes/:id?hardDelete=true`) share a single controller entry point.
- `src/infrastructure/http/middlewares/store-breaker.ts` — A hand-rolled circuit breaker for the single shared Redis behind every rate-limit budget. Without it, a dead Redis costs every request its full connect timeout (1 s) before the store error, on every budget, for the whole outage. It is written by hand because breaker libraries wrap a function call, whereas `express-rate-limit`'s `Store` is a four-method interface whose breaker state must be shared across all of them. Background is in `docs/understand/security.md#when-the-limits-redis-is-down`.
- `src/infrastructure/http/middlewares/upload.ts` — Multer-based file upload middleware for Express. It defines where uploads are staged, what they are renamed to, which declared MIME types are accepted, and the size and part limits. It also wraps multer so the request's locale survives the multipart parse and upload errors are answered correctly. The resulting `upload` middleware is attached per route. The read side (`readUploadedImage`) lives in `../uploads`, not here.
- `src/infrastructure/http/origins.ts` — Single source of truth for which browser origins may call this API with credentials. The CORS middleware and the origin guard both use it, so a request that CORS would refuse in the browser can't still act on the server.
- `src/infrastructure/http/preconditions.ts` — The HTTP half of conditional writes (RFC 9110 §13.1.1). It reads `If-Match` off a write request, opens the precondition scope that the repository checks, and puts the `ETag` on responses. The version itself and the check live in `src/infrastructure/persistence/versioning.ts`. This file knows nothing about row shape.
- `src/infrastructure/http/read-capped-body.ts` — Reads the body of a third party's HTTP answer without trusting its size. The built-in `Response` JSON and text readers buffer everything that arrives, so a compromised, misconfigured or redirected provider could make the process hold gigabytes before parsing. These helpers stop at a byte cap. They are meant to be used wherever the app calls out and reads the answer, always alongside `redirect: 'error'`.
- `src/infrastructure/http/request.ts` — Multi-source input binding for Express routes. A value can arrive as a route param, a query string, or a JSON/multipart body field, and one controller often serves an operation plus its aliases (`GET /notes?text=x` and `POST /notes/search {text}`). This module owns the binding and decoding rules behind a single entry point, `readInput`, so controllers don't re-assemble them.
- `src/infrastructure/http/response.ts` — Response serialisers for the HTTP layer. Successes go out as the resource itself (or a list object, or an empty 202/204). Failures go out as RFC 9457 problem details (`application/problem+json`), with an `errors` extension carrying machine codes. Internally, both outcomes are one `ServiceResult` union discriminated on `success`. Only the serialisers in this file put anything on the wire.
- `src/infrastructure/http/schemas.ts` — Shared zod schemas for contract scalars that more than one endpoint accepts (pagination, the delete switch, booleans, locale tags, trimmed text). `readInput` decodes a transport but does not validate, so these schemas are written once here instead of being re-derived per controller. Bounds are declared in this file, and `tests/cross-cutting/contract-scalars.test.ts` checks that they match the orval-generated constants.
- `src/infrastructure/http/sse.ts` — Shared plumbing for every Server-Sent Events stream: admission caps, response headers, a periodic permission recheck that fails closed, and teardown. What each stream actually writes (frames, heartbeat) and its own connection registry stay with the owning module.
- `src/infrastructure/http/uploads.ts` — Read-side helpers for file uploads. The upload middleware (`middlewares/upload`) decides where files land and how they are named. This module normalizes what that middleware left on the Express request into the image fields a write controller persists, and handles cleanup/ownership of the upload.
- `src/infrastructure/http/validation-messages.ts` — Provides localized validation messages by installing a global Zod error map. Generated schemas (`@api/schemas.zod`) carry no messages, so this file translates every Zod issue into the caller's language at parse time, using the request-scoped `t`. No codegen changes are needed.

---
[[target-repo_INDEX|← target-repo index]]
