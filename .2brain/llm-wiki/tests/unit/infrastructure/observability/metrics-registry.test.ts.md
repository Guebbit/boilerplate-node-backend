---
source: tests/unit/infrastructure/observability/metrics-registry.test.ts
source_sha256: c9602c984b1fab9e15b17b94a855c4580e7c6529b13b8951e452eac729bc1b42
context_sha256: 3e15fba19bc6fbfd9ceddba91c8381e1bffb05d406f1c22f85e7e9c65ce9b7ab
generated_at: 2026-12-14T13:55:17.665668+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/observability/metrics-registry.test.ts

## Purpose
Unit tests for the Prometheus metrics registry. They check that `getPrometheusMetrics()` exposes the standard process and Node families, and that the job-related gauges and labelled alert counters report correctly. The database and the lease reader are stubbed, so no real database is needed.

## Key elements
- `mockedListLeaseSummaries`: a `jest.mocked` handle on `listLeaseSummaries`. The `@infrastructure/persistence/lease` module is replaced with a `jest.fn()` mock.
- `withReadyState(state)`: uses `Object.defineProperty` to override `connection.readyState` (0 = not connected, 1 = connected). It is the same helper as in `dependency-health.test.ts`.
- **Standard families**: the output contains `# HELP process_uptime_seconds` and `nodejs_eventloop_lag_seconds`, the latter from prom-client defaults.
- **`job_last_success_timestamp_seconds`**:
  - When Mongo is not connected, the lease query is skipped and no series is emitted.
  - When connected, it emits one series per job that has a `lastSuccessAt`, with the label `task` and a value in epoch seconds. A job that has never succeeded is left out, not set to `0`.
  - If the query rejects, the scrape still resolves, the other metrics are present, and no series is emitted.
- **`job_last_run_timestamp_seconds`**:
  - It follows the same not-connected and failing-query behavior as the success gauge.
  - It reports jobs that have run but never succeeded. Those jobs appear here but not in the success gauge.
- **`job_stale_after_seconds`**: `setJobStaleThresholds` sets a per-job series with the `task` label. A declared value is reported as is (1800 in the test). A job with no declared value gets the default of 172800. `staleAfter: 'none'` is reported as `+Inf`.
- **Labelled alert counters**: after importing the owning modules, these counters appear at `0`:
  - `security_events_total` for `security.api_key.revoked` and `security.metrics_token.invalid`
  - `auth_one_time_token_rejected_total{flow="email_change"}`
  - `account_export_failed_total`

  The test says this lets an `increase()` alert see the first event after a restart.

## Relationships
- `src/infrastructure/observability/metrics-registry.ts`: the module under test. The tests use its `getPrometheusMetrics` and `setJobStaleThresholds`.
- `src/infrastructure/persistence/lease.ts`: its `listLeaseSummaries` is mocked to supply job summaries (`name`, `lastSuccessAt`, `lastRunAt`) or to reject.
- `src/infrastructure/runtime/database.ts`: the tests import its `connection` and override `readyState` to simulate connected and disconnected states.
- The counters test also dynamically imports `@infrastructure/observability/security-events`, `@modules/account/metrics` and `@modules/observability/audit`. These register the counters.

## Notes
- `withReadyState` is never restored. Each test sets the state it needs, and the `job_stale_after_seconds` and counter tests set it to 0 to avoid the lease query.
- The `describe` blocks for the two job gauges reset the mock in `afterEach`.
- Series are matched with `/^name\{/m` to avoid matching `# HELP` or `# TYPE` lines.
