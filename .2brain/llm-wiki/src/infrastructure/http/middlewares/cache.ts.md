---
source: src/infrastructure/http/middlewares/cache.ts
source_sha256: 70b39f01329779018bc5f643be4134c2c8701bb6f02b23644823f1cae1b16e9a
context_sha256: 6d611e4022f4b03fa15e07d9a8cc8682ebbdd27f188a2c8dc5b047657ac3d149
generated_at: 2026-12-24T23:43:47.276275+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/cache.ts

## Purpose
HTTP response caching for the Express API: the stored envelope, the TTL policy and the per-entry size gate. The file's header explains that these live here rather than in `src/infrastructure/adapters/cache.ts` because the adapter only stores opaque bytes under a key. Only response caching needs the envelope, the dev TTL clamp and the byte limit.

## Key elements
- **`CachedResponse`** (internal interface): the stored envelope. It holds `status`, `body`, `staleAt` (soft expiry for refresh-ahead), `savedAt` (becomes the `Age` header), and optional `etag` and `contentLanguage`, which are replayed on a hit.
- **`resolveCacheTtl(seconds)`** (exported): returns the TTL unchanged in production. Outside production (`isRelaxedEnvironment()`), it caps the TTL at `NODE_REDIS_CACHE_DEV_TTL_MAX`. A value of `0` or less disables the cap.
- **`serializeCachedResponse(key, value)`**: serializes the envelope with `JSON.stringify` and compares its byte length to `NODE_REDIS_CACHE_MAX_BYTES`. An oversized entry is skipped with a `logger.warn`, so the response is still sent but not cached.
- **`isCachedResponse` / `parseCachedResponse`**: field-by-field validation of a stored value, parsed with `getJson`. A corrupt or old-shaped entry is treated as a miss rather than a 500.
- **`CacheTags`** (exported type): invalidation tags, either a fixed list or a function of the request. `resolveTags` expands it to a concrete array.
- **`CacheOptions`** (internal interface): per-route options:
  - `keyParameters` (required): the query/body parameters that make up the key.
  - `keyValues`: parsed values to key on.
  - `orderedKeyParameters`: arrays where order matters. Other arrays are sorted as sets.
  - `keyAs`: a shared identity for two spellings of one question.
  - `languageNeutral`: uses `-` as the language segment of the key and sends no `Vary: Accept-Language`.
  - `browserRevalidate`: Redis holds the answer for the full TTL, but the browser must revalidate.
  - `tags`: invalidation tags.
- **Constants**: `CACHE_STATUS_NAME` (`api-redis`, for the RFC 9211 `Cache-Status` header), `STALE_WHILE_REVALIDATE_SECONDS` (60), `STALE_IF_ERROR_SECONDS` (300, advertised only), `ENVIRONMENT_CACHE_SECONDS` (60), and the `secondsBetween` helper (minimum 1).
- Further middleware named in the file's comments, such as `setCache`, `invalidateCache`, `environmentCache`, `getCacheKey` and `armCacheWrite`, is outside the visible portion of this file.

## Relationships
- **`src/infrastructure/adapters/cache.ts`**: provides the byte-level operations imported here: `getCacheValue`, `setCacheValue`, `claimCacheRefresh` and `invalidateCacheTagsLogged`.
- **`src/infrastructure/adapters/logger.ts`**: used for the oversize-skip warning.
- **`src/infrastructure/http/config.ts`**: `responseCacheConfig()` supplies `NODE_REDIS_CACHE_MAX_BYTES` and `NODE_REDIS_CACHE_DEV_TTL_MAX`.
- **`src/infrastructure/runtime/config.ts`**: `isRelaxedEnvironment()` decides whether the dev clamp applies.
- **`src/infrastructure/http/request.ts`**: `bodyRecordOf` is imported for reading request bodies.
- **`src/infrastructure/observability/metrics-cache.ts`**: `cacheRequestsTotal` is imported for cache metrics.
- **`src/kernel/middlewares/locale-preview.ts`**: the `languageNeutral` option refers to the global `attachLocale` middleware and its `isLanguageNeutral` registry. The two lists must stay equal, and a test enforces this.
- **Route modules** (`src/modules/account/routes.ts`, `src/modules/audit-logs/account-routes.ts`, `src/modules/locales/routes.ts`, `src/modules/notes/routes.ts`, `src/modules/personal-tokens/routes.ts`, `src/modules/users/routes.ts`): neighbors in the dependency graph. I infer they apply this middleware to their routes, but the visible portion does not show that.
- **`scripts/docs/generate-role-matrix.ts`** and **`tests/integration/kernel/outbox.test.ts`**: also graph neighbors. The visible portion does not show how they interact with this file.

## Notes
- `keyParameters` is required on purpose. Declaring it wrongly is a correctness bug, because it decides which requests share a cached response.
- Entry size and key size are both bounded. This stops unauthenticated callers from minting many large, long-lived entries.
- Redis' own TTL is `ttl + grace`, so stale bytes are still available during the refresh-ahead window. `staleAt` is strictly earlier than Redis expiry.
- `browserRevalidate` applies to GET only. A POST answer is `no-store` regardless.
- Error responses are never cached. They are translated per visitor, even on `languageNeutral` routes.
- Further design notes are in `docs/understand/redis-cache.md` and `docs/understand/redis-cache-keys.md`.
