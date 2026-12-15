---
source: src/infrastructure/observability/metrics-rate-limit.ts
source_sha256: 4b0e1895eb795b9bde4b5f2d5915123067cbe171e4f2f70881bd210f0357b2df
context_sha256: 5df7d07d7d139d503361555aab18c535d93725a903fd38fe26542c50850351e8
generated_at: 2026-12-14T10:50:19.381439+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/metrics-rate-limit.ts

## Purpose
Defines the two Prometheus counters for rate limiting. A log line is not alertable: an outage is logged once, but how many requests were served from the fallback or refused is a number. Both counters register against the shared `metricsRegistry`, like each module's own `metrics.ts`.

## Key elements
- `rateLimitStoreFallbackTotal`: a `Counter` of store operations that could not use the `limits` Redis, labelled by budget namespace. It shows a budget counting in this process alone (one budget per app copy, not one per deployment). A rate above zero means a limit is weaker than configured.
- `rateLimitRefusalsTotal`: a `Counter` of requests a budget refused with a 429, labelled by budget namespace. It shows a scanner or credential-stuffing run against one budget, including the global brake, which writes no audit entry. A sustained rate is the alert signal.

## Relationships
- `metrics-registry.ts`: supplies `metricsRegistry`, the registry both counters register on.
- `metric-config.ts`: supplies `counterConfig(...)`, which is spread into each `Counter` constructor.
- `rate-limit-store.ts` and `rate-limit.ts` (HTTP middlewares): the counters' domain. The fallback counter concerns the `limits` Redis store and the refusal counter concerns 429s, so these are presumably where they are incremented. The incrementing code is not visible in this file.
- Tests (`rate-limit.test.ts`, `rate-limit-store-selection.test.ts`, `api-key-refusals.test.ts`, `mail-recipient-budget.test.ts`): graph neighbors that relate to this file. This file does not show what they assert.

## Notes
- The namespace label is bounded by construction. Namespaces are literals declared on the budgets, never request data, so label cardinality stays fixed.
- Metric names, help text and labels come from a generated metric-data module (`infrastructureMetricData`), not from this file.
- The file's `@see` points to `docs/understand/observability-layer.md#the-layer-in-one-table`.
