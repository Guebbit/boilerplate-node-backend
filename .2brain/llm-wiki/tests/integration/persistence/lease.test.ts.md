---
source: tests/integration/persistence/lease.test.ts
source_sha256: 0160587c86baf83e7a4548663430170a4dd25b8b18d15b1874e08d5bc84b56ab
context_sha256: 1494f1630e0b14394b3cbcfe3d70ea4bc4fe7c7e426afb6f0b2bf2b8e77a64cf
generated_at: 2026-12-14T08:40:27.977239+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/persistence/lease.test.ts

## Purpose
Integration tests for `withLease` and the related job-health helpers, run against a real MongoDB through `setupTestDb`. The lease is a Mongo document, not a Redis lock. The tests check that a scaled-up cron container behaves safely: only one runner at a time, expired leases can be re-acquired, a thrown error frees the lease at once, and losing a contested acquisition resolves `undefined` instead of rejecting. A mock is not used because the behavior under test is MongoDB's own handling of concurrent `findOneAndUpdate` upserts. The file header points to `docs/reference/ops.md#scheduled-jobs`.

## Key elements
- `setupTestDb()`: called at module level to provide the test database.
- `MINUTE_MS`: a 60,000 ms TTL, long enough that nothing expires by accident.
- `describe('withLease')`:
  - **Held lease**: a first call is held open with a manual promise, and a second call made while it is held never runs its body and resolves `undefined`.
  - **First-insert race**: two concurrent calls on a brand-new name via `Promise.all`. Exactly one body runs and one result is defined.
  - **Expired lease**: a lease released by an earlier call can be re-acquired straight away, because release stamps `expiresAt` with the epoch.
  - **Throw**: the error is re-thrown, the lease is released at once so a retry runs, and no `lastError` is left on the document.
  - **Outcomes**: a throw records `lastError`. A later clean run sets `lastSuccessAt` and clears `lastError`.
  - **Pre-existing held lease**: a document created directly with `leaseModel.create` is left untouched, so its owner stays `holder-a`.
- `describe('recordJobOutcome')`:
  - **Never-leased job**: a job with no lease gets a row that is already expired and has `lastSuccessAt` set.
  - **Failure then success**: a failure sets `lastError`, and a later success clears it.
  - **Existing owner**: an existing `owner` is preserved, since `$setOnInsert` only applies to new rows.
- `describe('listLeaseSummaries')`:
  - **`lastRunAt`**: a job that has only failed has `lastRunAt` and `lastError` but no `lastSuccessAt`.
  - **Staleness**: a row untouched for 400 days is still reported. This block is cut off in the provided source.

## Relationships
- `src/infrastructure/persistence/lease.ts`: the module under test. It supplies `leaseModel`, `withLease`, `recordJobOutcome` and `listLeaseSummaries`. The tests also read the module's `RELEASED` epoch behavior, and they query and create documents through `leaseModel` directly.
- `tests/support/setup-test-db.ts`: imported as `@tests/setup-test-db`. It sets up the real Mongo database used by the tests.
- `tests/support/eventually.ts`: imported as `@tests/eventually`. It polls until the first caller's lease document exists, so the second acquisition really contends with it.

## Notes
- The held-lease test keeps the first body unresolved on purpose. A body that resolved immediately would release the lease before the second request arrived, and the two calls would win in sequence instead of contending.
- Each test uses its own `scheduled-jobs-test.*` lease name so the tests don't interfere with each other.
- Comments in the file say `recordJobOutcome` is the path every `docker/crontab` job goes through via `scripts/run-script.ts`. It is not only used by the one job that also takes a lease.
- A lease row has no TTL, so the staleness test checks that long-abandoned rows still show up for the `job_last_success_timestamp_seconds` alert.
- The staleness test notes that `timestamps: false` stops Mongoose from overwriting `updatedAt` with the current time.
