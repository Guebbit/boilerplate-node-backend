---
source: src/infrastructure/persistence/job-store.ts
source_sha256: 3058c1254f708ce676e04aed52dbd0b4515071fa4ebe3e0b069dd0f684df8972
context_sha256: 52c892a3bac4d5bff95f9b99048ba8ef2a0e53a654bdaa4e6658a49d44974b88
generated_at: 2026-12-14T10:52:23.432058+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/job-store.ts

## Purpose
The durable fallback queue for jobs that cannot go to the broker because it is configured but down. Each held job is one MongoDB row (channel, payload, attempts, lease). Workers drain the rows later, so a job is never dropped and never runs inside a request. It also provides the erasure helper that removes held jobs mentioning a given email address.

## Key elements
- `jobModel`: Mongoose model for the `jobs` collection, with a `createdAt` timestamp only.
- `JobDocument`, `JobModel`, `JobStatus`: the types. Status is `pending` or `dead`, and `dead` is terminal and needs an operator.
- `CLAIM_LEASE_MS`: the default claim lease (60 s). It bounds how quickly a dead worker's job is taken over, not how long a job may run.
- `holdJob(channel, payload)`: inserts a pending job that is due immediately.
- `claimNextJob(channels, leaseMs)`: one atomic `findOneAndUpdate`. It takes the oldest due pending row whose lease is absent or expired, then stamps a fresh `leaseToken` and `lockedUntil`. It returns the updated row, or `null`.
- `renewJobLease(job, leaseMs)`: extends the lease, but only if the token still matches.
- `completeJob(job)`: deletes the row, matching on the token.
- `retryJobLater(job, error, delayMs)`: increments `attempts`, pushes `nextAttemptAt` out by `delayMs`, records `lastError`, and clears the lease.
- `parkJob(job, error)`: marks the row `dead`, increments `attempts`, and sets `expiresAt` to 7 days out. It clears the lease.
- `deleteJobsMentioning(emails, session?)`: scans every job, of any status, for payload strings that contain one of the normalised addresses. It deletes the matches, optionally inside the caller's transaction, and returns the deleted ids (never the addresses).
- Internal helpers `stringsOf` and `mentionsAddress`. The first collects every lowercased string in a payload at any depth. The second does address-boundary matching, so `bob@x.com` does not match `abob@x.com` or `bob@x.com.au`.

## Relationships
- Imports `DAY_MS` from `src/domain-primitives/time.ts` for the dead-job TTL.
- Imports `applySerialization` from `src/infrastructure/persistence/serialize.ts`, which omits `leaseToken` from serialized output.
- Imports `normalizeEmail` from `src/infrastructure/persistence/normalize-email.ts`, which `deleteJobsMentioning` uses to normalise the addresses it searches for.
- Imports `setHeldJobsReader` from `src/infrastructure/observability/metrics-queue.ts`. The header says gauges fed from this file back the `HeldJobsStuck` alert. The registration call itself is beyond the visible portion of the file.
- `src/infrastructure/adapters/job-drain.ts` is the worker side that drains the queue. `src/infrastructure/adapters/job-dispatch.ts` is a neighbor in the graph, but the visible code does not show how it uses this file.
- The erasure paths (`src/modules/users/services/remove.ts`, `src/modules/users/friends/account.ts`) and the tests (`erasure-held-jobs`, `erasure-ledger`, `job-drain`, `job-store`) are graph neighbors. The header says the erasure cascade of a module's remove service uses `deleteJobsMentioning`.

## Notes
- Held jobs have no TTL, so they stay until drained. Only `dead` rows expire, via the `expiresAt` TTL index (`expireAfterSeconds: 0`). Changing that index needs `npm run db:sync`.
- Every result write (`renewJobLease`, `completeJob`, `retryJobLater`, `parkJob`) matches `_id` and `leaseToken`. A worker that has lost its lease therefore changes nothing.
- A drained row is deleted at once, so sensitive payloads such as reset tokens or 2FA codes sit in Mongo only while undelivered.
- Webhook deliveries keep their own row in the sending module and are never copied here. Images and exports are held here.
- `deleteJobsMentioning` scans the whole collection because `payload` is free-form, and the collection is small by design. A mail job carries an address rather than a user id, so erasure cannot find it by id.
- The claim query is served by the index `{status, channel, nextAttemptAt}`.
