---
source: src/infrastructure/http/middlewares/cache.ts
source_sha256: 70b39f01329779018bc5f643be4134c2c8701bb6f02b23644823f1cae1b16e9a
context_sha256: 07792c8dac7cd9a07dbee3c5ae9d225dadc3f5dae5d940bba86106cb1c1bfee5
generated_at: 2026-12-14T10:41:37.458509+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/cache.ts

## Purpose
HTTP response caching for the API: the stored envelope, the TTL policy, and the per-entry size gate. The underlying adapter (`src/infrastructure/adapters/cache.ts`) only stores opaque bytes under a key, so everything specific to caching a *response* lives here. A project caching something else inherits none of it.

## Key elements
- **`CachedResponse`** (internal interface): the envelope needed to replay a response verbatim: `status`, `body`, `staleAt` (soft expiry for refresh-ahead), `savedAt` (becomes the `Age` header), and optional `etag` and `contentLanguage`.
- **`CACHE_STATUS_NAME`**: `'api-redis'`, the cache name used in the RFC 9211 `Cache-Status` header (debug only).
- **`STALE_WHILE_REVALIDATE_SECONDS`** (60), **`STALE_IF_ERROR_SECONDS`** (300), **`ENVIRONMENT_CACHE_SECONDS`** (60): shared TTL constants. Stale-while-revalidate is used by both the edge and the origin. Stale-if-error is advertised only; nothing server-side reads it.
- **`secondsBetween`**: whole seconds between two instants, at least 1.
- **`resolveCacheTtl(seconds)`** (exported): returns the declared TTL unchanged in production. Outside production (`isRelaxedEnvironment()`) it caps the TTL at `NODE_REDIS_CACHE_DEV_TTL_MAX`; a value of 0 or less disables the cap.
- **`serializeCachedResponse`**: `JSON.stringify`s the envelope and returns `undefined` (with a `logger.warn`) if it exceeds `NODE_REDIS_CACHE_MAX_BYTES`. The response is still sent; it just isn't cached.
- **`isCachedResponse` / `parseCachedResponse`**: field-by-field validation of a stored value (parsed with `getJson`). Corrupt or old-shape entries are treated as a miss rather than an error.
- **`CacheTags`** (exported type): a fixed `readonly string[]` or a function of the `Request`. `resolveTags` turns either form into a concrete list.
- **`CacheOptions`** (internal interface), with these fields:
  - `tags`
  - `keyParameters` (required)
  - `keyValues`
  - `orderedKeyParameters`
  - `keyAs`
  - `languageNeutral`
  - `browserRevalidate`
  - further options are cut off in the visible source.

The visible portion also references `armCacheWrite`, `getCacheKey`, `invalidateCache`, a `setCache` middleware, `environmentCache`, `rejectResponse` and `attachLocale`. Their definitions are not in the visible portion.

## Relationships
- **`src/infrastructure/adapters/cache.ts`**: provides `getCacheValue`, `setCacheValue`, `claimCacheRefresh` and `invalidateCacheTagsLogged`, the byte storage, refresh claim and tag invalidation this file builds on.
- **`src/infrastructure/adapters/logger.ts`**: used to warn when a write is skipped for size.
- **`src/infrastructure/http/config.ts`**: `responseCacheConfig()` supplies `NODE_REDIS_CACHE_DEV_TTL_MAX` and `NODE_REDIS_CACHE_MAX_BYTES`.
- **`src/infrastructure/runtime/config.ts`**: `isRelaxedEnvironment()` decides whether the dev TTL clamp applies.
- **`src/infrastructure/http/request.ts`**: `bodyRecordOf` is imported, presumably for reading body values for the key.
- **`src/infrastructure/observability/metrics-cache.ts`**: `cacheRequestsTotal` is imported for cache metrics.
- **`src/kernel/middlewares/locale-preview.ts`** and the `languageNeutral` option: the option must match the registry used by the global `attachLocale` (`isLanguageNeutral`), and a test keeps the two lists equal.
- Route modules (`src/modules/account/routes.ts`, `src/modules/audit-logs/account-routes.ts`, `src/modules/locales/routes.ts`, `src/modules/notes/routes.ts`, `src/modules/users/routes.ts`) are the likely consumers of the middleware. `tests/support/cached-routes.ts`, `tests/integration/kernel/outbox.test.ts` and `scripts/docs/generate-role-matrix.ts` are also related through the graph. The visible code doesn't show how they use it.

## Notes
- `keyParameters` is required on purpose: it decides which requests share a cached response, so getting it wrong is a correctness bug.
- Redis' own TTL is `ttl + grace`, so stale bytes remain available during the grace window. `staleAt` falls strictly before that.
- The TTL clamp is applied in the `setCache` middleware, so `Cache-Control: max-age` matches the lifetime the server actually honours.
- Entry size and key inputs are both bounded so unauthenticated callers can't mint unlimited long-lived entries.
- A `languageNeutral` route sends no `Vary: Accept-Language`. Errors are still translated and never cached.
- `browserRevalidate` applies to GET only. A POST answer is `no-store` regardless.
