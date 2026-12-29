---
source: src/infrastructure/http/middlewares/cache.ts
source_sha256: 345d75a643b3bfa17dae911a2cfdcafd5fab2f2f8e878611a971b33a23e6845c
context_sha256: 9b6e37b53b3dd106eb25da97a74108bbe2a127efb9ea3afcafc23bed4a5b9ebc
generated_at: 2026-12-29T05:18:01.080360+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/cache.ts

## Purpose
HTTP response caching for the Express API. It defines the cached-response envelope, the TTL policy (including a development clamp) and a per-entry size gate. These live here rather than in `adapters/cache.ts` because the adapter only stores opaque bytes under a key. Only response caching needs the envelope, TTL and size rules.

## Key elements
- **`CachedResponse`** (internal interface): the stored envelope. Fields are `status`, `body`, `staleAt` (soft expiry for refresh-ahead), `savedAt` (used to compute the `Age` header), and optional `etag` and `contentLanguage`, which are replayed on a hit.
- **`resolveCacheTtl(seconds)`**: returns the route's TTL unchanged in production. Outside production (`isRelaxedEnvironment()`) it caps the TTL at `NODE_REDIS_CACHE_DEV_TTL_MAX`. A value of `0` or less disables the cap. It is applied where the TTL enters the system (the `setCache` middleware), so `Cache-Control: max-age` matches what the server honours.
- **`serializeCachedResponse(key, value)`**: runs `JSON.stringify` once. It returns `undefined` and logs a warning if the payload exceeds `NODE_REDIS_CACHE_MAX_BYTES`. An oversized response is still served and just isn't cached.
- **`isCachedResponse` / `parseCachedResponse`**: check each field of a stored value, parsed with `getJson`. A corrupt entry or one with an old shape is treated as a cache miss instead of causing a 500.
- **`CacheTags`** (exported type): invalidation tags, either a fixed list or a function of the request.
- **`resolveTags`**: turns a `CacheTags` declaration into a concrete list.
- **`CacheOptions`** (internal interface): the per-route options:
  - `tags`
  - `keyParameters` (required; decides which requests share an entry)
  - `keyValues`
  - `orderedKeyParameters` (array parameters whose order matters)
  - `keyAs` (lets two spellings of one query share an entry)
  - `languageNeutral`
  - `browserRevalidate`
  - further options not visible in the excerpt
- **Constants**: `CACHE_STATUS_NAME` (`api-redis`, the RFC 9211 `Cache-Status` name), `STALE_WHILE_REVALIDATE_SECONDS` (60), `STALE_IF_ERROR_SECONDS` (300, advertised only) and `ENVIRONMENT_CACHE_SECONDS` (60, used by `environmentCache`).
- The excerpt also references `setCache`, `getCacheKey`, `armCacheWrite`, `invalidateCache`, `environmentCache` and `rejectResponse`. Their bodies are not shown.

## Relationships
- **`@infrastructure/adapters/cache`**: supplies `getCacheValue`, `setCacheValue`, `claimCacheRefresh` and `invalidateCacheTagsLogged`, which do the actual storage, refresh claiming and tag invalidation.
- **`@infrastructure/adapters/logger`**: used to warn when a write is skipped for size.
- **`@infrastructure/http/config`**: `responseCacheConfig()` provides `NODE_REDIS_CACHE_DEV_TTL_MAX` and `NODE_REDIS_CACHE_MAX_BYTES`.
- **`@infrastructure/runtime/config`**: `isRelaxedEnvironment()` decides whether the dev TTL clamp applies.
- **`@infrastructure/http/request`**: `bodyRecordOf` is imported, presumably for building cache keys from request bodies. Its use is not visible in the excerpt.
- **`@infrastructure/observability/metrics-cache`**: `cacheRequestsTotal` is imported for cache metrics.
- **`@guebbit/js-toolkit`**: `getJson` is used for safe parsing.
- **Neighbors not imported by this file** (usage not visible in the excerpt): `src/modules/notes/routes.ts`, `src/kernel/middlewares/locale-preview.ts`, `tests/support/cached-routes.ts`, `tests/support/routes.ts`, `tests/unit/infrastructure/http/middlewares/cache.test.ts`, `tests/unit/kernel/locale-preview.test.ts`, `tests/integration/kernel/outbox.test.ts` and `scripts/docs/generate-role-matrix.ts`. Some of these likely consume or test the middleware.

## Notes
- `keyParameters` is required on purpose: declaring it wrongly is a correctness bug, because it decides which requests share a cached response.
- Only scalars, or arrays of scalars, feed the key. Anything else skips the cache.
- Unordered arrays are sorted into the key, so `?id=a&id=b` and `?id=b&id=a` share one entry. Parameters listed in `orderedKeyParameters` are not sorted.
- `staleAt` is earlier than Redis' own expiry (`ttl + grace`), so stale bytes remain available during the grace window.
- `languageNeutral` routes must also be registered in the global locale registry (`isLanguageNeutral`). A test keeps the two lists equal.
- `browserRevalidate` is for GET only. POST answers are always `no-store`.
- Redis writes made outside the API (seeds, scripts, `mongosh`) can serve stale data. The dev TTL clamp bounds how long that lasts.
