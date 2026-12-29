---
source: src/infrastructure/adapters/cache.ts
source_sha256: 0aec56a87750abac74ab2efbbbd69cb0852913263304f35819ca5ed2049a34d0
context_sha256: 38c5fb2ff84a4a46d5b95d256deb046fc547d7e498899be52427d8125c87ee19
generated_at: 2026-12-29T06:01:57.852784+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/cache.ts

## Purpose
A Redis cache adapter that works as an opaque byte store with tag-based grouping. Every function fails open. If Redis is unreachable or caching is disabled, calls resolve as a miss or a no-op instead of erroring, so the app keeps serving without a cache. This module doesn't decide what is cached (currently HTTP responses) or how it is serialized. Callers do that.

## Key elements
- `cacheState()` returns the connection's `DependencyStatus` for `GET /observability/health`. It reads memoised state and does no I/O.
- `startCache()` warms the connection at boot so the first request doesn't pay the connect cost. A missing Redis must not block the server from listening.
- `stopCache()` closes Redis gracefully and clears the client.
- `getCacheValue(key)` reads one value. It resolves `undefined` on a miss, a failure, or when caching is disabled.
- `getCacheValues(keys)` reads many values with one `MGET`. It returns one slot per key, in order.
- `deleteCacheValues(keys)` deletes keys with one variadic `DEL`. It never rejects. It is meant for entries that have no tag to clear them by.
- `setCacheValue(key, value, ttlSeconds, tags = [])` stores a value with an `EX` TTL and indexes it under each tag. A TTL of `<= 0` is a no-op. Empty tags are dropped and duplicates removed. Failures are logged and never rejected.
- `indexUnderTag` (internal) adds the key to the tag's sorted set. The set is scored by the entry's expiry in epoch ms, and expired members are pruned on each write. The index's own TTL is kept at least as long as its newest member. Per the file's comments, this takes two expiry commands: `NX` for a set with no TTL and `GT` to extend one (Redis 7+).
- `isCacheEnabled` (internal) is true only when a Redis URL is configured and `NODE_REDIS_CACHE_ENABLED` is on.
- `cacheConnection` (internal) is a single shared connection built with `manageConnection`. It is memoised, and its `isReady` check replaces a dropped client.

## Relationships
- Uses `managed-connection.ts` (`manageConnection`, `DependencyStatus`) for connection lifecycle: memoising, sharing in-flight connects, and warning once.
- Uses `redis.ts` (`createRedisClient`, `closeRedisClient`, `configuredRedisUrl`, `RedisClient`) to build, close, and locate the client.
- Uses `config.ts` (`redisConfig`) for `NODE_REDIS_CACHE_ENABLED` and `NODE_REDIS_CACHE_PREFIX`.
- Uses `logger.ts` to warn on read, write, and delete failures.
- Uses `observability/metrics-cache.ts` (`cacheInvalidationFailuresTotal`). It is imported in the visible part of the file, but the visible part doesn't show where it is used.
- The other neighbors (`http/middlewares/cache.ts`, `rate-limit-store.ts`, `process-boot.ts`, the `scripts/*` files, `image-store.ts`, `image.worker.ts`) are linked in the dependency graph. The visible part of the file doesn't show how they interact with it.

## Notes
- Keys are namespaced as `<prefix>:key:<key>` for values and `<prefix>:tag:<name>` for tag indexes. Environments that share a Redis (e.g. staging and production) need different `NODE_REDIS_CACHE_PREFIX` values, or they will read each other's entries.
- `NODE_REDIS_CACHE_ENABLED=0` is a kill switch for debugging a stale cache without tearing down Redis.
- The `error` listener on the client is mandatory. An unhandled `error` event on the node-redis `EventEmitter` would crash the process.
- A new client is built on each connect attempt, because a client that never finished connecting is not reused.
- Callers can't tell a miss from a Redis failure or a disabled cache.
- `getCacheValues` reads duplicate keys twice. Empty key arrays return early because `DEL` with zero arguments is a protocol error.
- The log calls are wrapped in `Stryker disable/restore` comments to exclude them from mutation testing.
- The file has an `eslint-disable` for the deprecated flat `EX` option, because node-redis still takes the flat `SET` options.
