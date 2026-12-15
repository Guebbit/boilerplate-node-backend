---
source: tests/unit/infrastructure/observability/metrics-http.test.ts
source_sha256: 88466d0f10416c2fff8aff6498ec11f079e5c61546aa74cde59b1a8d19e73d10
context_sha256: ed5c116b35df63fbc02df25139c739ee60ee56d8e0a14d5c381756964f44383f
generated_at: 2026-12-14T13:55:07.539776+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/observability/metrics-http.test.ts

## Purpose
Unit tests for the HTTP metrics helpers in `metrics-http.ts`. They cover how the `route` label is derived (with a focus on keeping label cardinality bounded), how request metrics are recorded, and the in-flight gauge. Assertions on recorded metrics go through the real Prometheus registry output.

## Key elements
- **`routed(baseUrl, path?)`**: local helper. It builds a stubbed Express `Request` with `baseUrl` and, if `path` is given, `route: { path }`. This mimics a request after routing has run.
- **`describe('getRouteLabel')`**:
  - Combines `baseUrl` with the matched route template, e.g. `/orders` + `/:id` gives `/orders/:id`. Ids are never substituted in.
  - Strips the trailing slash from a router root: `/orders` + `/` gives `/orders`, and an empty base with `/` gives `/`.
  - Maps requests with no matched route (scanner-style paths such as `/wp-login.php`) to the single `UNMATCHED_ROUTE` label.
  - Maps routes declared as an array or a RegExp to `UNMATCHED_ROUTE`.
- **`describe('recordRequestMetric')`**:
  - Checks that `http_requests_total` appears with `method` and `route` labels.
  - Checks that durations are recorded in seconds (`durationMs: 50` gives a `http_request_duration_seconds_sum` line ending in ` 0.05`).
  - Checks that a 404 increments `http_request_errors_total` with `status_code="404"`.
  - Checks that a 200 produces no `http_request_errors_total` line for that route.
- **`describe('incrementInflight / decrementInflight')`**: checks that `http_requests_in_flight` appears in the metrics output after an increment and a decrement.

## Relationships
- Tests `getRouteLabel`, `UNMATCHED_ROUTE`, `recordRequestMetric`, `incrementInflight` and `decrementInflight` from `src/infrastructure/observability/metrics-http.ts`.
- Reads the output of `getPrometheusMetrics()` from `src/infrastructure/observability/metrics-registry.ts` to check what was recorded.
- Uses `asStub` from `tests/support/stub.ts` (imported as `@tests/stub`) to build a partial Express `Request`.

## Notes
- The tests justify the label design in comments. prom-client never evicts series, so an unbounded `route` label would grow the registry without limit. The label therefore comes from the routes the app declares, not from the requested path.
- The metric tests share one global registry and are not reset between tests. They use distinct route values (`/test`, `/timed`, `/bad`, `/ok`) so the assertions don't collide.
- The in-flight test only checks that the metric name is present. It doesn't check the gauge's value.
