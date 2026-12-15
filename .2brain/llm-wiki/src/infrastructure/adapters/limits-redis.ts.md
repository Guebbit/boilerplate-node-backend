---
source: src/infrastructure/adapters/limits-redis.ts
source_sha256: d2c6500517b87030d7e87cb3903ac7f63a289ed5a6ebc826989a53cbc976d4e5
context_sha256: 62d649441ad18dba0b35cd6cbf5359052995f7210aecd6803e90bc5e7b5d4fe7
generated_at: 2026-12-14T10:33:31.504320+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/limits-redis.ts

## Purpose
Manages the connection to the dedicated `limits` Redis instance, which holds data that must not be evicted: rate-limit counters and single-use claims (e.g. spent ALTCHA solutions). It is separate from the `allkeys-lru` cache Redis so cache pressure can never reset a budget or make a solution replayable. There is deliberately no fallback to the cache's URL.

## Key elements
- `limitsKeyPrefix()` — returns `NODE_RATE_LIMIT_REDIS_PREFIX` from `rateLimitConfig()`. It is separate from the cache prefix so the cache can be rotated or flushed without affecting limits.
- `limitsRedisUrl()` — returns `NODE_RATE_LIMIT_REDIS_URL`, or `undefined` when unset. Unset means the in-process stores are used.
- `buildLimitsClient(url)` — creates a Redis client via `createRedisClient` without connecting it. It attaches a no-op `'error'` listener, since an unhandled node-redis error event would crash the process.
- `connectionFor(url)` (internal) — lazily builds and memoises a single `ManagedConnection<RedisClient>` through `manageConnection`.
  - It reuses the same client across connect attempts, and only drops it when `connect()` fails or on close/forget.
  - Messages: logs an error-level "unreachable" message when unavailable, and an info message on recovery.
- `sendToLimits(url, command)` — sends a raw command through the shared connection and returns a `RedisReply`. On failure it destroys the client, forgets the connection, reports unavailability and rethrows.
- `stopLimitsRedis()` — closes the connection on shutdown. It is a no-op if the connection was never opened.
- `claimLimitsKey(key, seconds)` — runs `SET <prefix>:claim:<key> 1 NX EX <seconds>`. It resolves to `'claimed'`, `'taken'` or `'unavailable'` (no URL, or the command failed; a warning is logged).
- `isLimitsKeyClaimed(key)` — read-only `EXISTS` on the claim key. It returns `true` only if Redis confirms the claim, and `false` on a miss, no URL or failure.

## Relationships
- Uses `src/infrastructure/adapters/redis.ts` (`createRedisClient`, `closeRedisClient`, `RedisClient`) to build and close clients.
- Uses `src/infrastructure/adapters/managed-connection.ts` (`manageConnection`) for memoisation, deduplicated connect and warn-once behaviour.
- Reads the URL and prefix from `rateLimitConfig()` in `src/infrastructure/http/config.ts`.
- Logs through `src/infrastructure/adapters/logger.ts`.
- Its exports are likely consumed by the neighbouring rate-limit store (`src/infrastructure/http/middlewares/rate-limit-store.ts`) and by `src/infrastructure/adapters/antibot-providers/altcha-store.ts`, which use the shared connection and the claim helpers. `src/infrastructure/runtime/server-lifecycle.ts` is the likely caller of `stopLimitsRedis` on shutdown. These consumers are not visible in this file.
- Covered by `tests/unit/infrastructure/adapters/limits-redis.test.ts` and the rate-limit-store tests under `tests/unit/infrastructure/http/middlewares/`. `scenarios/support/demo.ts` and `scenarios/support/scripted-environment.ts` also relate to it in the graph.

## Notes
- Failure policy: `sendToLimits` rejects, but the claim helpers swallow errors and return `'unavailable'` or `false`. The caller then keeps its in-process floor, so budgets and claims become per-process while Redis is down.
- A single client is shared by all limiters and claims. node-redis rejects a second concurrent `connect()` with `Socket already opened`, so the client is reused across attempts instead of being recreated each time, unlike the cache adapter.
- `isEnabled` is always `true`, because the connection only exists when a URL is configured.
- Unlike the cache, `getOrThrow` rejects rather than resolving `undefined`.
- The `// Stryker disable` comments exclude the log calls from mutation testing.
