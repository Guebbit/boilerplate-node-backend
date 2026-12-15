---
source: tests/integration/persistence/command-metrics.test.ts
source_sha256: f607714b6d0c946fcbfad836744ca92f426a34039676ee51f228801102097121
context_sha256: 7056be381c2b4fd82ff56942c5612f6537286ebb199cb6ba100ff3f6a5ae33c8
generated_at: 2026-12-14T13:13:34.590017+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/persistence/command-metrics.test.ts

## Purpose
Integration test that checks the database command-duration histogram against a real driver and test database. It verifies that the metric records calls that bypass every repository, such as a direct `Model.updateOne`. It also checks that each call is labelled with its own collection and that failures are told apart from successes.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `observations(labels)`: reads `databaseOperationDuration.get()` and returns the value of the `db_client_operation_duration_seconds_count` sample whose labels match `collection`, `operation` and `outcome`. It returns 0 if no sample matches.
- Test "observes a direct Model.updateOne under its own collection": calls `leaseModel.updateOne` directly. It expects the count for the lease collection with `operation: 'update'` and `outcome: 'success'` to rise by exactly 1.
- Test "records a rejected command with outcome error": runs an aggregate with an unknown pipeline stage (`$noSuchStage`) through the lease model's underlying collection and expects it to reject. It expects the count for `operation: 'aggregate'` and `outcome: 'error'` to rise by exactly 1.

## Relationships
- `src/infrastructure/persistence/command-metrics.ts`: provides `databaseOperationDuration`, the histogram under test.
- `src/infrastructure/persistence/lease.ts`: provides `leaseModel`. The tests use it as a concrete model, both for the direct update and to supply the collection name used in the metric labels.
- `tests/support/setup-test-db.ts`: provides `setupTestDb`, which sets up the database. The import path used is `@tests/setup-test-db`.

## Notes
- Each test reads the count before and after the call and asserts a delta of +1. This keeps it independent of observations recorded earlier in the process.
- The error case uses an unknown pipeline stage on purpose. The server then answers `ok:0`, which the driver reports as a failed command. A duplicate-key insert would not work, because that returns `ok:1` with a write error inside.
