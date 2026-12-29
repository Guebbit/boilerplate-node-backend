---
source: src/infrastructure/adapters/job-drain.ts
source_sha256: 786357be38e16b13706f0908b482768e36129b70e44aa68071cb35b351382b1f
context_sha256: 6d05054cc8ad16e95483434a4a8abfce1441a35114f34da7722ff60a041fd543
generated_at: 2026-12-29T06:02:19.883383+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/job-drain.ts

## Purpose
The worker-side half of the durable fallback queue. It runs loops that claim held jobs from the `jobs` store and process them with the same handler and schema the broker's consumer uses. A held job and a delivered one therefore end the same way. It also runs consumers' `fallbackSweep` hooks while the broker is down.

## Key elements
- **`DrainConsumer`** (interface): `queue` (channel), `kind` (`JobKind`), `handler(message)` (true = done, false = park as a permanent refusal, throw = transient failure), `schema` (Zod contract re-checked at claim time), and an optional `fallbackSweep`.
- **`startJobDrain(consumers, role)`**: filters consumers with `isServedBy(role, …)` and does nothing if none match. It starts one loop for the urgent channel (`WORKER_CHANNELS.EMAIL_URGENT`) and one shared loop for the rest. It is idempotent while running. Only the shared loop gets the `fallbackSweep`s.
- **`stopJobDrain(timeoutMs)`**: sets the stop flag, clears pending timers, then waits up to `timeoutMs` for in-flight turns via `settleWithin`.
- **`loop` / `takeOne` / `runJob`** (internal):
  - `takeOne` claims one job with `claimNextJob`.
  - `runJob` validates the payload, runs the handler and records the outcome.
  - `loop` schedules the next turn: immediately after a job was found, otherwise after `IDLE_POLL_MS` (5 s).
- **`park`**: increments `queue_jobs_dead_lettered_total`, logs a warning, then calls `parkJob`.
- **`renewWhile`**: renews the job lease every `CLAIM_LEASE_MS / 3` while the handler runs, so long jobs aren't claimed twice.

## Relationships
- **`persistence/job-store.ts`**: provides `claimNextJob`, `completeJob`, `parkJob`, `retryJobLater`, `renewJobLease`, `CLAIM_LEASE_MS` and `JobDocument`.
- **`adapters/config.ts`**: `queueConfig()` supplies `NODE_QUEUE_MAX_ATTEMPTS` and `NODE_QUEUE_RETRY_DELAY_SECONDS`.
- **`adapters/job-kinds.ts`**: supplies `JobKind` and `isServedBy` for role filtering.
- **`adapters/queue.ts`**: `queueState()` is checked for `'unavailable'` before running sweeps.
- **`observability/metrics-queue.ts`**: the `queueJobsDeadLetteredTotal` counter.
- **`adapters/logger.ts`**: logging.
- **`runtime/config.ts`**: the `WorkerRole` type.
- **`runtime/settle.ts`**: `settleWithin`, used on shutdown.
- **`@types`** (`src/types/index.ts`): `WORKER_CHANNELS`.
- **Callers**: `src/app/workers.ts` and `runtime/server-lifecycle.ts` are neighbors that presumably start and stop the drain. This file doesn't show that wiring. `tests/integration/job-drain.test.ts` covers the module.

## Notes
- Each loop processes one job at a time. This is the rare fallback path, not the broker's prefetch model.
- A thrown error retries after the configured delay. The job is parked once `job.attempts + 1 >= NODE_QUEUE_MAX_ATTEMPTS`. A schema failure or a `false` return parks immediately without retrying.
- A claimed job whose channel has no consumer is parked with the reason `no consumer for this channel`.
- Fallback sweeps run at most every 15 s (`FALLBACK_SWEEP_EVERY_MS`), and only while `queueState()` is `'unavailable'`. A rejected sweep is logged and doesn't stop the turn.
- Module state (`stopped`, `timers`, `turnsInFlight`) is global, so there is one drain per process. All timers are `unref`'d, so they never keep the process alive.
- Per-turn errors are caught and logged, and the loop continues.
