---
source: tests/integration/persistence/lease.test.ts
source_sha256: 0160587c86baf83e7a4548663430170a4dd25b8b18d15b1874e08d5bc84b56ab
context_sha256: 1494f1630e0b14394b3cbcfe3d70ea4bc4fe7c7e426afb6f0b2bf2b8e77a64cf
generated_at: 2026-12-14T13:14:06.929297+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/persistence/lease.test.ts

## Purpose
Integration tests for the Mongo-backed lease helpers in `@infrastructure/persistence/lease`, run against a real database through `setupTestDb()`. They check that `withLease` is safe for a scaled-up cron container. Only one caller runs at a time. An expired lease can be re-acquired. A throw releases the lease instead of blocking for `ttlMs`. Losing a contested acquisition returns `undefined` instead of rejecting. The file also covers the job-health helpers `recordJobOutcome` and `listLeaseSummaries`. It uses real Mongo because the behavior under test is how MongoDB handles concurrent `findOneAndUpdate` upserts, which a mock can't reproduce. The header links to `docs/reference/ops.md#scheduled-jobs`.

## Key elements
- `MINUTE_MS`: a 60-second TTL, long enough that nothing expires by accident.
- `describe('withLease')`:
  - Two callers contend for a held lease. The first body is held open by a manually resolved promise, so the second attempt lands while the lease is still held. The second caller resolves `undefined` and its body never runs.
  - Two concurrent callers race the very first insert for a name (`Promise.all`). Exactly one body runs, and a lease document exists afterward.
  - A released lease can be re-acquired immediately. Release stamps `expiresAt` with the epoch (`RELEASED` in lease.ts).
  - A throwing body rejects with the original error, and the lease is released at once. A retry in the same window runs.
  - `lastError` is recorded on a throw and `lastSuccessAt` on a clean run, on the same document. A clean run clears `lastError`.
  - An already-held, unexpired document (created directly with `leaseModel.create`) makes `withLease` return `undefined` without running the body. The holder's `owner` is left unchanged.
- `describe('recordJobOutcome')`:
  - A job that never took a lease gets a new row that is already expired, so it never blocks a real acquisition.
  - A failure sets `lastError`, and a later success clears it.
  - An existing `owner` is preserved, because `$setOnInsert` only applies to a new row.
- `describe('listLeaseSummaries')`:
  - A job that has only failed still reports `lastRunAt`, `lastError` and no `lastSuccessAt`.
  - A staleness case checks that a row untouched for longer than any retention window (400 days) is still reported, since lease rows have no TTL. The Prometheus alert on `job_last_success_timestamp_seconds` reads from these rows. The file content provided ends partway through this test.

## Relationships
- `src/infrastructure/persistence/lease.ts`: the module under test. The tests import `leaseModel`, `withLease`, `recordJobOutcome` and `listLeaseSummaries`. They also use `leaseModel` directly to seed and inspect documents.
- `tests/support/setup-test-db.ts`: imported as `setupTestDb` (via `@tests/setup-test-db`) and called once at module level to provide the real database.
- `tests/support/eventually.ts`: imported as `eventually` (via `@tests/eventually`). The first test uses it to wait until the first caller's lease document exists before starting the second caller.

## Notes
- Each test uses its own `scheduled-jobs-test.*` lease name, so documents don't collide.
- The contention test deliberately keeps the first body pending. A body that resolved instantly could finish and release before the second request reached the server.
- The comments say `recordJobOutcome` is the path every `docker/crontab` job takes through `scripts/run-script.ts`. Only one job also takes a lock via `withLease`.
