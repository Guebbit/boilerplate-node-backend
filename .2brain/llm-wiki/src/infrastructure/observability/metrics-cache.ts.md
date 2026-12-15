---
source: src/infrastructure/observability/metrics-cache.ts
source_sha256: fac0ad7e5aa076dea5c1e158e60b35f7473c28abf41e7a28499e2701a5c179e3
context_sha256: 0ca0e0a4f19e26c52231284657fa12126c3d80a916868f21b0bf791faef6bbfd
generated_at: 2026-12-14T10:49:08.081104+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/metrics-cache.ts

## Purpose
Defines the Prometheus counters for the cache layer and registers them on the shared metrics registry. It exists because a log line is not alertable: silent cache failures and hit/miss behavior need to be visible as metrics.

## Key elements
- `cacheInvalidationFailuresTotal` — `Counter` for invalidations that could not reach Redis, by tag. A rate above zero means a write succeeded but its cached predecessor was not removed, so stale responses are served for the endpoint's full TTL. Tags are literals declared on routes, never request data, so label cardinality is bounded.
- `cacheRequestsTotal` — `Counter` for `setCache` lookups by outcome. It is the only hit/miss signal the cache has. The four outcomes:
  - `hit`: the entry is fresh.
  - `stale`: past soft expiry, served from the old body.
  - `refresh`: past soft expiry, and this caller won the rebuild claim.
  - `miss`: nothing is cached.

## Relationships
- `metrics-registry.ts` — supplies `metricsRegistry`, which both counters register against (`registers: [metricsRegistry]`).
- `metric-config.ts` — provides `counterConfig(...)`, which is spread into each `Counter` constructor.
- `src/infrastructure/http/middlewares/cache.ts` and `src/infrastructure/adapters/cache.ts` — the cache middleware and adapter are the cache code that this file's metrics describe, and their unit tests are neighbors in the graph. The file's comments reference `setCache` branches and tag invalidation, but the file does not show which module increments each counter.

## Notes
- This file only declares the counters. Increments happen elsewhere.
- Metric definitions come from `infrastructureMetricData` in a generated metrics module, passed to `counterConfig`.
- Registration follows the same pattern as each module's own `metrics.ts`.
- Label values are bounded by construction: invalidation tags are route-declared literals, and `cacheRequestsTotal` has just the four outcomes above.
- Because the stale response has already been sent by the time an invalidation failure is known, observability is the only possible action. The counter alerts; it does not recover.
