---
source: src/infrastructure/http/middlewares/rate-limit-store.ts
source_sha256: 660a89326d26b25ef91a73ef1587d6e8431d37e446e8565a3b1b42f907b6b2ee
context_sha256: adbaa72e135257891acf6937efb3a831bb9991eca5874353bcee2ad58d5cebf6
generated_at: 2026-12-14T07:52:35.140839+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/rate-limit-store.ts

## Purpose
Builds the counter stores used by the rate limiters. `express-rate-limit`'s default in-process `Map` gives each process its own budget (`budget × processes` when scaled out). This module backs counters with the separate `limits` Redis instance so there is one shared budget. If Redis fails, it falls back to an in-process `MemoryStore`. It does not refuse to boot without the limits Redis, because setting it up stays the operator's job.

## Key elements
- `SyncInitStore` (type): a `Store` whose `init` is typed as synchronous, which avoids floating-promise noise at call sites.
- `BREAKER_WINDOW_MS` (30 s) and the module-level `breaker` (from `createBreaker`): one breaker shared by every budget. After a store error, all budgets skip Redis for the window, then one request probes it again.
- `lazyRedisStore(namespace, url)`: a `RedisStore` that is built on the first `increment`, so importing the module makes no connection.
  - The key prefix is `limitsKeyPrefix():namespace:`, and commands go through `sendToLimits`.
  - It replays the `Options` it received in `init`.
  - If the store's own `init` rejects, it logs the error and drops the failed store so the next request builds a fresh one.
- `failoverStore(namespace, primary)`: routes each operation to Redis when the breaker admits it. On any failure it opens the breaker, logs once per outage, and serves the call from a `MemoryStore`. Each fallback call increments `rateLimitStoreFallbackTotal{namespace}`, which is pre-initialised to 0 at startup. The design is to fail secure (OWASP A10:2025).
- `memoryStores` and `resetMemoryRateLimitCounters()` (exported): the registry of in-process stores, and a function that resets all of them. It is intended for the demo-only `POST /__test/restore`.
- `plainStore(namespace)`: returns a plain `MemoryStore` (registered in `memoryStores`) when no limits URL is configured. Otherwise it returns `failoverStore(lazyRedisStore(...))`.
- `liveHits(record)`: a record's `totalHits`, or 0 once its `resetTime` has passed. This is needed because `MemoryStore#get` can return expired entries until its sweep runs.
- `Escalation` (exported interface): `{ limit, doublings }`.
- `escalatingStore(namespace, escalation)`: a store whose lockout doubles each time the same key hits the cap again.
  - It uses one `plainStore` per level (`namespace:x<level>`, window `windowMs × 2^level`) plus a `namespace:strikes` store.
  - `lockedLevel` checks levels from highest to lowest for a count above the limit.
  - `levelOf` returns the locked level if there is one, otherwise a level picked by the strike count and capped at `doublings`.
  - Level is recomputed from the counters on every call, so there is no per-key memory to grow.
  - The strikes store's window outlasts the longest lockout.
  - The rest of the implementation is not shown in the excerpt.

## Relationships
- `src/infrastructure/adapters/limits-redis.ts`: supplies `limitsRedisUrl`, `limitsKeyPrefix`, `buildLimitsClient` and `sendToLimits`, the connection and key prefix for the Redis stores.
- `src/infrastructure/adapters/redis.ts`: `closeRedisClient` is imported here.
- `src/infrastructure/adapters/cache.ts`: `drainMatchingKeys` is imported here. The comment on `memoryStores` points to `clearRateLimitCounters` for clearing the Redis-held counters.
- `src/infrastructure/adapters/logger.ts`: logs store init failures and outage warnings.
- `src/infrastructure/http/middlewares/store-breaker.ts`: provides `createBreaker` (`admit`, `succeeded`, `failed`).
- `src/infrastructure/observability/metrics-rate-limit.ts`: provides the `rateLimitStoreFallbackTotal` counter.
- `src/infrastructure/http/middlewares/rate-limit.ts`: the limiters that use these stores.
- `scenarios/apply.ts`, `scenarios/support/demo.ts`: related through the dependency graph. The demo restore relies on `resetMemoryRateLimitCounters`.
- Tests (`rate-limit-escalation`, `rate-limit-store-clear`, `rate-limit-store-selection`, `rate-limit-store`, `uploads`): cover escalation, clearing, store selection and the store itself.

## Notes
- The `.catch()` on the lazy store's `init` is deliberate. Without it, a failed Lua script load becomes an unhandled rejection. Keeping the failed `RedisStore` would also leave the limiter open until a restart, because it re-awaits the rejected promise.
- With Redis down, limits still hold but only per worker, not across processes.
- The `limits` Redis is a separate instance from the response cache, so cache keys cannot evict counters.
- Escalating budgets build several stores. Their in-process levels and strike counter are registered in `memoryStores` and cleared by `resetMemoryRateLimitCounters`. Redis-backed stores are not.
