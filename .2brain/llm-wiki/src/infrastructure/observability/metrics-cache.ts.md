---
source: src/infrastructure/observability/metrics-cache.ts
source_sha256: fac0ad7e5aa076dea5c1e158e60b35f7473c28abf41e7a28499e2701a5c179e3
context_sha256: 0ca0e0a4f19e26c52231284657fa12126c3d80a916868f21b0bf791faef6bbfd
generated_at: 2026-12-14T07:57:53.083761+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/metrics-cache.ts

## Purpose
Defines the Prometheus counters for the cache layer and registers them on the shared metrics registry. It exists because a log line is not alertable. The counters make cache failures and hit/miss behavior visible to monitoring.

## Key elements
- `cacheInvalidationFailuresTotal`: a `Counter` for invalidations that could not reach Redis, labelled by tag. When one fails, the write succeeds, the cached predecessor is not removed, and the stale response is served for the endpoint's full TTL. The response has already been sent by the time the failure is known, so a metric is the only possible action. A rate above zero means the cached catalogue is out of date.
- `cacheRequestsTotal`: a `Counter` of `setCache` lookups by outcome. It is the only hit/miss signal the cache has. The outcomes are:
  - `hit`: the entry is fresh.
  - `stale`: the entry is past soft expiry and is served from the old body.
  - `refresh`: the entry is past soft expiry and this caller won the rebuild claim.
  - `miss`: nothing is cached.

## Relationships
- `src/infrastructure/observability/metrics-registry.ts`: supplies `metricsRegistry`, which both counters register against (`registers: [metricsRegistry]`).
- `src/infrastructure/observability/metric-config.ts`: supplies `counterConfig(...)`, which builds each counter's options from the generated metric data.
- `src/infrastructure/adapters/cache.ts` and `src/infrastructure/http/middlewares/cache.ts`: the neighbors for the cache layer, along with their unit tests (`tests/unit/infrastructure/adapters/cache.test.ts`, `tests/unit/infrastructure/http/middlewares/cache.test.ts`). The counters are described in terms of invalidation to Redis and `setCache` branches. This file does not import them, and it does not show who increments the counters.

## Notes
- Label cardinality is bounded by construction. Invalidation tags are literals declared on routes, never request data. Request outcomes are the four literals produced by `setCache`'s own branches.
- Metric names, help text and label names come from generated metric data, not from this file.
- Follows the same registration pattern as each module's own `metrics.ts`. See `docs/understand/observability-layer.md#the-layer-in-one-table`.
