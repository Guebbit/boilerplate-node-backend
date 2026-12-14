---
source: tests/integration/persistence/command-metrics.test.ts
source_sha256: f607714b6d0c946fcbfad836744ca92f426a34039676ee51f228801102097121
context_sha256: 7056be381c2b4fd82ff56942c5612f6537286ebb199cb6ba100ff3f6a5ae33c8
generated_at: 2026-12-14T08:39:59.660292+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/persistence/command-metrics.test.ts

## Purpose
Integration test that checks the database command histogram (`databaseOperationDuration`) against a real MongoDB driver. It verifies that the metric picks up calls that bypass every repository (a direct `Model.updateOne`), labels them with that call's own collection, and tells failures from successes.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `observations(labels)`: helper that reads `databaseOperationDuration.get()` and returns the value of the `db_client_operation_duration_seconds_count` sample matching the given `collection`, `operation` and `outcome` labels, or `0` if there is no such sample.
- Test "observes a direct Model.updateOne under its own collection": runs `leaseModel.updateOne` and expects the `update` / `success` count for the lease collection to rise by exactly 1.
- Test "records a rejected command with outcome error": runs an aggregate with an unknown `$noSuchStage` pipeline stage through `leaseModel`'s raw collection, expects it to reject, and expects the `aggregate` / `error` count to rise by exactly 1.

## Relationships
- `src/infrastructure/persistence/command-metrics.ts`: provides `databaseOperationDuration`, the histogram under test.
- `src/infrastructure/persistence/lease.ts`: provides `leaseModel`, whose commands (a direct update and a raw aggregate) are the ones observed.
- `tests/support/setup-test-db.ts`: provides `setupTestDb` (imported via the `@tests/setup-test-db` alias) for the real database setup.

## Notes
- Each test compares counts before and after the call, rather than assuming a clean metric registry.
- The error case uses an unknown aggregation stage on purpose. The server answers `ok:0`, which the driver reports as a failed command. A duplicate-key insert would not work, because it returns `ok:1` with a write error inside.
