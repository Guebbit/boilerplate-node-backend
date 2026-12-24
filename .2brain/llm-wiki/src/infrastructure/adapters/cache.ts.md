---
source: src/infrastructure/adapters/cache.ts
source_sha256: 0aec56a87750abac74ab2efbbbd69cb0852913263304f35819ca5ed2049a34d0
context_sha256: 52566c1a51196403b3fd7e4fb6c84322e4a57d87983d6485cd5fdacd2c1fbe93
generated_at: 2026-12-24T04:20:30.190884+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/cache.ts

## Purpose
A Redis cache adapter that works as an opaque byte store with tag-based invalidation. Every function fails open: if Redis is unreachable or caching is disabled, the app keeps serving without a cache and doesn't error. This module doesn't decide what gets cached (today, HTTP responses) or how it's serialized. Callers decide that.

## Key elements
- `cacheState()` returns the connection's `DependencyStatus` for `GET /observability/health`. It reads memoised state and does no I/O.
- `startCache()` warms the connection at boot so the first request doesn't pay the connect cost. A missing Redis must not block the server from listening.
- `stopCache()` closes Redis gracefully and forgets the client.
- `getCacheValue(key)` reads one value. It resolves `undefined` on a miss, a failure, or when caching is disabled.
- `getCacheValues(keys)` reads many values with `MGET`. It returns one slot per key, in order.
- `deleteCacheValues(keys)` deletes entries by key with a variadic `DEL`. It never rejects.
- `setCacheValue(key, value, ttlSeconds, tags?)` stores a value with `EX` TTL and indexes it under each tag. It never rejects. A TTL of `<= 0` is a no-op.
- `indexUnderTag(...)` is an internal (non-exported) helper. It adds the key to the tag's sorted set, scored by expiry in epoch ms, and prunes already-expired members first with `zRemRangeByScore`. It then extends the index's TTL using two expiry commands (`NX` and `GT` modes).
- Internal `isCacheEnabled`, `cacheConnection` and `prefix` are not exported:
  - `isCacheEnabled` is true when a Redis URL is configured and `NODE_REDIS_CACHE_ENABLED` is set.
  - `cacheConnection` is built with `manageConnection`.
  - `prefix` namespaces keys with `NODE_REDIS_CACHE_PREFIX`.

## Relationships
- `managed-connection.ts` supplies `manageConnection` and `DependencyStatus`. It handles the connection lifecycle (memoising, sharing the in-flight connect, warning once). This file supplies the Redis-specific `isEnabled`, `isReady`, `connect` and `close` hooks.
- `redis.ts` supplies `createRedisClient`, `closeRedisClient`, `configuredRedisUrl` and the `RedisClient` type.
- `config.ts` supplies `redisConfig()` (`NODE_REDIS_CACHE_ENABLED`, `NODE_REDIS_CACHE_PREFIX`).
- `logger.ts` receives warnings on failed reads, writes and deletes.
- `metrics-cache.ts` supplies `cacheInvalidationFailuresTotal`, imported here. The visible part of the file doesn't show where it is used.
- The remaining neighbors are probably consumers of this module. That includes `process-boot.ts`, `src/infrastructure/http/middlewares/cache.ts`, `scripts/db/cache-clear.ts` and the scenarios. I can't confirm this from the visible content.

## Notes
- Key layout: cached values are Redis strings at `<prefix>:key:<key>`. Tag indexes are sorted sets at `<prefix>:tag:<tag>`.
- Staging and production need different `NODE_REDIS_CACHE_PREFIX` values, or they will read each other's entries.
- `NODE_REDIS_CACHE_ENABLED=0` is a kill switch for debugging a stale cache without tearing down Redis.
- The client registers an `'error'` listener because an unhandled node-redis `'error'` event would crash the process.
- `isReady` is used rather than `isOpen`, so a dropped client is replaced instead of being handed back dead.
- A fresh client is built for each connection attempt, and failed attempts aren't reused.
- Tags are filtered of empty strings and de-duplicated before indexing.
- Because failures are swallowed, callers can't tell a miss from an outage.
- The `EX` option carries an `eslint-disable` for a deprecation, because node-redis still takes the flat `SET` options.
- Warning logs are wrapped in `Stryker disable/restore` comments for mutation testing.
- The `GT` mode of the expiry command requires Redis 7+.
