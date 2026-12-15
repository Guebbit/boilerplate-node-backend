---
source: tests/integration/job-store.test.ts
source_sha256: ece95ec6bdaf507cca8af99f3ce1a988738a198020e399c0ddc2e31bc27c5e8f
context_sha256: a5bc93b6ace395422aec3dffb5e39710dc4e2908dc56acfa3031db4b0fc85aac
generated_at: 2026-12-14T13:10:07.645102+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/job-store.test.ts

## Purpose
Integration tests for the fallback queue's persisted job rows and the Prometheus-style gauges computed over them. They check that a held job never expires, that a dead (parked) job gets a roughly one-week TTL, and that the held-jobs gauges report what the `HeldJobsStuck` alert relies on.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `valueOf(gauge, channel)`: helper that awaits `gauge.get()` and returns the value for the given `channel` label, or `undefined` if the gauge reports nothing for that channel.
- `describe('a held job')`:
  - After `holdJob`, the row has status `pending` and no `expiresAt`.
  - After `parkJob(row, 'refused')`, the row has status `dead` and `expiresAt` about 7 days out (asserted between 6.9 and 7.1 days).
- `describe('the held-jobs gauges')`:
  - Pending rows are counted per channel by `queueHeldJobsGauge`. `queueHeldJobsOldestAgeGauge` reports the age in seconds of the oldest row on a channel. The test seeds a row 10 minutes old and expects an age between 590 and 620.
  - A parked dead row is not counted as held. A channel with nothing held reports `undefined` on both gauges, so it is dropped rather than reported as 0.

## Relationships
- `src/infrastructure/persistence/job-store.ts`: the unit under test. Provides `holdJob`, `parkJob` and `jobModel`, which the tests use to create, park and read rows, and to insert a back-dated row directly.
- `src/infrastructure/observability/metrics-queue.ts`: supplies `queueHeldJobsGauge` and `queueHeldJobsOldestAgeGauge`, which the tests read.
- `tests/support/setup-test-db.ts`: provides `setupTestDb` (imported as `@tests/setup-test-db`).

## Notes
- The 10-minute-old row is written by inserting directly into the model's underlying collection, which bypasses the model. This lets the test set `createdAt` and `nextAttemptAt` directly.
- The gauges are read with no explicit refresh step. The tests assume `gauge.get()` reflects the current database state.
- The age assertions use ranges, not exact values, because time keeps passing during the test.
