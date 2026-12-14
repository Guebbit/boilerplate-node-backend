---
source: src/infrastructure/observability/metrics-rate-limit.ts
source_sha256: 4b0e1895eb795b9bde4b5f2d5915123067cbe171e4f2f70881bd210f0357b2df
context_sha256: 1e220849d5411ddfff7edcc6b47db905891fab5075d6b53a570505516fe9c077
generated_at: 2026-12-14T07:58:59.517507+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/metrics-rate-limit.ts

## Purpose
Defines the Prometheus counters for rate limiting. A log line is not alertable: an outage is logged once, but how many requests were served from the fallback or refused is a number. The counters are registered against the shared `metricsRegistry`, following the convention that each module has its own `metrics.ts`.

## Key elements
- `rateLimitStoreFallbackTotal` — a `Counter` of store operations that could not use the `limits` Redis, labeled by budget namespace. A rate above zero means a budget is counting only within one process (one budget per app copy, not per deployment), so a limit is weaker than configured.
- `rateLimitRefusalsTotal` — a `Counter` of requests a budget refused with a 429, labeled by budget namespace. It makes scanner or credential-stuffing activity visible, including against the global brake, which writes no audit entry. A sustained rate is the alert signal.

## Relationships
- `src/infrastructure/observability/metrics-registry.ts` supplies `metricsRegistry`, the registry both counters register on.
- `src/infrastructure/observability/metric-config.ts` supplies `counterConfig(...)`, which is spread into each `Counter` definition.
- `src/infrastructure/http/middlewares/rate-limit-store.ts` and `src/infrastructure/http/middlewares/rate-limit.ts` are the rate-limit code paths these metrics describe. The store-fallback and refusal counters correspond to their behavior. The exact increment call sites are not visible in this file.
- `tests/unit/infrastructure/http/middlewares/rate-limit-store-selection.test.ts` and `tests/unit/infrastructure/http/middlewares/rate-limit.test.ts` are the unit tests for those middlewares and are related through the dependency graph.

## Notes
- Label cardinality is bounded by design. Namespaces are literals declared on the budgets, never request data.
- The metric names, help text and labels come from the generated `infrastructureMetricData` (imported from `@infrastructure/observability/metrics.generated`), not from this file.
- Further context is in `docs/understand/observability-layer.md#the-layer-in-one-table`.
