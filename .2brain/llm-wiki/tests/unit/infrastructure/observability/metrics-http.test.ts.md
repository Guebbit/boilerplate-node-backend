---
source: tests/unit/infrastructure/observability/metrics-http.test.ts
source_sha256: 88466d0f10416c2fff8aff6498ec11f079e5c61546aa74cde59b1a8d19e73d10
context_sha256: ed5c116b35df63fbc02df25139c739ee60ee56d8e0a14d5c381756964f44383f
generated_at: 2026-12-14T09:11:29.853741+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/observability/metrics-http.test.ts

## Purpose
Unit tests for the HTTP metrics module. They check that `getRouteLabel` produces a bounded set of `route` label values (cardinality control), and that `recordRequestMetric`, `incrementInflight` and `decrementInflight` show up correctly in the Prometheus output.

## Key elements
- **`routed(baseUrl, path?)`**: local helper. It builds a stub Express `Request` with `baseUrl` and, if `path` is given, `route: { path }`. It uses `asStub<Request>`.
- **`describe('getRouteLabel')`**:
  - Joins the mount point and the matched template, e.g. `/orders` + `/:id` gives `/orders/:id`, and `/:id/invoice` is handled the same way.
  - A router root has no trailing slash: `/orders` + `/` gives `/orders`, and `''` + `/` gives `/`.
  - Requests that matched no route (for example `/wp-login.php` and `/vendor/phpunit/eval-stdin.php`) all map to the single `UNMATCHED_ROUTE` label.
  - Routes declared as an array or a RegExp also map to `UNMATCHED_ROUTE`.
- **`describe('recordRequestMetric')`**:
  - Checks that `http_requests_total` appears in the output with the `method` and `route` labels.
  - Checks that `http_request_duration_seconds_sum` records seconds (50 ms gives `0.05`).
  - Checks that `http_request_errors_total` is incremented for a 404 and carries `status_code="404"`.
  - Checks that a 200 response produces no error-counter line.
- **`describe('incrementInflight / decrementInflight')`**: after an increment and a decrement, `http_requests_in_flight` is present in the output.

## Relationships
- Tests `getRouteLabel`, `UNMATCHED_ROUTE`, `recordRequestMetric`, `incrementInflight` and `decrementInflight` from `src/infrastructure/observability/metrics-http.ts`.
- Reads results through `getPrometheusMetrics()` from `src/infrastructure/observability/metrics-registry.ts`. The tests assert on the registry's text output rather than on internal counters.
- Uses `asStub` from `tests/support/stub.ts`, imported via the `@tests/stub` alias, to build partial Express request objects.

## Notes
- The cardinality rationale is documented in the file. prom-client never evicts series, so an unbounded `route` label would grow the registry indefinitely. The label therefore comes from the routes the app declares, not from the requested path.
- The `recordRequestMetric` tests use distinct route values (`/test`, `/timed`, `/bad`, `/ok`) and assert by substring or line match. They appear to rely on a shared registry across tests, with no reset between them.
- The duration test passes only if the output line ends with ` 0.05`, which checks the milliseconds-to-seconds conversion.
