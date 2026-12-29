---
source: src/infrastructure/adapters/limits-redis.ts
source_sha256: d2c6500517b87030d7e87cb3903ac7f63a289ed5a6ebc826989a53cbc976d4e5
context_sha256: 30b2c4119522a6dc01c0fd0e237c54a1b9a5bfe7501f4484c07873a2f3c8fb41
generated_at: 2026-12-29T05:15:12.669705+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/limits-redis.ts

## Purpose
Manages the connection to the `limits` Redis, a separate instance from the response cache that must not evict keys (`noeviction`). It holds rate-limit counters and single-use claims, such as a spent ALTCHA solution. The cache runs `allkeys-lru`, so a dropped counter would reset a budget and a dropped claim would make a solution replayable. Keeping them on their own instance prevents that.

## Key elements
- `limitsKeyPrefix()` returns `NODE_RATE_LIMIT_REDIS_PREFIX` from `rateLimitConfig()`. It is the key namespace for everything on this instance, separate from the cache prefix.
- `limitsRedisUrl()` returns `NODE_RATE_LIMIT_REDIS_URL`, or `undefined` if unset. It never falls back to the cache's URL.
- `buildLimitsClient(url)` creates a Redis client through `createRedisClient` without connecting it. It attaches a no-op `'error'` listener, because an unhandled `'error'` event would crash the process.
- `sendToLimits(url, command)` sends one raw command and returns a `RedisReply`. It opens the shared connection on first use. If the command fails, it destroys the client, calls `forget()` and `reportUnavailable(error)`, then rethrows.
- `stopLimitsRedis()` closes the connection on shutdown. It does nothing if no connection was opened.
- `claimLimitsKey(key, seconds)` runs `SET <prefix>:claim:<key> 1 NX EX <seconds>`. It resolves to `'claimed'` for the single winner, `'taken'` for later callers, or `'unavailable'` if no URL is set or Redis fails. A failure is logged with `logger.warn`.
- `isLimitsKeyClaimed(key)` does a read-only `EXISTS` on the claim key. It returns `true` only if Redis answers `1`, and `false` on a miss, with no URL, or on any failure.
- `connectionFor(url)` is internal. It lazily builds and memoises a single `ManagedConnection<RedisClient>` through `manageConnection`. The connection logs an error when Redis is unreachable and an info message when it recovers.

## Relationships
- **`redis.ts`** supplies `createRedisClient`, `closeRedisClient` and the `RedisClient` type.
- **`managed-connection.ts`** supplies `manageConnection` and `ManagedConnection`, which handle the connection lifecycle: memoised handle, deduplicated connect, and warn-once.
- **`logger.ts`** is used for the outage, recovery and claim-failure messages.
- **`http/config.ts`** supplies `rateLimitConfig()`, the source of the URL and prefix.
- **`rate-limit-store.ts`** and **`altcha-store.ts`** are the consumers that fit the stated purpose. Rate-limit counters need `sendToLimits` and the prefix (the `rate-limit-redis` `RedisReply` type is used here). The single-use ALTCHA claims use the claim helpers. The file's own docs describe both uses, but the code shown does not import either file.
- **`server-lifecycle.ts`** and **`scripts/ops/run-job.ts`** are the likely callers of `stopLimitsRedis` on shutdown.
- The three tests under `tests/unit/infrastructure/` cover this file and the store selection.

## Notes
- With no `NODE_RATE_LIMIT_REDIS_URL`, the in-process stores are used. Callers then keep per-process counters and claims.
- `getOrThrow` rejects when Redis is unreachable. This differs from the cache adapter, which resolves `undefined`. Each caller picks its own fallback, and the claim helpers degrade to `'unavailable'` or `false`.
- The underlying client is kept separate from `manageConnection`'s handle. A client still handshaking is reused, not replaced. node-redis rejects a second `connect()` racing the first with `Socket already opened`. A client is discarded only if its connect fails or the connection is closed or forgotten.
- Connection state is module-level, so there is one shared client per process, built from the first URL passed in.
- `Stryker disable` comments mark the log calls as excluded from mutation testing.
