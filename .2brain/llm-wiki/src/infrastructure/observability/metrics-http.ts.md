---
source: src/infrastructure/observability/metrics-http.ts
source_sha256: 200464f5e96a9fd8178d1354080785e5d133a06c1e78909bef309706222adca0
context_sha256: a807d88bdd31800b4ba1aa16d40ce97022d844179d30a87ab8efa3cd0a9b792a
generated_at: 2026-12-14T07:58:15.733982+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/metrics-http.ts

## Purpose
Defines and records the Prometheus HTTP request metrics: a request counter, a duration histogram, an error counter, and an in-flight gauge. Metrics are cheap, always-on aggregates for dashboards and alerts, as opposed to per-request traces. This file only defines and records the metrics. The registry and default collectors live in `metrics-registry.ts`.

## Key elements
- `httpRequestsTotal` — Counter of requests by method, route template, and status code. It is the base for rate and error-ratio queries.
- `httpRequestDuration` — Histogram of request duration in seconds. It is labelled by method and route only, with no `status_code`.
- `httpRequestErrorsTotal` — Counter of 4xx/5xx responses, with the same labels as `httpRequestsTotal`.
- `httpInflightRequests` — Unlabelled Gauge of requests currently being processed.
- `UNMATCHED_ROUTE` — The `'unmatched'` label value used for requests that matched no route.
- `getRouteLabel(request)` — Builds the route label from `routeTemplateOf(request)` plus `request.baseUrl`. It strips a trailing slash (but keeps a lone `/`) and returns `unmatched` when there is no template.
- `recordRequestMetric({ method, route, statusCode, durationMs })` — Records one completed request. It increments the total counter and observes the duration (converted from ms to seconds). If `statusCode >= 400`, it also increments the error counter.
- `incrementInflight()` / `decrementInflight()` — Raise and lower the in-flight gauge.

## Relationships
- Metric definitions are read from `infrastructureMetricData` (imported from a generated metrics module) and wrapped with `counterConfig`, `gaugeConfig` and `histogramConfig` from `metric-config.ts`.
- All metrics are registered on `metricsRegistry` from `metrics-registry.ts`.
- `routeTemplateOf` from `src/infrastructure/http/request.ts` supplies the matched route template for `getRouteLabel`.
- The docs say `recordRequestMetric` is called once per response from the metrics middleware on the `finish` event. The middleware itself is not in this file.
- `request-logger.ts` and `src/app/telemetry.ts` are graph neighbors. The file's content does not show how they interact with it.
- Tests: `tests/unit/infrastructure/observability/metrics-http.test.ts` covers this file directly. `telemetry.test.ts` and `ops-rules-schemas.test.ts` are also neighbors.

## Notes
- **Cardinality:** `route` must be the matched Express template, never the request path. prom-client never evicts series, so path-derived labels would grow the registry without bound. Unmatched requests collapse to `unmatched`.
- **Timing:** `getRouteLabel` must be read after routing, inside a `finish` listener, because `request.route` is only populated during routing.
- **In-flight pairing:** each `incrementInflight()` needs exactly one `decrementInflight()`, including on error and client-abort paths. A missed decrement makes the gauge drift upward permanently.
- **Error counter:** it is redundant with `httpRequestsTotal` filtered by status. The `HighErrorRate` alert does not read it, since a client error is not a server failure.
- **Read-back:** the functions that turn these counters into the overview endpoint's JSON are in a separate module.
