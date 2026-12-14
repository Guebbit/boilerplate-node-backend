---
source: tests/unit/infrastructure/observability/metrics-registry.test.ts
source_sha256: 0b9de8d9c9a6438cf46cfde42d1f6146f48ad3f153d7e43d7ffeacf28312f951
context_sha256: 3e15fba19bc6fbfd9ceddba91c8381e1bffb05d406f1c22f85e7e9c65ce9b7ab
generated_at: 2026-12-14T09:11:38.651053+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/observability/metrics-registry.test.ts

## Purpose
Unit tests for the Prometheus output of `getPrometheusMetrics()`. They check the standard metric families, the per-job lease gauges (`job_last_success_timestamp_seconds`, `job_last_run_timestamp_seconds`, `job_stale_after_seconds`), and the zero-initialised alert counters. No real database is opened.

## Key elements
- **`mockedListLeaseSummaries`**: a `jest.mocked` handle on `listLeaseSummaries`. The `@infrastructure/persistence/lease` module is replaced wholesale with a `jest.fn()`.
- **`withReadyState(state)`**: a helper that uses `Object.defineProperty` to override `connection.readyState`. It makes the registry believe Mongo is connected (`1`) or not (`0`).
- **`getPrometheusMetrics — standard families`**: checks that the output includes `process_uptime_seconds` (via its `# HELP` line) and the prom-client default `nodejs_eventloop_lag_seconds`.
- **`job_last_success_timestamp_seconds`**:
  - When readyState is `0`, `listLeaseSummaries` is not called and no series is emitted.
  - When connected, it emits one series per job that has a `lastSuccessAt`. For example, `reap:orders` is reported as `1767225600`. A job that never succeeded is omitted, not reported as `0`.
  - If the query rejects, the scrape still resolves with the other metrics and no series for this gauge.
- **`job_last_run_timestamp_seconds`**:
  - It has the same disconnected-skip and query-failure behaviour as the success gauge.
  - It reports a job that has run but never succeeded (`reap:quarantine`). That job has no `job_last_success_timestamp_seconds` series.
- **`job_stale_after_seconds`**: after `setJobStaleThresholds`, it reports one series per job.
  - A declared `staleAfter` is reported as given (`1800`).
  - A job without `staleAfter` gets the default `172800`.
  - `staleAfter: 'none'` is reported as `+Inf`.
- **`labelled alert counters`**: after importing `security-events`, `security_events_total` is `0` for `security.api_key.revoked` and `security.token.invalid_signature`.

## Relationships
- **`src/infrastructure/observability/metrics-registry.ts`**: the module under test. The tests use `getPrometheusMetrics` and `setJobStaleThresholds`.
- **`src/infrastructure/persistence/lease.ts`**: `listLeaseSummaries` is mocked here to supply or reject lease data. The test never runs the real implementation.
- **`src/infrastructure/runtime/database.ts`**: the real `connection` export is imported and its `readyState` is overridden. The registry is expected to read that state to decide whether to query.
- **`@infrastructure/observability/security-events`**: imported dynamically in the last test. It is not in the neighbor list.

## Notes
- `withReadyState` redefines the property and no test restores it. Tests that don't call it (the standard-families tests) inherit whatever state a previous test left, or the default.
- The `afterEach` `mockReset` exists only in the two lease-gauge `describe` blocks.
- The assertions use `^…\{/m` regexes to check that no series exists, so a `# HELP` or `# TYPE` header for the gauge can still be present.
- The expected values are Unix seconds. For example, `2026-01-01T00:00:00Z` is `1767225600`.
- The counter test relies on the dynamic import of `security-events` to register the counters before scraping.
