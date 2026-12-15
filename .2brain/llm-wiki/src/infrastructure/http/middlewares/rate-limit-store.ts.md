---
source: src/infrastructure/http/middlewares/rate-limit-store.ts
source_sha256: 660a89326d26b25ef91a73ef1587d6e8431d37e446e8565a3b1b42f907b6b2ee
context_sha256: e7d271a7a76667917472176c418dfc17c923e2fb3d371448629b5e8baae874b8
generated_at: 2026-12-14T10:43:15.327523+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/rate-limit-store.ts

## Purpose
Provides the counter stores behind the rate limiters. `express-rate-limit`'s default in-process `Map` gives each process its own budget (`budget × processes` when scaled out). This file backs counters with the separate `limits` Redis instance so there is one shared budget, kept apart from the response cache so cache keys can't evict counters. It falls back to in-process memory when Redis fails. Nothing enforces that the limits Redis is configured; that is left to the operator.

## Key elements
- `SyncInitStore` (type): a `Store` whose `init` is typed as synchronous, which avoids floating-promise lint noise.
- `BREAKER_WINDOW_MS` / `breaker`: a single process-wide breaker (from `createBreaker`) with a 30 s window. After a Redis error, every budget skips Redis until the window ends and one request probes it again.
- `lazyRedisStore(namespace, url)`: a `RedisStore` that is only built on the first `increment`, so importing the module makes no connection.
  - Keys are prefixed `${limitsKeyPrefix()}:${namespace}:`.
  - Commands go through `sendToLimits(url, command)`.
  - It replays the saved `init` options (`windowMs`) onto the new store.
  - If `init` rejects, it logs an error and drops the failed store so the next request builds a fresh one.
- `failoverStore(namespace, primary)`: routes each operation to Redis while the breaker admits it. On any failure, or while the breaker is open, it serves from a `MemoryStore`, so the limit still holds per worker and fails secure. It increments `rateLimitStoreFallbackTotal{namespace}` on each fallback and pre-seeds that counter at 0. Only the call that opens the breaker logs a warning.
- `memoryStores` and `resetMemoryRateLimitCounters()` (exported): a registry of in-process `MemoryStore`s. The reset empties them all, for the demo `POST /__test/restore`.
- `plainStore(namespace)`: returns a registered `MemoryStore` if no limits Redis URL is configured, otherwise `failoverStore(lazyRedisStore(...))`.
- `liveHits(record)`: returns the hit count, or 0 if the window has ended. This stops `MemoryStore#get` from keeping a lockout alive past its time.
- `Escalation` (interface, exported): `{ limit, doublings }`.
- `escalatingStore(namespace, escalation)`: a lockout that doubles each time the same key hits the cap again.
  - It uses one `plainStore` per level (`${namespace}:x<level>`) with window `windowMs × 2^level`.
  - A separate `${namespace}:strikes` store holds the strike count. Its window outlasts the longest lockout.
  - `lockedLevel` checks levels from highest to lowest for a count over the limit.
  - `levelOf` returns the locked level, or else the level picked by strikes capped at `doublings`.
  - The level is recomputed from the counters on each call, so there is no per-key memory to grow.
  - The rest of this function is not visible in the provided content.

## Relationships
- `src/infrastructure/adapters/limits-redis.ts`: supplies `limitsRedisUrl`, `limitsKeyPrefix`, `buildLimitsClient` and `sendToLimits`, the connection and key namespace for the Redis stores.
- `src/infrastructure/adapters/redis.ts`: `closeRedisClient` is imported from here.
- `src/infrastructure/adapters/cache.ts`: `drainMatchingKeys` is imported from here. The visible portion does not show how it is used, but `clearRateLimitCounters` is referenced as owning Redis counter clearing.
- `src/infrastructure/adapters/logger.ts`: logs store init failures and the breaker-opening warning.
- `src/infrastructure/http/middlewares/store-breaker.ts`: `createBreaker` supplies the shared breaker (`admit`, `succeeded`, `failed`).
- `src/infrastructure/observability/metrics-rate-limit.ts`: `rateLimitStoreFallbackTotal` counts fallbacks per namespace.
- `src/infrastructure/http/middlewares/rate-limit.ts`: the limiters that use these stores.
- `scenarios/apply.ts` and `scenarios/support/demo.ts`: the demo restore flow that clears counters.
- Tests `rate-limit-store.test.ts`, `rate-limit-store-clear.test.ts`, `rate-limit-store-selection.test.ts` and `rate-limit-escalation.test.ts` cover the store, clearing, store selection and escalation.

## Notes
- Fallback counters are per process, so during a Redis outage the effective budget is per worker again.
- The `.catch()` on the deferred `init` is deliberate. Without it, a failure becomes an unhandled rejection. Dropping the failed store matters because `RedisStore` caches the rejected script-load promise.
- `increment` is always the first call on a lazy store, since nothing decrements or resets a key that hasn't been counted.
- Redis-backed stores are not in `memoryStores`; `clearRateLimitCounters` handles those, and `resetMemoryRateLimitCounters` handles only the in-process ones.
