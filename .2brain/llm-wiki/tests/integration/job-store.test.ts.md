---
source: tests/integration/job-store.test.ts
source_sha256: ece95ec6bdaf507cca8af99f3ce1a988738a198020e399c0ddc2e31bc27c5e8f
context_sha256: a5bc93b6ace395422aec3dffb5e39710dc4e2908dc56acfa3031db4b0fc85aac
generated_at: 2026-12-14T08:38:02.943607+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/job-store.test.ts

## Purpose
Integration tests for the fallback queue's persisted job rows and the Prometheus-style gauges computed over them. It pins down two behaviors: a held job has no TTL while a dead (parked) one does, and the held-jobs gauges report only pending rows. The module header notes that the `HeldJobsStuck` alert can only fire on what these gauges report.

## Key elements
- `setupTestDb()` is called at module level to provision the test database.
- `valueOf(gauge, channel)` is a helper that reads `gauge.get()` and returns the value for the given `channel` label, or `undefined` if nothing is reported for it.
- `describe('a held job')`:
  - A job created with `holdJob` has `status: 'pending'` and no `expiresAt`.
  - After `parkJob(row, 'refused')`, the row has `status: 'dead'` and an `expiresAt` about 7 days out (checked between 6.9 and 7.1 days).
- `describe('the held-jobs gauges')`:
  - `queueHeldJobsGauge` counts pending rows per channel. The test expects 2 for `worker.email.urgent` and 1 for `worker.image.digest`.
  - `queueHeldJobsOldestAgeGauge` reports the age of the oldest pending row, which the test expects to be about 10 minutes (590–620 s). The newer row on the same channel does not affect it.
  - A dead (parked) row is not counted, and once a channel has nothing held, both gauges report `undefined` for it.

## Relationships
- `src/infrastructure/persistence/job-store.ts`: the code under test. It supplies `holdJob`, `parkJob` and `jobModel`, which the tests use to create, park and query job rows.
- `src/infrastructure/observability/metrics-queue.ts`: supplies `queueHeldJobsGauge` and `queueHeldJobsOldestAgeGauge`, which the tests read through `get()`.
- `tests/support/setup-test-db.ts`: provides `setupTestDb`, which sets up the database for the suite. It is imported via the `@tests/setup-test-db` alias.

## Notes
- The backdated pending row is inserted directly into the underlying collection rather than through `holdJob`. This lets the test set `createdAt` and `nextAttemptAt` to ten minutes ago.
- The age assertions use ranges rather than exact values, and so does the 7-day expiry check, to tolerate timing drift.
- The tests treat the gauges as reflecting the stored rows when `get()` is called. They do not trigger any separate refresh step.
