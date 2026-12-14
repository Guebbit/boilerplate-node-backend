---
source: src/infrastructure/observability/metrics-database.ts
source_sha256: 4561f16705dd8ecd8dfbee61e6131ea5488fe9f5d009864d252d3dcfae49343f
context_sha256: baf643ab6bed3d5169fa9244c9af590bd592a4e31c4ae1e7e72817588723b914
generated_at: 2026-12-14T07:58:01.886980+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/metrics-database.ts

## Purpose
Defines the Prometheus metrics for the database layer. It currently holds a single counter for queries that mongod killed at their `maxTimeMS` limit. Such a timeout is returned as a 503, the same as an outage, so this separate series lets the 5xx alert tell "slow" from "down".

## Key elements
- `queryTimeoutsTotal`: a `prom-client` `Counter`. It counts queries mongod stopped at `maxTimeMS` (error 50), "counted where the answer is derived". It has no labels. Its config is spread from `counterConfig(infrastructureMetricData.queryTimeoutsTotal)`. It is registered on `metricsRegistry`.

## Relationships
- `src/infrastructure/observability/metrics-registry.ts`: supplies `metricsRegistry`, the only registry this counter is registered on.
- `src/infrastructure/observability/metric-config.ts`: supplies `counterConfig`, which turns the metric data into `Counter` options.
- `src/app/error-handling.ts` and `src/infrastructure/http/errors.ts` (and its test, `tests/unit/infrastructure/http/errors.test.ts`) are graph neighbors, but this file does not import them. Its comments say the counter is incremented "where the answer is derived", and it relates to the 503 response for timeouts. The increment site is not visible in this file.

## Notes
- A rate above zero means either a query shape is too slow for the limit or the database is saturated.
- The counter is deliberately unlabelled. The comment says the log line carries the operation name.
- The metric definition comes from `infrastructureMetricData` in a generated module, `@infrastructure/observability/metrics.generated`.
- The file imports `metricsRegistry` through a relative path and the other two modules through the `@infrastructure` alias.
- Docs: `docs/understand/observability-layer.md#the-layer-in-one-table`.
