---
source: src/infrastructure/persistence/lease.ts
source_sha256: d6597d0d33132dbb2b34218d741096ae81e637f3840a406414fcf102b49eb509
context_sha256: f98cc481a87368c4c29005c3e8b42c6f590e358eb180487eb52192aaf6c77d8a
generated_at: 2026-12-14T08:01:05.870318+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/lease.ts

## Purpose
A Mongo-backed mutual-exclusion lease. One atomic upsert decides which process runs a periodic job, so a scaled-up cron container can't run the same job twice in one window. It also stores each job's last success and last error, which health reporting reads. Fencing is deliberately not implemented. A lease can expire mid-run, so two holders may briefly coexist, and the repo relies on lease-guarded jobs being idempotent.

## Key elements
- `LeaseDocument` / `LeaseModel`: the document type. `_id` is the job name. Other fields are `owner`, `expiresAt`, `lastSuccessAt?`, `lastError?`, plus Mongoose `createdAt` and `updatedAt`.
- `leaseModel`: the Mongoose model `Lease`, stored in the `leases` collection. Timestamps are enabled.
- `LeaseSummary`: `{ name, lastSuccessAt?, lastRunAt?, lastError? }`. `lastRunAt` comes from `updatedAt`.
- `listLeaseSummaries()`: returns every lease row as a `LeaseSummary`, sorted by `_id`. It projects out `owner`, `expiresAt`, `createdAt` and `__v`.
- `withLease(name, ttlMs, run)`: the main entry point. It generates a random token, tries to acquire the lease, and returns `undefined` without calling `run` if another holder has it. Otherwise it runs `run`, releases the lease, and passes through the result. If `run` throws, it records the error, releases the lease, and rethrows.
- `recordJobOutcome(name, outcome)`: upserts a job's success or failure onto its row without taking a lease. It sets `owner: 'none'` and an already-expired `expiresAt` only on insert. Failures to record are logged and swallowed.
- Internal `acquireLease`: a single `findOneAndUpdate` upsert. It matches when the lease is expired or already owned by the same token. A duplicate-key error (via `isDuplicateKey`) means someone else holds it and returns `false`. Other errors are rethrown.
- Internal `releaseLease`: filtered on `owner: token`. It sets `expiresAt` to `RELEASED` and records either `lastSuccessAt` and an unset `lastError`, or `lastError`.
- Internal `RELEASED`: `new Date(0)`, the value `expiresAt` takes when a lease is released.

## Relationships
- `scripts/run-script.ts` calls `recordJobOutcome` for every crontab job, lease-guarded or not. `scripts/ops/prepare-job.ts` is also a neighbor in the graph.
- `mongo-errors.ts` supplies `isDuplicateKey`, which `acquireLease` uses to tell "someone else holds it" from a real error.
- `logger.ts` supplies the `logger` used for `warn` messages when release or record fails.
- `metrics-registry.ts` is referenced in comments: the health and metrics output (`job_last_success_timestamp_seconds`, `job_last_run_timestamp_seconds`) is built from the data this file stores. The comments also say `GET /observability/health` reads `lastSuccessAt` and `lastError`.
- `tests/integration/persistence/lease.test.ts` tests this file. `command-metrics.test.ts`, `metrics-registry.test.ts` and `run-script.test.ts` are related neighbors.
- It uses `extractErrorMessage` from `@guebbit/js-toolkit` to turn an arbitrary rejection into a string, falling back to `String(error)`.

## Notes
- The release uses the epoch (`RELEASED`) instead of `new Date()`. `acquireLease` compares with a strict `$lt`, so a release stamped "now" could tie with the next acquisition's `now` and lose the race.
- The duplicate-key branch covers two cases: a contended first insert, and a live lease held by a different token. In the second case the query doesn't match, so the upsert's insert collides on `_id`.
- A failed release or record is logged with `logger.warn` and never thrown. This keeps the job's own outcome intact. A failed release means the lease just expires after `ttlMs`.
- There is no TTL index, so rows persist until deleted by hand. A retired job stays visible as stale.
- There is no registry of expected job names, so a removed job simply stops updating its row.
- The `Stryker disable all` / `Stryker restore all` comments around the warning logs exclude them from mutation testing.
