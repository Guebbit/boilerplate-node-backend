---
source: src/infrastructure/adapters/cache.ts
source_sha256: 0aec56a87750abac74ab2efbbbd69cb0852913263304f35819ca5ed2049a34d0
context_sha256: 0574e39e07734ea91e1cb09433a04cfac9509ecb5897cd9486f895c613b40e8e
generated_at: 2026-12-14T10:30:35.033220+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/cache.ts

## Purpose
Redis cache adapter: an opaque byte store with tags. Every function fails open, so if Redis is unreachable or caching is disabled the app keeps serving without a cache instead of erroring. What is cached (currently HTTP responses) and how it is serialized is left to callers.

## Key elements
- `cacheConnection`: the single shared Redis connection for the process, built with `manageConnection<RedisClient>`. It treats a client as usable only when `client.isReady`, builds a new client per connect attempt, and attaches an `'error'` listener (`reportUnavailable`) so node-redis can't crash the process with an unhandled error event.
- `isCacheEnabled` (internal): true only when a Redis URL is configured and `NODE_REDIS_CACHE_ENABLED` is on. The flag is a kill switch for debugging a stale cache.
- `cacheState()`: returns a `DependencyStatus` for `GET /observability/health`. It reads memoised state and does no I/O.
- `startCache()` / `stopCache()`: warm up the connection at boot (a missing Redis must not block the server from listening) and close it gracefully on shutdown.
- `getCacheValue(key)`: reads one value. It resolves `undefined` on a miss, a failure, or when disabled.
- `getCacheValues(keys)`: batched read via `MGET`. It returns one slot per key, in order, with `undefined` for misses or failures.
- `deleteCacheValues(keys)`: variadic `DEL`. It never rejects, and a failed delete is only logged. It returns early on an empty list because `DEL` with no arguments is a protocol error.
- `setCacheValue(key, value, ttlSeconds, tags?)`: `SET` with `EX`, then indexes the key under each tag. A TTL `<= 0` is a no-op. Tags are de-duplicated and empty ones are dropped. It never rejects.
- `indexUnderTag` (internal): adds the key to the tag's sorted set, scored by expiry in epoch ms. It first prunes members whose score has passed (`zRemRangeByScore`), and it keeps the index alive at least as long as its newest member using two expiry modes (`NX` and `GT`). The visible excerpt ends partway through this function.
- `prefix(value)` (internal): builds namespaced keys from `NODE_REDIS_CACHE_PREFIX`.

## Relationships
- Uses `managed-connection.ts` for connection lifecycle (memoise, share in-flight connect, warn once) and the `DependencyStatus` type.
- Uses `redis.ts` for `createRedisClient`, `closeRedisClient`, `configuredRedisUrl` and the `RedisClient` type.
- Uses `config.ts` (`redisConfig()`) for `NODE_REDIS_CACHE_ENABLED` and `NODE_REDIS_CACHE_PREFIX`.
- Uses `logger.ts` to warn about read, write, and delete failures.
- Imports `cacheInvalidationFailuresTotal` from `@infrastructure/observability/metrics-cache`. That module is not among the listed neighbors, and the visible part of this file doesn't use the import.
- Other files in the neighbor list, such as `src/infrastructure/http/middlewares/cache.ts`, `src/app/process-boot.ts` and `scripts/db/cache-clear.ts`, depend on this module. The visible portion doesn't show how they call it, so this page doesn't describe their usage.

## Notes
- Key layout is `<prefix>:key:<hash>` for values (Redis strings) and `<prefix>:tag:<name>` for tag indexes (sorted sets). Staging and production must use different prefixes, or they will read each other's cached entries.
- Callers can't tell a miss from a failure or from disabled caching.
- Tag indexes are sorted sets rather than plain sets so that expired members drop out on the next write. A plain set would grow by one member per distinct key until the next invalidation.
- The `GT` option of `EXPIRE` needs Redis 7+.
- The `EX` option is passed in node-redis's flat SET options shape, which is flagged as deprecated. An eslint-disable comment covers it.
- Callers may rely on a delete's TTL to bound staleness if the delete fails.
