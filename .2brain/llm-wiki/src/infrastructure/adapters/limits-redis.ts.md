---
source: src/infrastructure/adapters/limits-redis.ts
source_sha256: d2c6500517b87030d7e87cb3903ac7f63a289ed5a6ebc826989a53cbc976d4e5
context_sha256: 30b2c4119522a6dc01c0fd0e237c54a1b9a5bfe7501f4484c07873a2f3c8fb41
generated_at: 2026-12-29T06:02:30.416080+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/limits-redis.ts

## Purpose
Manages the connection to the `limits` Redis instance. This instance holds data that must not be evicted: rate-limit counters and single-use claims, such as a spent ALTCHA solution. Eviction happens per Redis instance. The response cache runs `allkeys-lru` and could drop these keys under pressure, which would reset budgets or make solutions replayable. So they live on a separate `noeviction` instance. There is no fallback to the cache's URL. If `NODE_RATE_LIMIT_REDIS_URL` is unset, the in-process stores are used.

## Key elements
- `limitsKeyPrefix()` returns `NODE_RATE_LIMIT_REDIS_PREFIX` from `rateLimitConfig()`. It is separate from the cache prefix, so rotating or flushing the cache never resets budgets or reopens claims.
- `limitsRedisUrl()` returns `NODE_RATE_LIMIT_REDIS_URL`, or `undefined` if none is configured. A blank value counts as unset.
- `buildLimitsClient(url)` creates a client with `createRedisClient` but does not connect it. It attaches a no-op `'error'` listener, because an unhandled `'error'` event on the EventEmitter would crash the process.
- `connectionFor(url)` is internal. It lazily builds and memoises a single `ManagedConnection<RedisClient>` via `manageConnection`.
  - It keeps its own `redisClient` reference, so a half-handshaken client is reused. A second `connect()` racing the first would fail with `Socket already opened`.
  - On a connect failure it destroys the client and clears the reference.
  - `forget` and `close` also clear the reference.
  - Its unavailable message is logged at `error` level. `onRecovered` logs an info message.
- `sendToLimits(url, command)` sends a raw command and returns `Promise<RedisReply>`. It rejects if Redis is unreachable. If the command fails, it destroys the client, calls `forget()` and `reportUnavailable(error)`, and rethrows.
- `stopLimitsRedis()` stops the connection on shutdown. It does nothing if no connection was opened.
- `claimLimitsKey(key, seconds)` runs `SET <prefix>:claim:<key> 1 NX EX <seconds>`. It resolves to `'claimed'` for the single winner, `'taken'` for later callers, or `'unavailable'` if no URL is set or the call fails. A failure is logged as a warning.
- `isLimitsKeyClaimed(key)` is a read-only `EXISTS` check. It returns `true` only if Redis replies `1`. It returns `false` on a miss, with no URL, or on any failure.

## Relationships
- **`redis.ts`** supplies `createRedisClient`, `closeRedisClient` and the `RedisClient` type.
- **`managed-connection.ts`** supplies `manageConnection` and `ManagedConnection`. These handle the memoised handle, deduplicated connect and warn-once behaviour.
- **`logger.ts`** is used for the recovery, claim-failure and lookup-failure messages.
- **`http/config.ts`** supplies `rateLimitConfig()`, the source of the URL and prefix.
- **`rate-limit-store.ts`** is a neighbor in the graph. Based on the file's header, rate-limit counters are among the data stored here.
- **`antibot-providers/altcha-store.ts`** is a neighbor in the graph. Based on the file's header, single-use ALTCHA claims are among the data stored here.
- **`server-lifecycle.ts`** and **`scripts/ops/run-job.ts`** are neighbors in the graph. Based on the file's role, they are likely where `stopLimitsRedis` is called on shutdown.
- **Tests** are in `limits-redis.test.ts`, `rate-limit-store-selection.test.ts` and `rate-limit-store.test.ts`.

## Notes
- Unlike the cache adapter, `getOrThrow` rejects instead of resolving `undefined`. Each caller picks its own safe fallback.
- Both claim helpers degrade to "unavailable" or `false` rather than throwing. Callers keep an in-process floor.
- While Redis is down, budgets count per process and claims are per process.
- The `Stryker disable` comments exclude the logging lines from mutation testing.
