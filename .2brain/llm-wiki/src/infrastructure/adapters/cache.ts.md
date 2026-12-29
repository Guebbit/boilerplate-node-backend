---
source: src/infrastructure/adapters/cache.ts
source_sha256: 0aec56a87750abac74ab2efbbbd69cb0852913263304f35819ca5ed2049a34d0
context_sha256: 8c18d6bd2104a3f22607886f33185bff4d57f6b190cb892cd7ae92d9b5a83d64
generated_at: 2026-12-29T05:14:39.597388+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/cache.ts

## Purpose
A Redis cache adapter that acts as an opaque byte store with tag-based invalidation. Every operation fails open: if Redis is unreachable or caching is disabled, the app keeps serving without a cache instead of erroring. What is cached (currently HTTP responses) and how it is serialized is left to callers.

## Key elements
- `cacheConnection` (private): a `manageConnection<RedisClient>` instance holding the single per-process Redis connection. It builds a client from `configuredRedisUrl()`, attaches a mandatory `'error'` listener (`reportUnavailable`) so an unhandled event can't crash the process, and connects. It treats the client as usable only when `isReady`, and closes it with `closeRedisClient`.
- `isCacheEnabled` (private): true only when a Redis URL is configured **and** `NODE_REDIS_CACHE_ENABLED` is on. The flag is a kill switch for debugging a stale cache without removing Redis.
- `prefix(value)` (private): namespaces keys with `NODE_REDIS_CACHE_PREFIX`. Cached values live at `<prefix>:key:<hash>`. Tag indexes live at `<prefix>:tag:<name>` as sorted sets scored by expiry.
- `cacheState()`: returns the connection's memoised `DependencyStatus` for `GET /observability/health`. It does no I/O.
- `startCache()`: warms the connection at boot. It is not meant to block startup.
- `stopCache()`: gracefully closes Redis and forgets the client.
- `getCacheValue(key)`: GET. It resolves `undefined` on a miss, a failure, or when disabled.
- `getCacheValues(keys)`: MGET in one round trip. It returns one slot per key, in order, and an empty input resolves `[]`.
- `deleteCacheValues(keys)`: variadic DEL. It never rejects, and an empty input is a no-op.
- `setCacheValue(key, value, ttlSeconds, tags?)`: SET with `EX`, then indexes the key under each tag. A TTL `<= 0` skips caching. Tags are de-duplicated and empty ones are dropped. It never rejects.
- `indexUnderTag` (private): first prunes expired members of the tag's sorted set (`zRemRangeByScore` from `'-inf'` to now), then adds the key to the set. Its doc says the index is kept alive at least as long as its newest member, using two expiry modes: `NX` (sets a TTL on a set that has none) and `GT` (extends a shorter TTL; Redis 7+). The visible part of the file ends partway through this function.

## Relationships
- Uses `managed-connection.ts` for the connection lifecycle (memoise, shared in-flight connect, warn once) and the `DependencyStatus` type.
- Uses `redis.ts` for `createRedisClient`, `closeRedisClient`, `configuredRedisUrl` and the `RedisClient` type.
- Uses `config.ts` (`redisConfig`) for `NODE_REDIS_CACHE_ENABLED` and `NODE_REDIS_CACHE_PREFIX`.
- Uses `logger.ts` to log warnings on failed reads, writes and deletes.
- Uses `observability/metrics-cache.ts` (`cacheInvalidationFailuresTotal`), imported for invalidation-failure metrics. The use falls in the part of the file not shown.
- Other neighbors are `scripts/db/cache-clear.ts`, `scripts/ops/run-job.ts`, `src/app/process-boot.ts`, `server-lifecycle.ts`, `http/middlewares/cache.ts`, `rate-limit-store.ts`, `image-store.ts`, `image.worker.ts` and the docs scripts. Their exact use of this module isn't visible here. The `startCache`/`stopCache` and `cacheState` functions suggest boot, shutdown and health callers, but the file doesn't confirm which.

## Notes
- Failures are logged and swallowed, so callers can't distinguish a miss from an outage.
- Staging and production must use different `NODE_REDIS_CACHE_PREFIX` values, or they will read each other's cached responses.
- A failed delete leaves the entry to expire on its own TTL.
- A new client is built on each connection attempt rather than reused after a failure.
- Sorted-set tag indexes are used instead of plain sets so members leave with their entries, which avoids unbounded growth.
- The file's `@see` points to `docs/understand/redis-cache.md#important-behavior`.
