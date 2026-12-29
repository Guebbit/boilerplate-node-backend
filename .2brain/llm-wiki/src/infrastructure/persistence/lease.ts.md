---
source: src/infrastructure/persistence/lease.ts
source_sha256: f7ca8512ea3cef42ffc764be81b5b8c701c576798a92d5ae88042a4c031161f3
context_sha256: f98cc481a87368c4c29005c3e8b42c6f590e358eb180487eb52192aaf6c77d8a
generated_at: 2026-12-29T05:21:47.903620+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/lease.ts

## Purpose
A Mongo-backed mutual-exclusion lease. A single atomic upsert decides which process runs a periodic job, so a scaled-up cron container can't run the same job twice in one window. The file also stores each job's last success and error, which health reporting reads. Fencing is deliberately not implemented. The repo relies on every lease-guarded job being idempotent.

## Key elements
- `LeaseDocument` / `LeaseModel`: the stored document, one per job, with `_id` set to the job name. Fields are `owner`, `expiresAt`, `lastSuccessAt?`, `lastError?`, plus Mongoose `createdAt`/`updatedAt`.
- `leaseModel`: the Mongoose model `Lease`, stored in the `leases` collection. Timestamps are enabled and there is no TTL index.
- `withLease(name, ttlMs, run)`: generates a random token and tries to acquire the lease.
  - If another holder has it, it returns `undefined` without calling `run`.
  - Otherwise it runs `run` and releases the lease on success or on a throw. The result passes through, and the original error is rethrown after release.
- `recordJobOutcome(name, outcome)`: upserts the outcome (`lastSuccessAt`, or `lastError` via `errorSummary`) without taking a lease. A new row is inserted with `owner: 'none'` and an already-expired `expiresAt`. A failure to record is logged, not thrown.
- `listLeaseSummaries()`: returns every lease row as a `LeaseSummary` (`name`, `lastSuccessAt`, `lastRunAt` from `updatedAt`, `lastError`), sorted by `_id`.
- `acquireLease` (internal): a `findOneAndUpdate` upsert that matches when the lease is expired or already owned by the same token. A duplicate-key error (E11000) is treated as "someone else holds it" and returns `false`. Other errors are rethrown.
- `releaseLease` (internal): filters on `owner: token`, sets `expiresAt` to `RELEASED`, and records the outcome. A failure to release is logged as a warning, not thrown.
- `RELEASED`: `new Date(0)`, the expiry value used for released and placeholder rows.

## Relationships
- `@infrastructure/adapters/logger`: supplies `logger` and `errorSummary`. `logger.warn` reports failed releases and failed outcome records, and `errorSummary` formats `lastError`.
- `@infrastructure/persistence/mongo-errors`: `isDuplicateKey` identifies the E11000 error that `acquireLease` treats as a lost race.
- `scripts/run-script.ts`: calls `recordJobOutcome` for every crontab job, whether or not it is lease-guarded (per the docblock).
- `scripts/ops/prepare-job.ts`: a neighbor in the dependency graph, and `docs/reference/data.md` requires idempotency of `scripts/ops/` scripts. The file content doesn't show how it uses this module.
- `src/infrastructure/observability/metrics-registry.ts`: the docblocks say it exports `job_last_success_timestamp_seconds` and `job_last_run_timestamp_seconds`. The summaries from `listLeaseSummaries` feed `GET /observability/health`.
- Tests: `tests/integration/persistence/lease.test.ts` covers this module. `command-metrics.test.ts`, `metrics-registry.test.ts` and `run-script.test.ts` are related neighbors.

## Notes
- Duplicate-key handling covers two cases: a first-insert race, and a non-expired lease held by a different token. In the second case the upsert's insert collides with the existing `_id`.
- `RELEASED` is the epoch rather than `new Date()`. `acquireLease` uses a strict `$lt`, so a release stamped "now" could lose a same-millisecond race against itself.
- A holder can lose its lease to expiry mid-run, so two holders can briefly exist. The design accepts this and relies on job idempotency.
- Rows are never auto-deleted. A retired job stays visible as stale until its row is removed by hand, so staleness alerts keep firing.
- Only jobs that have acquired a lease or recorded an outcome appear in summaries. There is no registry of expected jobs.
- The failure-path logging is wrapped in `Stryker disable` comments, which exclude it from mutation testing.
