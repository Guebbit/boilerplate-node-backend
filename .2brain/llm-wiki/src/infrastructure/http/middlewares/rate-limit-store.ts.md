---
source: src/infrastructure/http/middlewares/rate-limit-store.ts
source_sha256: 81922699a64048f810a4171fbf5706a80664123a740e0fe91cebf56c9c07590c
context_sha256: 3366b2817196d56a5c123b43cf4804443d0d8c8f88d0b3910267ff0a13126d84
generated_at: 2026-12-29T06:06:38.799677+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/rate-limit-store.ts

## Purpose
Provides the counter stores used by the rate limiters. `express-rate-limit`'s default store is an in-process `Map`, so with several processes the effective budget becomes `budget × processes`. This module backs counters with the separate `limits` Redis instance, which gives one shared budget across processes and instances. Being a separate instance from the response cache, a flood of cache keys can't evict a counter. When Redis is unavailable, it falls back to in-process memory counters.

## Key elements
- **`SyncInitStore`** (type): a `Store` whose `init` is typed as synchronous (`express-rate-limit` types it `void | Promise<void>`, which makes call sites look like floating promises).
- **`breaker`** (internal): one process-wide breaker created with `createBreaker(30_000)`. Every budget shares it because they all count in the same Redis.
- **`lazyRedisStore(namespace, url)`** (internal): wraps a `RedisStore` that is only constructed on the first `increment`, so importing the module makes no connection. The key prefix is `${limitsKeyPrefix()}:${namespace}:`, and commands go through `sendToLimits(url, command)`. It replays the received `options` into `RedisStore.init`. A failed init is logged and the store is dropped, so the next request builds a fresh one.
- **`failoverStore(namespace, primary)`** (internal): routes each operation to `primary` while the breaker admits it. On failure it opens the breaker and serves from a `MemoryStore`, incrementing `rateLimitStoreFallbackTotal` (initialised to 0 at startup). The failure is logged only by the call that opens the breaker.
- **`memoryStores`** (internal): a set of all in-process `MemoryStore`s built by `plainStore`.
- **`resetMemoryRateLimitCounters()`** (exported): calls `resetAll()` on every tracked memory store. It exists for `POST /__test/restore` (demo profile only).
- **`plainStore(namespace)`** (internal): returns a tracked `MemoryStore` if no `limits` Redis URL is configured. Otherwise it returns a failover store over a lazy Redis store.
- **`liveHits(record)`** (internal): returns a record's hit count, or 0 once its window has ended. `MemoryStore#get` still returns expired entries until its sweep runs.
- **`Escalation`** (exported interface): `{ limit, doublings }`, the cap and how many times the lockout may double.
- **`escalatingStore(namespace, escalation)`** (internal): a store whose lockout doubles each time the same key hits the cap again. It uses one plain store per level (window `windowMs × 2^level`, keys `${namespace}:x${level}`) plus a `strikes` store. A key counts at the level where it is currently locked, otherwise at the level its strikes select (capped at `doublings`). The level is recomputed from the counters on every call, so there is no per-key memory to grow.

## Relationships
- **`adapters/limits-redis`**: supplies `buildLimitsClient`, `limitsKeyPrefix`, `limitsRedisUrl` and `sendToLimits`. The URL decides Redis or memory, and `sendToLimits` carries the Redis commands.
- **`adapters/redis`**: `closeRedisClient` is imported from here.
- **`adapters/cache`**: `drainMatchingKeys` is imported from here.
- **`adapters/logger`**: logs init failures (error) and the breaker opening (warn).
- **`middlewares/store-breaker`**: `createBreaker` provides the `admit`, `succeeded` and `failed` calls used for failover.
- **`observability/metrics-rate-limit`**: `rateLimitStoreFallbackTotal` counts fallbacks, labelled by `namespace`.
- **`middlewares/rate-limit`**: the limiter middleware that uses these stores. This is the counterpart neighbor in the dependency graph.
- **Tests**: `rate-limit-store`, `rate-limit-store-clear`, `rate-limit-store-selection` and `rate-limit-escalation` unit tests cover this module.

## Notes
- Nothing refuses to boot without the limits Redis. Copies can't be detected from inside a process, so setting it is the operator's job.
- The fallback is deliberately fail-secure (OWASP A10:2025). Limits still hold, but per worker rather than globally.
- The `.catch()` on the fire-and-forget `RedisStore.init` is needed to avoid unhandled rejections.
- `resetMemoryRateLimitCounters` doesn't touch Redis-backed counters. The comments say `clearRateLimitCounters` owns those.
