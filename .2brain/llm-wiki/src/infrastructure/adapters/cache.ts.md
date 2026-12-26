---
source: src/infrastructure/adapters/cache.ts
source_sha256: 0aec56a87750abac74ab2efbbbd69cb0852913263304f35819ca5ed2049a34d0
context_sha256: 52566c1a51196403b3fd7e4fb6c84322e4a57d87983d6485cd5fdacd2c1fbe93
generated_at: 2026-12-24T23:41:28.727577+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/cache.ts

## Purpose
A Redis cache adapter that works as an opaque byte store with tag-based invalidation. Every function fails open. If Redis is unreachable or caching is disabled, calls resolve as a miss or no-op instead of erroring, so the app keeps serving without a cache. What gets cached (currently HTTP responses) and how it's serialized is left to callers.

## Key elements
- `cacheState()` returns the connection's `DependencyStatus` for `GET /observability/health`. It reads memoised state and does no I/O.
- `startCache()` warms the connection at boot. The boot sequence should not block on it.
- `stopCache()` closes Redis gracefully and forgets the client.
- `getCacheValue(key)` reads one value. It resolves `undefined` on a miss, a failure, or when caching is disabled.
- `getCacheValues(keys)` does a multi-read with `MGET`. It returns one slot per key, in order. Duplicate keys are read twice.
- `deleteCacheValues(keys)` deletes entries by key in a single `DEL`. It never rejects.
- `setCacheValue(key, value, ttlSeconds, tags = [])` stores a value with `EX` and indexes it under each tag. A TTL of `<= 0` means don't cache. Empty and duplicate tags are dropped. It never rejects.
- `indexUnderTag(...)` is an internal helper. It adds a key to a tag's sorted set, scored by the member's expiry in epoch ms. It first prunes already-expired members by score, using `zRemRangeByScore` from `-inf` to now. The visible text then describes two expiry calls (`NX` and `GT` modes) that keep the index alive at least as long as its newest member.
- Internal pieces:
  - `isCacheEnabled` requires a configured Redis URL and `NODE_REDIS_CACHE_ENABLED`.
  - `cacheConnection` is built with `manageConnection<RedisClient>`.
  - `prefix` namespaces keys.

## Relationships
- `managed-connection.ts`: `manageConnection` supplies the lifecycle, which covers memoising the client, sharing an in-flight connect, and warning once. This file only provides the Redis-specific `isEnabled`, `isReady`, `connect` and `close`.
- `redis.ts`: supplies `createRedisClient`, `closeRedisClient`, `configuredRedisUrl` and the `RedisClient` type.
- `config.ts`: `redisConfig()` provides `NODE_REDIS_CACHE_ENABLED` and `NODE_REDIS_CACHE_PREFIX`.
- `logger.ts`: logs warnings on failed reads, writes and deletes.
- `src/infrastructure/observability/metrics-cache.ts`: imports `cacheInvalidationFailuresTotal`. The visible part of the file doesn't show where it's used.
- The other listed neighbors (`src/infrastructure/http/middlewares/cache.ts`, `src/app/process-boot.ts`, `scripts/db/cache-clear.ts`, and so on) are related in the dependency graph. The visible part of the file doesn't show how they interact.

## Notes
- Keys are stored as `<prefix>:key:<key>`. Tag indexes are stored as `<prefix>:tag:<tag>`. Staging and production need different `NODE_REDIS_CACHE_PREFIX` values, or they will read each other's entries.
- `NODE_REDIS_CACHE_ENABLED=0` is a kill switch for debugging a stale cache. It leaves Redis itself up.
- Callers can't tell a miss from a Redis failure or from caching being disabled.
- The client's `'error'` listener (`reportUnavailable`) is mandatory. An unhandled `'error'` event on node-redis would crash the process.
- A new client is built for each connect attempt. A client that has dropped (`isReady` is false) is replaced.
- Zero-length key arrays short-circuit before any Redis call, because `DEL` with no arguments is a protocol error.
- The `GT` mode of expiry needs Redis 7+.
- `setCacheValue` uses the flat `EX` option, which is deprecated in node-redis. An eslint-disable comment marks this.
