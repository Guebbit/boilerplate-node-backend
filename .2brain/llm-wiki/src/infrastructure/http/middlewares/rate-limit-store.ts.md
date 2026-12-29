---
source: src/infrastructure/http/middlewares/rate-limit-store.ts
source_sha256: 81922699a64048f810a4171fbf5706a80664123a740e0fe91cebf56c9c07590c
context_sha256: c85dce57f2edd508f3f06a22e765c4c8ef23030279d64311a0e0d53f7d611cc0
generated_at: 2026-12-29T05:18:33.369190+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/rate-limit-store.ts

## Purpose
Builds the counter stores used by the rate limiters. `express-rate-limit`'s default store is an in-process `Map`, so each process has its own budget, and the effective budget becomes `budget × processes`. This file backs the counters with a dedicated `limits` Redis, which gives one shared budget across processes and instances. That Redis is a separate instance from the response cache, so a flood of cache keys can't evict a counter. Nothing refuses to boot without it. Setting it is left to the operator.

## Key elements
- `SyncInitStore`: a `Store` type whose `init` is typed as synchronous. This avoids floating-promise lint noise at call sites.
- `breaker`: a single process-wide breaker (`createBreaker(30_000)`). After a Redis store error, every budget skips Redis for 30 s, and then one request probes it again.
- `lazyRedisStore(namespace, url)`: a `RedisStore` that isn't built until the first `increment`. Importing the module therefore opens no connection. The options passed to `init` are saved and replayed once the store exists. The `.catch()` on that `init` is required to avoid unhandled rejections. A failed store is dropped so the next request builds a new one. Commands go through `sendToLimits(url, command)`, and keys are prefixed `limitsKeyPrefix():namespace:`.
- `failoverStore(namespace, primary)`: answers from Redis while it works and from a per-budget `MemoryStore` when it doesn't. The limit then holds per worker, so it fails secure. It checks `breaker.admit()` first and logs once per outage, on the call that opens the breaker. It increments `rateLimitStoreFallbackTotal`, pre-initialised to 0 so the `increase()` alert sees the first fallback.
- `memoryStores` and `resetMemoryRateLimitCounters()` (exported): the set of all in-process stores, and a function that resets them all. It exists for `POST /__test/restore` (demo profile only).
- `plainStore(namespace)`: returns a registered `MemoryStore` when no limits URL is configured. Otherwise it returns a `failoverStore` wrapping a `lazyRedisStore`.
- `liveHits(record)`: returns a record's hit count, or 0 once its window has ended. `MemoryStore#get` can still return expired entries until its sweep runs.
- `Escalation` (exported interface): `{ limit, doublings }`.
- `escalatingStore(namespace, escalation)`: a store whose lockout doubles each time the same key hits the cap again.
  - Each level is a separate plain store with window `windowMs × 2^level`.
  - A separate "strikes" store, whose window outlasts the longest lockout, picks the level. It also lets well-behaved keys be forgotten.
  - `lockedLevel` checks levels from highest to lowest for a count above the cap.
  - `levelOf` recomputes the level from the counters on every call, so there is no per-key memory to grow.

## Relationships
- `adapters/limits-redis.ts`: supplies `limitsRedisUrl`, `limitsKeyPrefix`, `buildLimitsClient` and `sendToLimits`, which carry the Redis connection and key prefix.
- `adapters/redis.ts`: imports `closeRedisClient`.
- `adapters/cache.ts`: imports `drainMatchingKeys`.
- `adapters/logger.ts`: logs store init failures and the first failure of an outage.
- `middlewares/store-breaker.ts`: provides `createBreaker`, the shared circuit breaker.
- `observability/metrics-rate-limit.ts`: provides the `rateLimitStoreFallbackTotal` counter.
- `middlewares/rate-limit.ts`: the neighbouring limiter module. Its code isn't visible here, so the exact call path is not shown.
- Tests in `tests/unit/infrastructure/http/middlewares/` (`rate-limit-store`, `-store-clear`, `-store-selection` and `-escalation`) and `tests/unit/infrastructure/http/uploads.test.ts` cover this module or its dependents.

## Notes
- The fallback is per process, so during a Redis outage the budget is again per worker.
- `lazyRedisStore` relies on `increment` always being called first. Nothing decrements or resets a key that hasn't been counted.
- Escalating budgets are in-memory too when no Redis is configured, and their stores are included in `resetMemoryRateLimitCounters`. Redis-backed stores are not, and are cleared by `clearRateLimitCounters`.
- `// Stryker disable/restore` comments around log calls exclude them from mutation testing.
