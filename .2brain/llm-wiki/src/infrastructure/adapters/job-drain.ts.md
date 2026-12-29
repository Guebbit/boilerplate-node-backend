---
source: src/infrastructure/adapters/job-drain.ts
source_sha256: 786357be38e16b13706f0908b482768e36129b70e44aa68071cb35b351382b1f
context_sha256: 6d05054cc8ad16e95483434a4a8abfce1441a35114f34da7722ff60a041fd543
generated_at: 2026-12-29T05:15:02.295088+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/job-drain.ts

## Purpose
The worker-side half of the durable fallback queue. It runs loops that claim held jobs from the `jobs` store and run them through the same handler and schema the broker's consumer uses, so a held job and a delivered one end the same way. It also runs consumers' `fallbackSweep`s while the broker is down.

## Key elements
- **`DrainConsumer`** (interface): what the drain needs from a consumer.
  - `queue`: the channel it serves.
  - `kind`: a `JobKind` that decides which worker role runs it.
  - `handler(message)`: returns `true` when done, `false` to park a permanent refusal, and throws on a transient failure.
  - `schema`: a Zod schema the held payload must still satisfy.
  - `fallbackSweep?`: an optional hook that sends what the broker would have carried.
- **`startJobDrain(consumers, role)`**: keeps only the consumers `isServedBy(role, …)`. It starts one loop for the urgent channel (`WORKER_CHANNELS.EMAIL_URGENT`) and one shared loop for the rest. It is idempotent while running, and it does nothing if no consumer is served.
- **`stopJobDrain(timeoutMs)`**: sets `stopped`, clears pending timers, and waits up to `timeoutMs` for in-flight turns via `settleWithin`.
- **`loop`** (internal): each turn runs the fallback sweeps if they are due, then `takeOne`. The next turn is scheduled after 0 ms if a job was found, or after `IDLE_POLL_MS` (5 s) if not. Errors in a turn are logged.
- **`takeOne`** (internal): claims at most one job with `claimNextJob(channels, CLAIM_LEASE_MS)` and runs it. A job whose channel has no consumer is parked.
- **`runJob`** (internal):
  - It validates the payload against the schema, and parks the job if validation fails.
  - It runs the handler under `renewWhile`.
  - On success, `completeJob` records it. If the handler returns `false`, the job is parked.
  - On a throw, the job is parked once `job.attempts + 1 >= NODE_QUEUE_MAX_ATTEMPTS`. Otherwise `retryJobLater` schedules a retry after `NODE_QUEUE_RETRY_DELAY_SECONDS`.
- **`renewWhile`** (internal): renews the job's lease every `CLAIM_LEASE_MS / 3` while the handler runs, so long jobs are not claimed twice. A worker that dies stops renewing, and the lease lapses.
- **`park`** (internal): increments `queue_jobs_dead_lettered_total` (labelled by queue), logs a warning, and calls `parkJob`.

## Relationships
- **`persistence/job-store.ts`**: provides the claim, complete, park, retry and lease-renew operations, `CLAIM_LEASE_MS`, and the `JobDocument` type.
- **`adapters/job-kinds.ts`**: provides `JobKind` and `isServedBy` for role filtering.
- **`adapters/queue.ts`**: `queueState()` is checked, and sweeps run only when it is `'unavailable'`.
- **`adapters/config.ts`**: `queueConfig()` supplies `NODE_QUEUE_MAX_ATTEMPTS` and `NODE_QUEUE_RETRY_DELAY_SECONDS`.
- **`observability/metrics-queue.ts`**: supplies the `queueJobsDeadLetteredTotal` counter.
- **`adapters/logger.ts`**: used for warnings and errors.
- **`runtime/config.ts`**: supplies the `WorkerRole` type.
- **`runtime/settle.ts`**: `settleWithin` bounds the wait in `stopJobDrain`.
- **`@types`** (`src/types/index.ts`): supplies `WORKER_CHANNELS`.
- **`app/workers.ts`** and **`runtime/server-lifecycle.ts`**: the neighbors that presumably start and stop the drain. This file only exports `startJobDrain` and `stopJobDrain`.
- **`tests/integration/job-drain.test.ts`**: the integration test for this module.

## Notes
- Each loop runs one job at a time. This is deliberate, because it is the rare fallback path and not the broker's prefetch.
- The urgent mail channel has its own loop so ordinary backlog never sits ahead of it. The urgent loop runs no sweeps.
- Fallback sweeps run at most every `FALLBACK_SWEEP_EVERY_MS` (15 s), and only in the shared loop. They run via `Promise.allSettled`, so one failing sweep does not block the others.
- State (`stopped`, `timers`, `turnsInFlight`) is module-level, so there is one drain per process. Timers are `unref`'d and do not keep the process alive.
- When a handler throws, `park` logs the raw `error` instead of `reason`. The row keeps the raw message text.
