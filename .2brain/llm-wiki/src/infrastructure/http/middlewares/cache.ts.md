---
source: src/infrastructure/http/middlewares/cache.ts
source_sha256: 345d75a643b3bfa17dae911a2cfdcafd5fab2f2f8e878611a971b33a23e6845c
context_sha256: 5b4ccbce12ed201d683d992fda787f3fb4fe5dc4fd2c6252993002bc40948533
generated_at: 2026-12-29T06:06:05.850604+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/cache.ts

## Purpose
HTTP response caching for the Express API. It defines the stored response envelope, the TTL policy and the per-entry size gate. These live here and not in `adapters/cache.ts` because that adapter only stores opaque bytes under a key, and this file is the only consumer of the envelope, TTL clamp and size limit. Entries support refresh-ahead: a soft `staleAt` expiry comes before Redis' own TTL, which is `ttl + grace`.

## Key elements
- `CachedResponse` (internal interface): the stored envelope. Fields are `status`, `body`, `staleAt`, `savedAt`, optional `etag` and optional `contentLanguage`. A hit replays them, and `savedAt` becomes the `Age` header.
- `CacheTags` (exported type): invalidation tags, either a fixed list or a function of the request. Tags are read when a 2xx entry is stored and when a write clears entries.
- `CacheOptions` (internal interface): per-route options.
  - `keyParameters` is required and decides which requests share an entry.
  - `keyValues` supplies parsed values for the key and can return `undefined` to skip the cache.
  - `orderedKeyParameters` lists arrays whose order matters. Other arrays are sorted into the key as sets.
  - `keyAs` lets two spellings of one question, such as `GET /notes?text=x` and `POST /notes/search`, share one entry.
  - `languageNeutral` uses a `-` language segment in the key and sets no `Vary: Accept-Language`.
  - `browserRevalidate` keeps the server holding the answer for the full TTL while the browser revalidates and gets a `304`. It applies to GET only.
  - `tags` sets the route's invalidation tags.
- `resolveCacheTtl(seconds)` (exported): returns the TTL unchanged in production. In a "relaxed" environment it caps the TTL at `NODE_REDIS_CACHE_DEV_TTL_MAX`, and a value of `0` or less disables the cap.
- `serializeCachedResponse(key, value)`: serializes once and returns `undefined` if the payload exceeds `NODE_REDIS_CACHE_MAX_BYTES`. It logs a warning when it skips a write. Skipping is not an error, and the response is still sent.
- `isCachedResponse` and `parseCachedResponse`: validate the stored shape field by field. A corrupt or outdated entry is treated as a miss and does not cause a 500.
- `resolveTags`: turns the tags declaration into a concrete list for a request.
- Constants:
  - `CACHE_STATUS_NAME` (`'api-redis'`) is the name in the RFC 9211 `Cache-Status` header.
  - `STALE_WHILE_REVALIDATE_SECONDS` is 60.
  - `STALE_IF_ERROR_SECONDS` is 300 and is advertised only.
  - `ENVIRONMENT_CACHE_SECONDS` is 60 and applies to `environmentCache`.
- `secondsBetween`: whole seconds between two instants, with a minimum of 1.

The visible portion also refers to `setCache`, `invalidateCache`, `getCacheKey`, `armCacheWrite`, `environmentCache`, `attachLocale` and `rejectResponse`. Their definitions are beyond the excerpt, so this page does not describe them.

## Relationships
- `adapters/cache.ts`: provides `getCacheValue`, `setCacheValue`, `claimCacheRefresh` and `invalidateCacheTagsLogged`, which handle the actual Redis storage, refresh claims and tag invalidation.
- `adapters/logger.ts`: `logger.warn` reports skipped oversized writes.
- `http/config.ts`: `responseCacheConfig()` supplies `NODE_REDIS_CACHE_DEV_TTL_MAX` and `NODE_REDIS_CACHE_MAX_BYTES`.
- `runtime/config.ts`: `isRelaxedEnvironment()` controls the development TTL clamp.
- `http/request.ts`: `bodyRecordOf` is imported here. It reads request bodies for key building.
- `observability/metrics-cache.ts`: the `cacheRequestsTotal` metric is imported here.
- `kernel/middlewares/locale-preview.ts`: the `languageNeutral` docs say the global `attachLocale` skips `Vary` for these routes and that the route must be in its registry (`isLanguageNeutral`). A test keeps the two lists equal. This file's exact link to that neighbor is not visible in the excerpt.
- Route modules (`account`, `audit-logs`, `locales`, `notes`, `personal-tokens`, `users`, `webhooks`) are listed as graph neighbors, so they are likely consumers that apply these middlewares to their routes.
- `scripts/docs/generate-role-matrix.ts` is also a neighbor, but the excerpt does not show how it relates to this file.

## Notes
- `keyParameters` is required because a wrong value is a correctness bug, not just a missed optimisation.
- The entry size limit and the bounded key guard against unauthenticated callers minting many long-lived entries.
- The TTL clamp is applied where the route declares its TTL, so the `Cache-Control: max-age` header matches what the server actually honours.
- Only scalar values, or arrays of scalars, feed the cache key. Anything else skips the cache.
- The header comment points to `docs/understand/redis-cache.md` for the cache flow.
