---
source: src/infrastructure/persistence/lease.ts
source_sha256: f7ca8512ea3cef42ffc764be81b5b8c701c576798a92d5ae88042a4c031161f3
context_sha256: 425bdc84baf43ee9e11dc8dc81f5160cc75f1960939df86d8953eeabbea4b0f9
generated_at: 2026-12-29T06:10:28.908443+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/lease.ts

## Purpose
A Mongo-backed mutual-exclusion lease. One atomic upsert decides which process runs a periodic job, so a scaled-up cron container can't run the same job twice in one window. The same collection also stores each job's last success and last error, which health reporting reads. Fencing is deliberately not implemented. The repo relies on lease-guarded jobs being idempotent instead.

## Key elements
- `LeaseDocument` / `LeaseModel`: the stored shape, with one document per job name. `_id` is the job name. Other fields are `owner`, `expiresAt`, `lastSuccessAt?`, `lastError?`, and Mongoose `createdAt`/`updatedAt`.
- `leaseModel`: the Mongoose model `Lease`, stored in the `leases` collection. Timestamps are on and there is no TTL index.
- `LeaseSummary` / `listLeaseSummaries()`: returns every lease row sorted by `_id`. Each entry has `name`, `lastSuccessAt`, `lastRunAt` (taken from `updatedAt`) and `lastError`. Used for health reporting.
- `withLease(name, ttlMs, run)`: the main entry point.
  - It generates a random token and tries to acquire the lease.
  - It returns `undefined` without running `run` if another holder has the lease.
  - Otherwise it runs `run`, releases the lease on success or on a throw, and passes through the result or rethrows the error.
- `recordJobOutcome(name, outcome)`: upserts a job's success or failure without taking a lease.
- `acquireLease` (internal): a `findOneAndUpdate` upsert. It matches when the lease is missing, expired (`expiresAt < now`), or already owned by the same token. A duplicate-key error (via `isDuplicateKey`) means someone else holds it, so it returns `false`. Other errors are rethrown.
- `releaseLease` (internal): filtered on `owner: token`. It sets `expiresAt` to `RELEASED`. On success it sets `lastSuccessAt` and unsets `lastError`. On failure it sets `lastError` using `errorSummary`.
- `RELEASED`: `new Date(0)`, the "released" marker for `expiresAt`.

## Relationships
- `src/infrastructure/adapters/logger.ts`: provides `logger` and `errorSummary`. `logger.warn` is used when a release or record fails, and `errorSummary` formats `lastError`.
- `src/infrastructure/persistence/mongo-errors.ts`: provides `isDuplicateKey`, which `acquireLease` uses to detect a lost race.
- `scripts/run-script.ts`: calls `recordJobOutcome` for every crontab job, whether or not it is lease-guarded. `scripts/ops/prepare-job.ts` is a related job script.
- `src/modules/observability/services/job-health.ts`: reads job state through `listLeaseSummaries` for `GET /observability/health`. The API contract test in `src/modules/observability/tests/contract/api.contract.test.ts` covers that endpoint.
- `src/infrastructure/observability/metrics-registry.ts`: the doc comments say it exports `job_last_success_timestamp_seconds` and `job_last_run_timestamp_seconds` from this data.
- Tests: `tests/integration/persistence/lease.test.ts` covers the lease directly. `tests/integration/persistence/command-metrics.test.ts`, `tests/unit/infrastructure/observability/metrics-registry.test.ts` and `tests/unit/scripts/run-script.test.ts` touch related behavior.

## Notes
- Release and record failures are logged, not thrown. A failed release leaves the lease to expire after `ttlMs`, as if the process had crashed. A thrown release error would otherwise replace the job's own outcome.
- `RELEASED` is the epoch rather than `now`. This avoids a same-millisecond tie with the strict `$lt` check in `acquireLease`.
- The duplicate-key branch covers two cases: a contended first insert, and a live lease held by a different token. Both mean "someone else has it".
- `recordJobOutcome` uses `$setOnInsert` with `owner: 'none'` and an already-expired `expiresAt`. A job that never takes a lease therefore never blocks a later `withLease` call for the same name.
- Rows are never expired automatically. A retired job's row stays and shows up as stale until someone deletes it by hand. There is also no registry of expected jobs.
- A lease can expire while its holder is still running, so two holders can briefly overlap. Jobs must be idempotent.
- Release only matches `owner: token`. If the lease expired and was taken by someone else, the old holder's release does nothing.
