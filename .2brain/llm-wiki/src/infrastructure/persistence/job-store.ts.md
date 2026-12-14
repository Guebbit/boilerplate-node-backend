---
source: src/infrastructure/persistence/job-store.ts
source_sha256: 3058c1254f708ce676e04aed52dbd0b4515071fa4ebe3e0b069dd0f684df8972
context_sha256: ee7ebafbf9d4758ad8a0dde5a9a1f5d23b15a3bb480a45b9343a2d71277d4ebb
generated_at: 2026-12-14T08:00:55.831866+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/job-store.ts

## Purpose
The durable fallback queue for jobs that cannot go to the broker because it is configured but down. Each held job is one MongoDB row (channel, payload, attempts, lease). Workers drain the rows, so a job is never dropped and never run inside a request. Held jobs have no TTL, and only `dead` rows expire, after a week. A drained row is deleted immediately.

## Key elements
- `jobModel` / `JobDocument` / `JobModel`: the Mongoose model for the `jobs` collection. Fields are `channel`, `payload` (Mixed), `status`, `attempts`, `nextAttemptAt`, `lockedUntil`, `leaseToken`, `lastError`, `expiresAt` and `createdAt`.
- `JobStatus`: `'pending' | 'dead'`. `dead` is terminal and needs an operator.
- `CLAIM_LEASE_MS` (60 s): how long a claim holds a row before another worker may take it.
- `holdJob(channel, payload)`: inserts a pending job that is due now.
- `claimNextJob(channels, leaseMs)`: runs one atomic `findOneAndUpdate`. It takes the oldest due pending row for the given channels, whose lease is unset or expired. It stamps a new `lockedUntil` and a random `leaseToken` and returns the updated row, or `null`.
- `renewJobLease(job, leaseMs)`: extends the lease while a long handler runs.
- `completeJob(job)`: deletes the finished job.
- `retryJobLater(job, error, delayMs)`: increments `attempts`, pushes `nextAttemptAt` out, records `lastError` and clears the lease.
- `parkJob(job, error)`: sets `status: 'dead'`, increments `attempts`, records `lastError`, sets `expiresAt` to now plus 7 days and clears the lease.
- `deleteJobsMentioning(emails, session?)`: the erasure helper. It loads every job's payload and collects all strings at any depth. It deletes the jobs that mention one of the normalised addresses as a standalone address, and returns the deleted ids. It can run inside the caller's transaction.
- Internal helpers `stringsOf` and `mentionsAddress` do the payload scanning and the address-boundary matching.

## Relationships
- `src/infrastructure/adapters/job-drain.ts`: the worker side that claims, renews, completes, retries and parks jobs through these functions.
- `src/infrastructure/adapters/job-dispatch.ts`: the module header says jobs are held here when the broker is down. This file imports nothing from it.
- `src/domain-primitives/time.ts`: provides `DAY_MS` for the dead-job TTL.
- `src/infrastructure/persistence/serialize.ts`: `applySerialization` omits `leaseToken` from serialized output.
- `src/infrastructure/persistence/normalize-email.ts`: `normalizeEmail` normalises addresses in `deleteJobsMentioning`.
- `src/infrastructure/observability/metrics-queue.ts`: `setHeldJobsReader` is imported to feed the held-jobs gauges. The visible part of the file does not show how it is called. The header says the gauges feed the `HeldJobsStuck` alert (oldest held job over 15 minutes).
- `tests/integration/job-store.test.ts` and `tests/integration/job-drain.test.ts`: integration tests for the store and the drain.
- `src/infrastructure/config/fields.ts`: listed as a graph neighbour. No interaction is visible in the shown content.

## Notes
- Every result write (`renewJobLease`, `completeJob`, `retryJobLater`, `parkJob`) matches on `_id` and `leaseToken`. A worker whose lease was lost, or which was taken over, therefore changes nothing.
- A crashed worker needs no cleanup. Its lease lapses and the next claim takes the row again.
- Backoff is stored in `nextAttemptAt`, so it needs no timer.
- Indexes: a compound index `{status, channel, nextAttemptAt}` serves the claim query. A TTL index on `expiresAt` with `expireAfterSeconds: 0` only affects rows that have `expiresAt`, which are the dead ones. Changing a TTL index needs `npm run db:sync`.
- `deleteJobsMentioning` scans the whole collection, because `payload` is free-form and the collection is small by design. Matching is boundary-aware, so `bob@x.com` does not match `abob@x.com` or `bob@x.com.au`. A trailing sentence dot does not block a match. Jobs of any status, dead ones included, are deleted. Only ids are returned, so addresses stay out of logs.
- Webhook deliveries are not held here. They keep their own row and are sent by the worker's `fallbackSweep`. Images and exports are held here.
