---
source: src/infrastructure/observability/metrics-http.ts
source_sha256: 200464f5e96a9fd8178d1354080785e5d133a06c1e78909bef309706222adca0
context_sha256: 0c6c432bdc90c51443c0628fd3e6fb9843f5067a06c67bdcf3fa1d9e52ef56dc
generated_at: 2026-12-14T10:49:32.497759+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/metrics-http.ts

## Purpose
Defines and records the Prometheus HTTP request metrics: a request counter, a duration histogram, an error counter, and an in-flight gauge. These are aggregate, always-on signals for dashboards and alerts, as opposed to per-request traces. The registry itself and `getPrometheusMetrics` live in `metrics-registry.ts`. The read-back that turns these counters into JSON for the overview endpoint lives in the observability module. This file only defines and records the metrics.

## Key elements
- `httpRequestsTotal` — `Counter` labelled by method, route and `status_code`. It is the numerator for rate and error-ratio calculations.
- `httpRequestDuration` — `Histogram` of request duration in seconds. It is labelled by method and route only, with no `status_code`.
- `httpRequestErrorsTotal` — `Counter` for 4xx/5xx responses, using the same labels as `httpRequestsTotal`. It is redundant with that counter filtered by status. The `HighErrorRate` alert does not read it.
- `httpInflightRequests` — unlabelled `Gauge` of requests currently being processed.
- `UNMATCHED_ROUTE` — the constant `'unmatched'`, used as the route label when no route matched.
- `getRouteLabel(request)` — builds the route label from `routeTemplateOf(request)` plus `request.baseUrl`. It strips a trailing slash, except for the root path `/`. It returns `unmatched` when nothing matched.
- `recordRequestMetric({ method, route, statusCode, durationMs })` — records one completed request. It increments the total counter, observes the duration (ms converted to seconds) and increments the error counter when `statusCode >= 400`.
- `incrementInflight()` / `decrementInflight()` — adjust the in-flight gauge.

## Relationships
- `metrics-registry.ts` — every metric registers on its `metricsRegistry`.
- `metric-config.ts` — `counterConfig`, `gaugeConfig` and `histogramConfig` build each metric's options from the generated infrastructure metric data.
- `request.ts` — supplies `routeTemplateOf`, which `getRouteLabel` uses.
- `request-logger.ts` and `telemetry.ts` are graph neighbors of this file. The source shown does not say how they use it. The docs say the metrics middleware calls `recordRequestMetric` on the `finish` event.
- `http-readback.ts` and the `get-observability-metrics-overview` controller — the readback turns these counters into the overview endpoint's JSON.
- Tests: `metrics-http.test.ts`, `http-readback.test.ts`, `telemetry.test.ts` and `ops-rules-schemas.test.ts` are related tests.

## Notes
- **Cardinality.** `route` is always the matched Express template, never the requested path. prom-client never evicts series, so labels derived from arbitrary paths would grow the registry without bound.
- **Timing.** `getRouteLabel` must be called after routing, so callers use it inside a `finish` listener.
- **Inflight pairing.** Each request needs exactly one `decrementInflight()`, including on error and client-abort paths. A missed decrement makes the gauge drift upward permanently.
- **Units.** `recordRequestMetric` takes milliseconds, and the histogram stores seconds.
- **Label format.** `status_code` is stringified before it is used as a label.
