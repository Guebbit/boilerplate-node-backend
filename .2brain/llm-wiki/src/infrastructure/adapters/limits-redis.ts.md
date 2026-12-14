---
source: src/infrastructure/adapters/limits-redis.ts
source_sha256: d2c6500517b87030d7e87cb3903ac7f63a289ed5a6ebc826989a53cbc976d4e5
context_sha256: 62d649441ad18dba0b35cd6cbf5359052995f7210aecd6803e90bc5e7b5d4fe7
generated_at: 2026-12-14T07:42:56.004155+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/limits-redis.ts

## Purpose
Manages the connection to the `limits` Redis instance, which holds data that must not be evicted: rate-limit counters and single-use claims (e.g. a spent ALTCHA solution). Eviction is per Redis instance, and the response cache runs `allkeys-lru`, so these keys live on a separate `noeviction` instance. A flood of cache keys can't reset a budget or make a solution replayable.

## Key elements
- `limitsKeyPrefix()`: returns `NODE_RATE_LIMIT_REDIS_PREFIX` from `rateLimitConfig()`. It is separate from the cache prefix, so rotating or flushing the cache doesn't touch limits data.
- `limitsRedisUrl()`: returns `NODE_RATE_LIMIT_REDIS_URL`, or `undefined` if unset. It never falls back to the cache's URL. No URL means the in-process stores are used.
- `buildLimitsClient(url)`: creates an unconnected client via `createRedisClient` and attaches a no-op `'error'` listener, which is required to avoid crashing on unhandled emitter errors.
- `sendToLimits(url, command)`: sends a raw command, opening the shared connection on first use. On failure it destroys the client, calls `forget()`, calls `reportUnavailable(error)`, and rethrows. The reply is typed as `RedisReply` from `rate-limit-redis`.
- `stopLimitsRedis()`: closes the connection on shutdown. It does nothing if no connection was ever opened.
- `claimLimitsKey(key, seconds)`: a cross-replica single-use claim using `SET NX EX`. It resolves to `'claimed'` for the one winner, `'taken'` for later callers, or `'unavailable'` if no URL is configured or Redis fails.
- `isLimitsKeyClaimed(key)`: a read-only `EXISTS` check. It returns `true` only if Redis confirms the claim. It returns `false` on a miss, with no URL, or on any failure.

## Relationships
- Uses `src/infrastructure/adapters/managed-connection.ts` (`manageConnection`) for the connection lifecycle: memoised handle, deduped connect, and warn-once on unavailability.
- Uses `src/infrastructure/adapters/redis.ts` for `createRedisClient`, `closeRedisClient` and the `RedisClient` type.
- Reads the URL and prefix from `rateLimitConfig()` in `src/infrastructure/http/config.ts`.
- Logs through `src/infrastructure/adapters/logger.ts`.
- The rate-limit store (`src/infrastructure/http/middlewares/rate-limit-store.ts`) and the ALTCHA store (`src/infrastructure/adapters/antibot-providers/altcha-store.ts`) are the likely consumers of `sendToLimits`, `claimLimitsKey` and `isLimitsKeyClaimed`.
- `src/infrastructure/runtime/server-lifecycle.ts` is the likely caller of `stopLimitsRedis` at shutdown.
- Covered by `tests/unit/infrastructure/adapters/limits-redis.test.ts` and the rate-limit-store tests. `scenarios/support/demo.ts` and `scenarios/support/scripted-environment.ts` are also related.

## Notes
- **Fallback behaviour:** `getOrThrow` rejects instead of resolving `undefined`, unlike the cache adapter. Each caller chooses its own fallback. The claim helpers swallow errors, log a warning and degrade to in-process behaviour.
- **Single client kept across failed handshakes:** `connectionFor` keeps its own `redisClient` apart from the managed handle. node-redis rejects a second `connect()` racing the first with `Socket already opened`, so a new client per attempt isn't possible. A failed connect clears and destroys the client, and the next attempt builds a fresh one.
- **Memoised on first URL:** `limitsConnection` is a module-level singleton built from the first `url` passed to `connectionFor`. Later URLs are ignored until `forget()`.
- **Unavailability is logged at `error` level.** The message says budgets then count per process and claims are per process. Recovery logs an `info` message.
