---
source: src/infrastructure/adapters/cache.ts
source_sha256: 0aec56a87750abac74ab2efbbbd69cb0852913263304f35819ca5ed2049a34d0
context_sha256: 0574e39e07734ea91e1cb09433a04cfac9509ecb5897cd9486f895c613b40e8e
generated_at: 2026-12-14T07:40:04.440995+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/cache.ts

## Purpose
A Redis cache adapter that acts as an opaque byte store with tag-based invalidation. Every function fails open: if Redis is unreachable or caching is disabled, the app continues without a cache instead of erroring. What is cached (currently HTTP responses) and how it is serialized is left to callers.

## Key elements
- `cacheState()` returns the connection's `DependencyStatus` for the health endpoint. It reads memoised state and does no I/O.
- `startCache()` warms the connection at boot so the first request doesn't pay the connect cost. A missing Redis must not block the server from listening.
- `stopCache()` closes Redis gracefully and forgets the client so a restart begins clean.
- `getCacheValue(key)` reads one value. It resolves `undefined` on a miss, a Redis failure, or when caching is disabled.
- `getCacheValues(keys)` does a single `MGET` round trip. It returns one slot per key, in order, with `undefined` for misses or failures.
- `deleteCacheValues(keys)` runs a variadic `DEL` for entries that have no tag. It never rejects, and the entry's TTL bounds how long a failed delete can leave stale data.
- `setCacheValue(key, value, ttlSeconds, tags?)` stores a value with `EX` TTL and indexes it under each tag. A TTL of `<= 0` means "don't cache". Tags are filtered for empty strings and de-duplicated. It never rejects.
- Internal helpers:
  - `isCacheEnabled()` is true only when a Redis URL is configured and `NODE_REDIS_CACHE_ENABLED` is on.
  - `cacheConnection` is a single shared connection built with `manageConnection`.
  - `prefix()` namespaces keys with `NODE_REDIS_CACHE_PREFIX`.
  - `indexUnderTag()` maintains the tag index.

## Relationships
- `managed-connection.ts` supplies `manageConnection` and `DependencyStatus`. It handles memoising the client, sharing the in-flight connect, and warning once.
- `redis.ts` supplies `createRedisClient`, `closeRedisClient`, `configuredRedisUrl` and the `RedisClient` type.
- `config.ts` supplies `redisConfig()` (`NODE_REDIS_CACHE_ENABLED`, `NODE_REDIS_CACHE_PREFIX`).
- `logger.ts` is used to log warnings on failed reads, writes and deletes.
- `cacheInvalidationFailuresTotal` is imported from `observability/metrics-cache`. That module is not in the neighbor list, and the visible portion of the file doesn't show where the counter is used.
- Other files in the neighbor list, such as `src/infrastructure/http/middlewares/cache.ts` and `src/app/process-boot.ts`, are dependency-graph neighbors. The visible code doesn't show how they call into this module.

## Notes
- Keys are stored as `<prefix>:key:<key>`. Tag indexes are Redis sorted sets at `<prefix>:tag:<name>`, scored by each member's expiry in epoch ms.
- Staging and production must use different `NODE_REDIS_CACHE_PREFIX` values, or they will read each other's cached entries.
- `NODE_REDIS_CACHE_ENABLED=0` is a kill switch for debugging stale cache without tearing down Redis.
- A tag index is pruned of expired members on every write (`ZREMRANGEBYSCORE`). Its own TTL is kept at least as long as its newest member, using two `EXPIRE` modes: `NX` and `GT` (Redis 7+).
- The mandatory `'error'` listener on the client prevents an unhandled EventEmitter error from crashing the process.
- A new client is built on each connect attempt rather than reused across failed ones. `isReady` is used rather than `isOpen`, so a dropped client is replaced.
- Callers can't distinguish a miss from a Redis failure or a disabled cache.
