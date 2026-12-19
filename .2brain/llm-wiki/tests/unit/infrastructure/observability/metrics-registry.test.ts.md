---
source: tests/unit/infrastructure/observability/metrics-registry.test.ts
source_sha256: 5b05713319f52445b52b6ae962b606ddd2b819c70a3682d8a3159075ee5e0066
context_sha256: 3e15fba19bc6fbfd9ceddba91c8381e1bffb05d406f1c22f85e7e9c65ce9b7ab
generated_at: 2026-12-19T06:36:36.282808+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/observability/metrics-registry.test.ts

## Purpose
Unit tests for the Prometheus scrape output produced by `getPrometheusMetrics()`. They cover the standard metric families, the job-related gauges derived from lease summaries, and the pre-initialised alert counters. The lease reader is mocked and Mongo's connection state is faked, so no database is needed.

## Key elements
- `mockedListLeaseSummaries`: `jest.mocked` handle on the mocked `listLeaseSummaries`. The `@infrastructure/persistence/lease` module is replaced wholesale with a mock.
- `withReadyState(state)`: overrides `connection.readyState` through `Object.defineProperty`. It is the same helper as in `dependency-health.test.ts`.
- **standard families**: `beforeEach` pins readyState to 0. Checks that the output contains `process_uptime_seconds` (`# HELP`) and `nodejs_eventloop_lag_seconds` (a prom-client default).
- **`job_last_success_timestamp_seconds`**:
  - When readyState is 0, the lease query is skipped and no series is emitted.
  - With readyState 1, it emits one series per job that has a `lastSuccessAt`, labelled `task`. A job that never succeeded is left out, not reported as `0`.
  - If the query rejects, the scrape still resolves and the other metrics are present.
- **`job_last_run_timestamp_seconds`**: same disconnected and failure behaviour. It also reports a job that has run but never succeeded, which the success gauge omits.
- **`job_stale_after_seconds`**: calls `setJobStaleThresholds` and checks one series per job. A declared `staleAfter` is reported as is (`1800`), a missing one gets the default `172800`, and `'none'` becomes `+Inf`.
- **labelled alert counters**: dynamically imports `security-events`, `@modules/account/metrics` and `@modules/observability/audit`. It then asserts that these counters appear at `0`:
  - `security_events_total` for the `security.api_key.revoked` and `security.metrics_token.invalid` events.
  - `auth_one_time_token_rejected_total{flow="email_change"}`.
  - `account_export_failed_total`.

## Relationships
- `src/infrastructure/observability/metrics-registry.ts`: the module under test. It supplies `getPrometheusMetrics` and `setJobStaleThresholds`.
- `src/infrastructure/persistence/lease.ts`: its `listLeaseSummaries` is mocked. Tests supply the summaries (`name`, `lastSuccessAt`, `lastRunAt`) that the job gauges are built from.
- `src/infrastructure/runtime/database.ts`: supplies the shared `connection`. The tests set its `readyState` to control whether the job gauges query leases.

## Notes
- `readyState` is shared across tests. The standard-families block pins it to 0 in `beforeEach`, because otherwise the job gauges would call the unmocked lease reader.
- The `job_stale_after_seconds` and alert-counter tests set readyState to 0 themselves but do not reset the mock.
- The job-gauge blocks use `mockReset()` in `afterEach`.
- The alert-counter test depends on importing the metric-defining modules first. The test only checks the counters at `0` after those imports have registered them.
- The expected values are fixed epoch seconds for the 2026-01-01, 2026-01-02 and 2026-01-03 dates.
