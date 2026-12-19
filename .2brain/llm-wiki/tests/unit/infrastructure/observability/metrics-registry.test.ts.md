---
source: tests/unit/infrastructure/observability/metrics-registry.test.ts
source_sha256: 7b2a045a89b2ff4c9a14268ba2a76dca57e0622405ef9b418cbbfc9842897273
context_sha256: 3e15fba19bc6fbfd9ceddba91c8381e1bffb05d406f1c22f85e7e9c65ce9b7ab
generated_at: 2026-12-19T04:47:27.293084+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/observability/metrics-registry.test.ts

## Purpose
Unit tests for the Prometheus scrape output built by `getPrometheusMetrics()`. They check the standard metric families, the job-related gauges (last success, last run, stale threshold), and the labelled alert counters. The tests need no real database. The lease reader is mocked, and the Mongo connection state is set by hand.

## Key elements
- `mockedListLeaseSummaries`: a `jest.mocked` handle on the mocked `listLeaseSummaries`. Each job-gauge suite resets it in `afterEach`.
- `withReadyState(state)`: overrides `connection.readyState` with `Object.defineProperty` (`configurable: true`). `0` means disconnected and `1` means connected.
- **standard families**: `beforeEach` pins the state to `0`. Asserts the output contains `# HELP process_uptime_seconds` and `nodejs_eventloop_lag_seconds`, the prom-client default.
- **`job_last_success_timestamp_seconds`**:
  - Not connected: the lease query is skipped and no series appear.
  - Connected: one `{task="..."}` series per job that has a `lastSuccessAt`, in epoch seconds. A job that never succeeded is left out, not set to `0`.
  - Query rejects: the scrape still resolves with the other metrics, and the gauge has no series.
- **`job_last_run_timestamp_seconds`**: same disconnected and query-failure behaviour. A job with `lastRunAt` but no `lastSuccessAt` appears here but not in the success gauge.
- **`job_stale_after_seconds`**: uses `setJobStaleThresholds` to check three cases. A declared `staleAfter` is reported as given (`1800`). An unset one gets the default (`172800`). `'none'` is reported as `+Inf`.
- **labelled alert counters**: after importing `security-events`, `security_events_total{event="security.api_key.revoked"}` and `{event="security.token.invalid_signature"}` are present at `0`. The comment says this lets an `increase()` alert see the first event after a restart.

## Relationships
- `src/infrastructure/observability/metrics-registry.ts`: the module under test. It provides `getPrometheusMetrics` and `setJobStaleThresholds`.
- `src/infrastructure/persistence/lease.ts`: its `listLeaseSummaries` export is replaced with a mock. The tests supply the job summaries and the failures.
- `src/infrastructure/runtime/database.ts`: the shared `connection` is imported, and only its `readyState` is overridden. The registry's job gauges evidently depend on this state to decide whether to query.

## Notes
- `readyState` is shared across tests. The standard-families suite pins it to `0` in `beforeEach`. Without that, a scrape would read whatever state an earlier test left, and the job gauges would call the unmocked lease reader.
- The `job_stale_after_seconds` and alert-counter tests set `readyState` to `0` themselves and don't reset the lease mock.
- Assertions on absent series use a line-anchored regex (`/^name\{/m`). This avoids matching the `# HELP` and `# TYPE` lines.
