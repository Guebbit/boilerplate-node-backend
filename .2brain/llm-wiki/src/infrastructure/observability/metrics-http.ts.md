---
source: src/infrastructure/observability/metrics-http.ts
source_sha256: 3109091cb1e4a677cf1a7652f32fcaf6c3937dd39f1c8ac65a446449a210d7fc
context_sha256: 971de40546d3d40df86ae8d9bd0220d87502969c2c53f4e4d139cd82834ba3f8
generated_at: 2026-12-29T05:21:07.799733+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/metrics-http.ts

## Purpose
Defines and records the Prometheus HTTP request metrics: a request counter, a duration histogram, an error counter, and an in-flight gauge. These are always-on aggregates for dashboards and alerts, as opposed to per-request traces. The file only defines and records the metrics. The registry and `getPrometheusMetrics` live in `metrics-registry.ts`, and the code that reads the counters back as JSON for the overview endpoint lives elsewhere.

## Key elements
- `httpRequestsTotal`: Counter labelled by `method`, `route` and `status_code`. Rate and error ratio both derive from it.
- `httpRequestDuration`: Histogram of request duration in seconds. It is labelled by `method` and `route` only, with no `status_code`.
- `httpRequestErrorsTotal`: Counter for responses with status 400 or above, with the same labels as the total counter. `HighErrorRate` does not read it.
- `httpInflightRequests`: Unlabelled Gauge of requests currently being processed.
- `UNMATCHED_ROUTE`: The constant `'unmatched'`. It is the route label for requests that match no route or are refused before routing, such as by a body guard.
- `getRouteLabel(request)`: Builds the route label from `routeTemplateOf(request)` plus `request.baseUrl`. It strips a trailing slash, so `/notes/` becomes `/notes`, and returns `unmatched` when no route matched.
- `recordRequestMetric({ method, route, statusCode, durationMs })`: Records one finished request. It increments the total counter, observes the duration (converted from ms to seconds), and increments the error counter if `statusCode >= 400`.
- `incrementInflight()` / `decrementInflight()`: Adjust the in-flight gauge.

## Relationships
- `metrics-registry.ts`: Supplies `metricsRegistry`, and all four metrics register on it.
- `metric-config.ts`: Supplies `counterConfig`, `histogramConfig` and `gaugeConfig`. These are spread into each metric's constructor options along with the generated `infrastructureMetricData` definitions from `metrics.generated`.
- `http/request.ts`: Supplies `routeTemplateOf`, which `getRouteLabel` uses.
- `request-logger.ts` and `app/telemetry.ts`: Neighbors in the graph that are likely the consumers of the recording and in-flight functions. The file's own comments only say a "metrics middleware" calls `recordRequestMetric` on `finish`.
- Tests: `metrics-http.test.ts` covers the file directly. `telemetry.test.ts`, `bad-bodies.test.ts` and `ops-rules-schemas.test.ts` are related tests.

## Notes
- **Bounded cardinality:** `route` is always the matched Express template, never the requested path. prom-client never evicts series, so path-derived labels would grow the registry without bound under scanning.
- **Timing:** `getRouteLabel` must be called after routing, for example inside a `finish` listener, because `request.route` is populated during routing.
- **Pairing:** Every `incrementInflight()` needs exactly one `decrementInflight()`, including on error and client-abort paths. A missed decrement makes the gauge drift upward permanently.
- **Error counting:** 4xx and 5xx are both counted as errors. Separating client faults from server faults is left to queries over the `status_code` label.
