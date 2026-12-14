---
source: src/infrastructure/http/middlewares/cache.ts
source_sha256: 70b39f01329779018bc5f643be4134c2c8701bb6f02b23644823f1cae1b16e9a
context_sha256: 9b6e37b53b3dd106eb25da97a74108bbe2a127efb9ea3afcafc23bed4a5b9ebc
generated_at: 2026-12-14T07:50:51.394361+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/cache.ts

## Purpose
HTTP response caching for the Express API: the stored envelope, the TTL policy and the per-entry size gate. The underlying adapter (`src/infrastructure/adapters/cache.ts`) only stores opaque bytes under a key. The response-specific concerns live here because this file is their only consumer.

## Key elements
- `CachedResponse` (internal interface): the stored envelope. It holds `status`, `body`, `staleAt` (soft expiry for refresh-ahead), `savedAt` (becomes the `Age` header), and optional `etag` and `contentLanguage`, which are replayed on a hit.
- `CacheTags` (exported type): invalidation tags, either a fixed list or a function of the request.
- `resolveCacheTtl(seconds)`: returns the declared TTL in production. Outside production (`isRelaxedEnvironment()`) it caps the TTL at `NODE_REDIS_CACHE_DEV_TTL_MAX`; a value of `0` disables the cap. It is applied where the TTL enters the system, so the `Cache-Control: max-age` header matches what the server honours.
- `serializeCachedResponse(key, value)`: serializes the envelope once and compares its byte length to `NODE_REDIS_CACHE_MAX_BYTES`. An oversized response is not cached, and a warning is logged. The caller still gets its response.
- `isCachedResponse` / `parseCachedResponse`: validate a stored entry field by field and parse it with `getJson`. A corrupt or outdated entry is treated as a cache miss rather than a 500.
- `resolveTags(tags, request)`: resolves fixed or function-form tags to a concrete list, or `undefined` if none are declared.
- `CacheOptions` (internal interface): the per-route options.
  - `tags`: invalidation tags.
  - `keyParameters` (required): the query parameters the answer depends on, which decide what requests share an entry.
  - `keyValues`: parsed parameter values. Only scalars or arrays of scalars feed the key, and anything else skips the cache.
  - `orderedKeyParameters`: arrays whose order matters. Other arrays are sorted as sets.
  - `keyAs`: a shared cache identity for two spellings of one question.
  - `languageNeutral`: uses `-` instead of `request.locale` in the key and skips `Vary: Accept-Language`.
  - `browserRevalidate`: Redis holds the answer for the full TTL while the browser revalidates.
- Constants:
  - `CACHE_STATUS_NAME` (`api-redis`): the cache name in the RFC 9211 `Cache-Status` header.
  - `STALE_WHILE_REVALIDATE_SECONDS` (60).
  - `STALE_IF_ERROR_SECONDS` (300): advertised only, and nothing server-side reads it.
  - `ENVIRONMENT_CACHE_SECONDS` (60): used by `environmentCache`.
- `secondsBetween(fromMs, toMs)`: whole seconds between two instants, with a minimum of 1.

The imports and doc comments also refer to `getCacheKey`, `armCacheWrite`, `setCache`, `invalidateCache` and `environmentCache`, but their implementations are beyond the visible portion of the file.

## Relationships
- `@infrastructure/adapters/cache`: supplies `getCacheValue`, `setCacheValue`, `claimCacheRefresh` and `invalidateCacheTagsLogged`, the byte-level storage and refresh-claim primitives this middleware builds on.
- `@infrastructure/adapters/logger`: used to warn when a write is skipped for size.
- `@infrastructure/http/config`: `responseCacheConfig()` provides `NODE_REDIS_CACHE_DEV_TTL_MAX` and `NODE_REDIS_CACHE_MAX_BYTES`.
- `@infrastructure/runtime/config`: `isRelaxedEnvironment()` decides whether the dev TTL clamp applies.
- `@infrastructure/http/request`: imports `bodyRecordOf`.
- `@infrastructure/observability/metrics-cache`: imports `cacheRequestsTotal`.
- `src/kernel/middlewares/locale-preview.ts` and the global `attachLocale`: `languageNeutral` routes must also be registered in `isLanguageNeutral`, and a test keeps the two lists equal.
- `src/modules/notes/routes.ts`: related by the dependency graph. The `keyAs` doc uses `GET /notes?text=x` and `POST /notes/search` as its example.
- Tests (`tests/unit/infrastructure/http/middlewares/cache.test.ts`, `tests/support/cached-routes.ts`, `tests/support/routes.ts`) exercise the middleware.

## Notes
- `keyParameters` is required, and getting it wrong is a correctness bug rather than a missed optimisation.
- A redeploy that changes `CachedResponse` can leave old Redis entries behind. The shape check turns these into misses.
- The Redis TTL is `ttl + grace`, so `staleAt` falls strictly before the bytes expire.
- Development TTL clamping exists because writes that bypass the API (seeds, scripts, `mongosh`) can leave stale answers. Production is never clamped.
- Size-gate logging is wrapped in `Stryker disable` markers, so it is excluded from mutation testing.
- Further docs are in `docs/understand/redis-cache.md`.
