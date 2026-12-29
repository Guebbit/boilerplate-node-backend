---
source: src/infrastructure/adapters/queue.ts
source_sha256: 62dce29e5ed16275984bf08983450360fdb6610904f94ed9c2f3d755bc9de13e
context_sha256: 98970f594532dbdb7429f76cc221c58746fa18053acf34189373a59d7dfdc460
generated_at: 2026-12-29T05:16:27.354781+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/queue.ts

## Purpose
RabbitMQ (AMQP 0-9-1) adapter for the app. It owns the broker connection, a single confirm channel, and consumer re-binding. When the broker isn't configured, its functions no-op. For example, `publishToQueue` returns `false`. Producers don't call it directly. They go through `job-dispatch.ts`, which either holds the job in a durable fallback queue (broker down) or tells the caller to run it inline (no broker configured).

## Key elements
- `getAmqpUrl` (internal): returns `NODE_RABBITMQ_URL` if set. Otherwise it builds `amqp://user:pass@host:port` from fragments, with the user and password URL-encoded. It returns `undefined` when no port is configured, which means the queue is off.
- `isQueueEnabled()`: exported. True when a URL is available and `NODE_RABBITMQ_ENABLED` is set. Callers check it before building a job payload, for example `enqueueEmail` sends inline instead.
- `currentChannel`: module-level `ConfirmChannel`, set on every (re)connect and cleared when it closes. `undefined` means callers take the slow lane. Nothing waits for it.
- `recoveringConnection`, `connectionStarted`: the amqplib recovery handle (used by `stopQueue`) and a guard so a burst of calls shares one dial.
- `unavailabilityLog`: a warn-once latch from `managed-connection`. It is shared by mid-flight publish failures and the connection's `disconnect` event, and it logs at `error` level.
- `setupChannel(model)`: amqplib's recovery `setup` hook. It runs after every successful (re)connect, creates a confirm channel, and replays consumers through `replayConsumers`. It also handles channel-only closes.
- `RECOVERY_OPTIONS` / `recoveryOptions()`: recovery config. Under test, `maxRetries` is 0. After `boundQueueRetries()`, it is capped at `JOB_MAX_RETRIES` (3).
- `boundQueueRetries()`: exported. The job runner calls it so an unreachable broker doesn't keep a short-lived job process alive forever. Servers never call it.
- `consumerTags`, `inFlightHandlers`: track registered consumers (what `stopQueue` cancels) and running handlers (so `stopQueue` can let them finish before closing).
- `CHANNEL_REOPEN_DELAY_MS` (1000) and `PRECONDITION_FAILED` (406): constants for channel reopening.

The file imports `stopQueue`, `publishToQueue`, `ensureConnecting`, `getChannel`, and `replayConsumers` by reference. They are referenced in the visible docblocks, but their implementations are beyond the shown portion.

## Relationships
- `job-dispatch.ts`: the producer-facing layer. It decides between the fallback queue and inline execution based on this adapter's state.
- `managed-connection.ts`: supplies `unavailabilityLatch` and `DependencyStatus`. Only the warn-once latch is reused. The connection lifecycle here is amqplib's own recovery, not `managed-connection`'s.
- `config.ts` (adapters): `queueConfig()` provides the `NODE_RABBITMQ_*` settings. It also enforces the refusal of default `guest`/`guest` credentials at boot for fragment-built URLs.
- `runtime/config.ts`: `isTestEnvironment()` selects the test retry policy.
- `logger.ts`: used for error logging.
- `metrics-queue.ts`: `queueJobsDeadLetteredTotal` is imported for dead-letter counting.
- `domain-primitives/time.ts`: `DAY_MS` is imported.
- Also imported: `settleWithin` from `runtime/settle`, `WORKER_CHANNELS` from `@types`, and `getJson` from `@guebbit/js-toolkit`. The visible portion doesn't show how they're used.
- `scripts/ops/run-job.ts`: the job runner, which calls `boundQueueRetries`.
- `email.worker.ts`, `image.worker.ts`, `workers.ts`, `process-boot.ts`, `job-drain.ts`, `mailer.ts`, `upload.ts`: neighbors in the graph, likely the consumers and lifecycle callers of this adapter. The visible portion doesn't show the exact interactions.

## Notes
- Reconnection uses amqplib's opt-in `recovery` option (2.0.1+), which retries forever with backoff and re-runs `setup`. A channel-only close is handled separately because recovery only reacts to connection drops.
- `PRECONDITION_FAILED` (406) is not retried. It is logged every time, not once, because only a deploy and restart can fix a queue-argument mismatch. Queue work runs inline in the meantime.
- Reopen timers are `.unref()`'d so they don't hang tests or graceful shutdown.
- A confirm channel is used so `publishToQueue` can tell a real broker failure from local write-buffer backpressure.
- A generation counter bumped by `stopQueue` closes any connection that lands after a stop.
