---
source: src/infrastructure/observability/metrics-database.ts
source_sha256: 4561f16705dd8ecd8dfbee61e6131ea5488fe9f5d009864d252d3dcfae49343f
context_sha256: baf643ab6bed3d5169fa9244c9af590bd592a4e31c4ae1e7e72817588723b914
generated_at: 2026-12-14T10:49:17.360412+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/metrics-database.ts

## Purpose
Defines the Prometheus metrics for the database layer. It currently holds a single counter for queries that mongod stopped at their time limit. Such a query surfaces as a 503, the same as an outage. Without its own series, the 5xx alert cannot tell "slow" from "down".

## Key elements
- `queryTimeoutsTotal`: a `prom-client` `Counter` that counts queries stopped at `maxTimeMS` (mongod error 50).
  - It has no labels. The operation name is carried by the log line, not the metric.
  - Its config is built with `counterConfig(infrastructureMetricData.queryTimeoutsTotal)`.
  - It registers on `metricsRegistry`.
  - A rate above zero means a query shape is too slow for the limit, or the database is saturated.

## Relationships
- `src/infrastructure/observability/metrics-registry.ts`: supplies `metricsRegistry`, the only registry the counter is registered on.
- `src/infrastructure/observability/metric-config.ts`: supplies `counterConfig`, which turns generated metric data into the counter's constructor options.
- The doc comment says the counter is incremented "where the answer is derived", meaning where error 50 is detected. This file does not do the incrementing. `src/app/error-handling.ts` and `src/infrastructure/http/errors.ts` are graph neighbors, but this file does not import them.

## Notes
- Metric definitions come from generated data (`infrastructureMetricData`, imported from `@infrastructure/observability/metrics.generated`), not from literals here. Edit the source of that data to change the name or help text.
- The file mixes a relative import (`./metrics-registry`) with alias imports (`@infrastructure/...`).
- Further background is in `docs/understand/observability-layer.md#the-layer-in-one-table`.
