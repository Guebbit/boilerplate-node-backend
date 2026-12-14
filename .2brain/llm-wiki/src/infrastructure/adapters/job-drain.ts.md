---
source: src/infrastructure/adapters/job-drain.ts
source_sha256: fda155e167ae366cd9dad1d217488d7b218cd214fad5ec15f61bb0905ab8c9ef
context_sha256: 6d05054cc8ad16e95483434a4a8abfce1441a35114f34da7722ff60a041fd543
generated_at: 2026-12-14T07:42:34.384231+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/job-drain.ts

## Purpose
The worker-side half of the durable fallback queue. It runs loops that claim held jobs from the `jobs` store and run them through the same handler and schema the broker's consumer uses, so a held job ends the same way a delivered one does. It also runs consumers' `fallbackSweep`s while the broker is down.

## Key elements
- `DrainConsumer` (interface): what the drain needs from a consumer.
  - `queue`: the channel.
  - `kind`: a `JobKind`, which decides the worker role that runs it.
  - `handler`: returns `true` when done, `false` to park a permanent refusal, and throws for a transient failure.
  - `schema`: a Zod schema the payload must still satisfy when claimed.
  - `fallbackSweep?`: an optional hook that sends work from the work's own durable rows.
- `startJobDrain(consumers, role)`: idempotent. It keeps the consumers that `isServedBy(role, …)` accepts and does nothing if none match. It starts one loop for the urgent channel (`WORKER_CHANNELS.EMAIL_URGENT`) with no sweeps, and one loop for all other served channels, which carries their sweeps.
- `stopJobDrain(timeoutMs)`: sets `stopped`, clears pending timers, and waits for in-flight turns via `settleWithin`, up to the timeout.
- `loop` (internal): each turn runs the fallback sweeps if they are due, then `takeOne`. It reschedules at once if a job was found and after `IDLE_POLL_MS` (5 s) if not. Errors in a turn are logged.
- `takeOne` (internal): claims at most one job with `claimNextJob` and runs it. A job with no matching consumer is parked.
- `runJob` (internal):
  - Validates the payload and parks it if invalid.
  - Runs the handler under `renewWhile`.
  - `true` completes the job and `false` parks it.
  - A throw is retried via `retryJobLater` after `NODE_QUEUE_RETRY_DELAY_SECONDS`, or parked once `attempts + 1 >= NODE_QUEUE_MAX_ATTEMPTS`.
- `renewWhile` (internal): renews the job lease every `CLAIM_LEASE_MS / 3` until the handler settles. This stops a long job from being claimed twice. A dead worker stops renewing, so its lease lapses.
- `park` (internal): increments `queue_jobs_dead_lettered_total`, logs a warning, and calls `parkJob`.

## Relationships
- `src/infrastructure/persistence/job-store.ts` provides the claim, complete, park, retry and lease-renew operations, plus `CLAIM_LEASE_MS` and `JobDocument`.
- `src/infrastructure/adapters/job-kinds.ts` provides `JobKind` and `isServedBy` for role filtering.
- `src/infrastructure/adapters/config.ts` provides `queueConfig()`, which supplies the retry delay and max attempts.
- `src/infrastructure/adapters/queue.ts` provides `queueState()`. Sweeps run only when it returns `'unavailable'`.
- `src/infrastructure/observability/metrics-queue.ts` provides the `queueJobsDeadLetteredTotal` counter.
- `src/infrastructure/runtime/config.ts` provides the `WorkerRole` type.
- `src/infrastructure/runtime/settle.ts` provides `settleWithin`, used when stopping.
- `src/infrastructure/adapters/logger.ts` is used for warnings and errors.
- `src/types/index.ts` provides `WORKER_CHANNELS`.
- `src/app/workers.ts` and `src/infrastructure/runtime/server-lifecycle.ts` are neighbors in the graph. They are presumably the callers of `startJobDrain` and `stopJobDrain`, but this file does not show it.
- `tests/integration/job-drain.test.ts` covers the module.

## Notes
- State is module-level (`stopped`, `timers`, `turnsInFlight`), so there is one drain per process. It starts out stopped.
- Each loop handles one job at a time. This is intentional, since the drain is the rare path and does not prefetch like the broker.
- The urgent loop never runs sweeps, so a backlog of ordinary jobs cannot delay urgent mail.
- Fallback sweeps run at most once every `FALLBACK_SWEEP_EVERY_MS` (15 s). They run via `Promise.allSettled`, so one failing sweep is logged and does not block the others.
- Timers are `unref`'d, so they never keep the process alive on their own.
