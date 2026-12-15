---
source: src/modules/observability/controllers/get-observability-metrics-overview.ts
source_sha256: bb6cdd516c85a12813ee371dbe6eab3f5a77b4d79b35be0f00a489934c9c649b
context_sha256: 3588e6cfa4171426c6fa5722882fc841d8aa5aedd23009b7259435a7c6f30fcd
generated_at: 2026-12-14T12:08:40.664544+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/controllers/get-observability-metrics-overview.ts

## Purpose
Express controller for `GET /observability/metrics/overview`. It gathers HTTP, auth, database and process metrics from the shared prom-client registry and returns them as one `ObservabilityMetricsSummary`. Domain counters are looked up by metric name instead of being imported. This keeps the observability module independent of the domains it reports on, so deleting one of those domains doesn't break compilation here.

## Key elements
- `getObservabilityMetricsOverview(request, response)` is the exported handler. It runs all reads in a single `Promise.all`:
  - HTTP request counters (`getHttpRequestCounters`) and latency percentiles (`getLatencyPercentiles`).
  - The in-flight gauge (`httpInflightRequests.get()`).
  - The counters `auth_login_total`, `auth_signup_total` and `db_client_operation_duration_seconds`.
  - `observabilityService.readFigures()`.

  It then builds the summary and sends it with `successResponse`. Errors go to `catchAs(response, 'getObservabilityMetricsOverview')`.
- `readCounter(name)` calls `metricsRegistry.getSingleMetric(name)` and returns its `values`. If the metric isn't registered, or has no `values`, it returns `[]`. A missing metric is treated as normal, meaning the owning module isn't in this build, and the row reports zero.
- `histogramCounts(values)` keeps only samples whose `metricName` ends in `_count`. This leaves out the bucket, `_sum` and `+Inf` rows, which would inflate totals.
- `sumByLabels(values, filter)` sums sample values whose labels all match `filter`.
- `MetricSample` is the local interface for one sample (`value`, `labels`).

## Relationships
- `@infrastructure/http/response` supplies `successResponse`. `@infrastructure/http/controller` supplies `catchAs`.
- `@infrastructure/observability/metrics-registry` supplies `metricsRegistry`, which `readCounter` queries. `metrics-http` supplies the `httpInflightRequests` gauge.
- `../http-readback` supplies `getHttpRequestCounters`, `getLatencyPercentiles` and `sumMetricValues`.
- `../services` supplies `observabilityService`. The controller uses `readFigures()` and `processSnapshot()`, which provides `uptimeSeconds` and `memory`.
- `@types` supplies the `ObservabilityMetricsSummary` response type.
- `src/modules/observability/routes.ts` is the neighbor that wires this handler to its route. `src/modules/observability/tests/unit/metrics-overview.support.ts` is a test-support neighbor. Neither is referenced in this file's code.

## Notes
- The response has these sections:
  - `http`: totals, `errorRate`, `inFlight` and `latencyMs` (p50 and p95).
  - `auth`: `loginSuccess`, `loginFailure` and `signupSuccess`, filtered by the `status` label.
  - `database`: `queriesTotal` and `errorsTotal`, which counts samples with label `outcome === 'error'`.
  - `process`.
  - `timestamp`, an ISO string.
- `errorRate` is `0` when `totalRequests` is `0`, so it never divides by zero.
- `figures` is spread in only when `readFigures()` returns a truthy value. It is absent otherwise, never `[]`.
- The metric names `auth_login_total`, `auth_signup_total` and `db_client_operation_duration_seconds` are hardcoded strings. They must match the names registered elsewhere, and the compiler won't flag a mismatch.
