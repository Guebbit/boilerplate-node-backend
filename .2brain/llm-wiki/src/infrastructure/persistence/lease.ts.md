---
source: src/infrastructure/persistence/lease.ts
source_sha256: d6597d0d33132dbb2b34218d741096ae81e637f3840a406414fcf102b49eb509
context_sha256: 425bdc84baf43ee9e11dc8dc81f5160cc75f1960939df86d8953eeabbea4b0f9
generated_at: 2026-12-14T10:52:41.618683+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/lease.ts

## Purpose
A Mongo-backed mutual-exclusion lease. One atomic upsert decides which process runs a periodic job, so a scaled-up cron container can't run the same job twice in one window. It also stores each job's last success and last error, which health reporting reads. The module chose Mongo over Redis because the collection is durable and the lock lives in the same store as the work it guards.

## Key elements
- `LeaseDocument` / `LeaseModel`: the document shape and its Mongoose model type. `_id` is the job name, so there is one document per job. Fields are `owner`, `expiresAt`, `lastSuccessAt?`, `lastError?`, plus Mongoose `createdAt`/`updatedAt`.
- `leaseModel`: the Mongoose model `'Lease'`, stored in the `leases` collection. It uses `timestamps: true`, and no TTL index reads them.
- `LeaseSummary`: `{ name, lastSuccessAt?, lastRunAt?, lastError? }`. `lastRunAt` is the row's `updatedAt`.
- `listLeaseSummaries()`: returns every lease document, sorted by `_id`, projected to `LeaseSummary` (`owner`, `expiresAt`, `createdAt` and `__v` are excluded).
- `withLease(name, ttlMs, run)`: generates a random UUID token and tries to acquire the lease.
  - If another holder has it, it returns `undefined` without calling `run`.
  - Otherwise it runs `run`, releases the lease on both success and throw, and passes through the result or rethrows the original error.
- `recordJobOutcome(name, outcome)`: records a success or failure for a job without taking a lease. It upserts by `_id` alone. On insert it sets `owner: 'none'` and an already-expired `expiresAt`.
- Internal `acquireLease`: one `findOneAndUpdate` upsert. It matches when the lease is expired (`expiresAt < now`) or already owned by the same token, and a duplicate-key error (E11000) is treated as "not acquired".
- Internal `releaseLease`: filtered on `owner: token`. On success it sets `expiresAt` to `RELEASED` and sets `lastSuccessAt`. On failure it sets `expiresAt` to `RELEASED` and sets `lastError`.
- `RELEASED`: `new Date(0)`, used as the "expired" marker.

## Relationships
- `scripts/run-script.ts` calls `recordJobOutcome` for every crontab job, whether or not it is lease-guarded. `scripts/ops/prepare-job.ts` is a neighbor, and `withLease` is the lease-guarded wrapper for jobs like it.
- `src/modules/observability/services/job-health.ts` reads the data for `GET /observability/health`. The `api.contract.test.ts` neighbor covers that endpoint.
- `metrics-registry.ts` exports the job timestamps (`job_last_success_timestamp_seconds`, `job_last_run_timestamp_seconds`) from the lease data.
- `mongo-errors.ts` supplies `isDuplicateKey`, which `acquireLease` uses to detect a lost race.
- `src/infrastructure/adapters/logger.ts` is used to warn when a release or record write fails.
- Tests: `tests/integration/persistence/lease.test.ts` covers the lease, and `command-metrics.test.ts`, `metrics-registry.test.ts` and `run-script.test.ts` touch it indirectly.

## Notes
- **No fencing.** A lease can expire mid-run, so two holders may briefly exist. The repo relies on lease-guarded jobs being idempotent instead of fencing tokens.
- A failed release or record write is only logged (`logger.warn`), never thrown. It must not change the job's own outcome. A failed release means the lease simply waits out `ttlMs`.
- The duplicate-key branch in `acquireLease` covers two cases, both meaning "someone else has it": a contended first insert, and an unexpired lease held by a different token.
- `RELEASED` is the Unix epoch, not `now`. The acquire query uses strict `$lt`, so a release stamped with the current time could lose to a same-millisecond acquire.
- Rows are never expired automatically. A retired job stays visible as stale until someone deletes its row by hand. There is no registry of expected job names.
- Release only touches the document if `owner` still matches, so a holder that lost its lease won't clobber the new holder.
