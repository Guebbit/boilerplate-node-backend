---
source: src/infrastructure/observability/metrics-http.ts
source_sha256: 3109091cb1e4a677cf1a7652f32fcaf6c3937dd39f1c8ac65a446449a210d7fc
context_sha256: 843a9e2042746f2160abeafa48fd42c0cf7bf7657a74145afb6306e63dc81df5
generated_at: 2026-12-29T06:09:38.879328+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/metrics-http.ts

## Purpose
Defines and records the Prometheus HTTP request metrics: a request counter, a duration histogram, an error counter and an in-flight gauge. These are always-on aggregates for dashboards and alerts, as opposed to per-request traces. The file only defines and records the metrics. The registry and `getPrometheusMetrics` live in `metrics-registry.ts`. The read-back that turns the counters into JSON for the overview endpoint lives in the observability module.

## Key elements
- `httpRequestsTotal` – Counter labelled by method, route and `status_code`. It is the base for rate and error-ratio queries.
- `httpRequestDuration` – Histogram in seconds, labelled by method and route only. It has no `status_code` label, to limit series count.
- `httpRequestErrorsTotal` – Counter for responses with status ≥ 400 (4xx and 5xx together). It duplicates `httpRequestsTotal` filtered by status. The comment says the `HighErrorRate` alert does not read it.
- `httpInflightRequests` – Unlabelled Gauge of requests currently being processed.
- `UNMATCHED_ROUTE` (`'unmatched'`) – Route label for requests that matched no route or were refused before routing, such as by a body guard.
- `getRouteLabel(request)` – Builds the route label from `routeTemplateOf(request)` plus `request.baseUrl`. It strips a trailing slash, except for the root path `/`. It returns `unmatched` when there is no template.
- `recordRequestMetric({ method, route, statusCode, durationMs })` – Increments the total counter, observes the duration (ms converted to seconds) and increments the error counter when `statusCode >= 400`.
- `incrementInflight()` / `decrementInflight()` – Adjust the in-flight gauge.

## Relationships
- Uses `routeTemplateOf` from `src/infrastructure/http/request.ts` to get the matched route template.
- Registers all four metrics on `metricsRegistry` from `metrics-registry.ts`.
- Builds each metric's configuration with `counterConfig`, `gaugeConfig` and `histogramConfig` from `metric-config.ts`. The definitions come from `infrastructureMetricData` in `metrics.generated`.
- The doc comment says `recordRequestMetric` and the in-flight helpers are called by the metrics middleware. `getRouteLabel` is called from a `finish` listener.
- `src/modules/observability/http-readback.ts` reads these counters to produce the overview JSON served by the `get-observability-metrics-overview` controller.
- `src/app/telemetry.ts` and `src/infrastructure/http/middlewares/request-logger.ts` are neighbours in the dependency graph. The file content doesn't show how they use it.
- Tests: `tests/unit/infrastructure/observability/metrics-http.test.ts`, with related coverage in `http-readback.test.ts`, `tests/unit/app/telemetry.test.ts` and `tests/integration/bad-bodies.test.ts`.

## Notes
- Cardinality is the main constraint. prom-client never evicts series, so the `route` label must be a matched template and never a raw request path. Otherwise scanners probing arbitrary paths would grow the registry without bound.
- `getRouteLabel` must be read after routing, because Express only populates `request.route` then. Callers use a `finish` listener.
- Every `incrementInflight()` needs exactly one `decrementInflight()`, including on error and client-abort paths. A missed decrement makes the gauge drift upward permanently.
- The histogram's buckets are roughly logarithmic, with finer resolution at the low end (5–25 ms) and a tail up to about 5 s.
