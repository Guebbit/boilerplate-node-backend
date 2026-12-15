---
source: src/infrastructure/adapters/job-drain.ts
source_sha256: fda155e167ae366cd9dad1d217488d7b218cd214fad5ec15f61bb0905ab8c9ef
context_sha256: 6d05054cc8ad16e95483434a4a8abfce1441a35114f34da7722ff60a041fd543
generated_at: 2026-12-14T10:33:08.556062+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/job-drain.ts

## Purpose
The worker-side half of the durable fallback queue. It runs loops that claim held jobs from the `jobs` store and run them through the same handler and schema the broker's consumer uses, so a held job and a delivered one end the same way. It also runs consumers' `fallbackSweep`s while the broker is down.

## Key elements
- **`DrainConsumer`** (interface): what the drain needs of a consumer.
  - `queue`: the channel it serves.
  - `kind`: a `JobKind` that decides which worker role runs it.
  - `handler(message)`: returns `true` when done, `false` to park a permanent refusal, and throws on a transient failure.
  - `schema`: the contract a held payload must still satisfy when claimed.
  - `fallbackSweep?`: an optional hook that sends what the broker would have carried, from the work's own durable rows.
- **`startJobDrain(consumers, role)`**: filters consumers with `isServedBy(role, …)` and starts the loops. It is idempotent while running, and it does nothing if no consumer is served.
  - The urgent channel (`WORKER_CHANNELS.EMAIL_URGENT`) gets its own loop, so ordinary backlog never sits ahead of it.
  - All other served channels share a second loop, which also receives their `fallbackSweep`s.
- **`stopJobDrain(timeoutMs)`**: sets the stop flag, clears pending timers, and waits for in-flight turns via `settleWithin(turnsInFlight, timeoutMs)`.
- **`loop` / `takeOne`** (internal): each turn first runs the due fallback sweeps, then claims and runs at most one job. If a job was found, the next turn is scheduled at once (0 ms). Otherwise it waits `IDLE_POLL_MS` (5 s). Timers are `unref`'d.
- **`runJob`** (internal): validates the payload with the schema, then runs the handler while the lease is renewed.
  - Invalid payload: parked.
  - Handler returns `true`: the job is completed.
  - Handler returns `false`: the job is parked.
  - Handler throws: the job is parked once `job.attempts + 1 >= NODE_QUEUE_MAX_ATTEMPTS`, otherwise retried after `NODE_QUEUE_RETRY_DELAY_SECONDS`.
- **`renewWhile`** (internal): renews the job lease every `CLAIM_LEASE_MS / 3` until the handler settles. Renewal failures are logged as warnings.
- **`park`** (internal): increments `queueJobsDeadLetteredTotal` (labelled by queue), logs a warning, and calls `parkJob`.

## Relationships
- **`src/infrastructure/persistence/job-store.ts`**: provides `claimNextJob`, `completeJob`, `parkJob`, `retryJobLater`, `renewJobLease`, `CLAIM_LEASE_MS`, and the `JobDocument` type.
- **`src/infrastructure/adapters/job-kinds.ts`**: `isServedBy` and `JobKind` decide which consumers a worker role runs.
- **`src/infrastructure/adapters/config.ts`**: `queueConfig()` supplies `NODE_QUEUE_MAX_ATTEMPTS` and `NODE_QUEUE_RETRY_DELAY_SECONDS`.
- **`src/infrastructure/adapters/queue.ts`**: `queueState()` is checked for `'unavailable'` to decide whether to run fallback sweeps.
- **`src/infrastructure/observability/metrics-queue.ts`**: `queueJobsDeadLetteredTotal` counts parked jobs.
- **`src/infrastructure/adapters/logger.ts`**: used for warnings and errors.
- **`src/infrastructure/runtime/config.ts`**: provides the `WorkerRole` type.
- **`src/infrastructure/runtime/settle.ts`**: `settleWithin` bounds the shutdown wait.
- **`@types`** (`src/types/index.ts`): provides `WORKER_CHANNELS`.
- **`src/app/workers.ts` and `src/infrastructure/runtime/server-lifecycle.ts`**: presumably the callers that start and stop the drain. This is not visible in this file.
- **`tests/integration/job-drain.test.ts`**: integration tests for this module.

## Notes
- State is module-level (`stopped`, `timers`, `turnsInFlight`), so there is one drain per process.
- Fallback sweeps run at most every `FALLBACK_SWEEP_EVERY_MS` (15 s) and only while `queueState() === 'unavailable'`. Failures are logged without stopping the loop.
- The urgent loop never runs sweeps.
- Each loop handles one job at a time. This path is meant to be rare, unlike the broker's prefetch.
- A claimed job whose channel has no consumer is parked as a stale row.
- If a worker dies, it stops renewing the lease, which then lapses on its own.
