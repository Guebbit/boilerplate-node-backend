---
source: src/infrastructure/adapters/queue.ts
source_sha256: 62dce29e5ed16275984bf08983450360fdb6610904f94ed9c2f3d755bc9de13e
context_sha256: 333b0aa6e6252391ec01b754752d2474564924103fd994ad3dd4ab8de04305ea
generated_at: 2026-12-29T06:03:45.592266+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/queue.ts

## Purpose
RabbitMQ (AMQP 0-9-1) adapter built on `amqplib`. It owns the broker connection, a single confirm channel, and consumer registration. When the broker isn't configured or is unreachable, the adapter degrades to no-ops. For example, `publishToQueue` returns `false`. Producers go through `job-dispatch.ts`, which holds the job in a durable fallback queue (broker down) or runs it inline (no broker configured).

## Key elements
- `isQueueEnabled()`: true when an AMQP URL is configured and `NODE_RABBITMQ_ENABLED` is set. It is exported so callers can branch before building a payload (e.g. `enqueueEmail` sends inline).
- `getAmqpUrl()` (private): uses `NODE_RABBITMQ_URL` if set. Otherwise it assembles `amqp://user:pass@host:port` from fragments, URL-encoding the credentials. `NODE_RABBITMQ_PORT` is the required fragment. With no port, the queue is off.
- `setupChannel(model)`: amqplib's recovery `setup` hook. It runs after every (re)connect and is awaited. It creates a confirm channel, wires `error` and `close` handlers, stores it in `currentChannel`, and re-binds known consumers via `replayConsumers`.
- `RECOVERY_OPTIONS` / `recoveryOptions()`: pass `setup: setupChannel` to amqplib's `recovery` option. `maxRetries: 0` applies under test. `JOB_MAX_RETRIES = 3` applies once `boundQueueRetries()` has been called.
- `boundQueueRetries()`: exported. A job process calls it so it gives up on an unreachable broker after a few tries rather than retrying forever.
- Module state: `currentChannel`, `recoveringConnection`, `connectionStarted`, `consumerTags` and `inFlightHandlers`. `stopQueue` uses the last two to cancel consumers and let running handlers finish before closing.
- `unavailabilityLog`: a warn-once latch from `managed-connection`. It is shared by publish failures and the connection's `disconnect` event, and it logs at `error` level.
- `CHANNEL_REOPEN_DELAY_MS` (1000) and `PRECONDITION_FAILED` (406): constants used by the channel-close handling.

The file continues beyond what was shown here. It also references `ensureConnecting`, `publishToQueue`, `stopQueue`, `replayConsumers`, `assertJobQueue`, `getChannel`, and a generation counter bumped by `stopQueue`. This page does not describe their implementations.

## Relationships
- `config.ts`: `queueConfig()` supplies the `NODE_RABBITMQ_*` settings. That adapter also refuses default `guest`/`guest` credentials at boot for fragment-built URLs.
- `managed-connection.ts`: only its `unavailabilityLatch` and `DependencyStatus` are reused. Connection lifecycle is amqplib's `recovery`, not managed-connection's.
- `logger.ts`: logs unavailability and `PRECONDITION_FAILED` at `error` level.
- `metrics-queue.ts`: imports `queueJobsDeadLetteredTotal`, a dead-letter counter.
- `time.ts`: imports `DAY_MS`.
- `job-dispatch.ts`: the producer-side entry point. It uses the queue and falls back when `publishToQueue` fails or the queue is off.
- `email.worker.ts`, `image.worker.ts`, `workers.ts`, `job-drain.ts`, `process-boot.ts`, `scripts/ops/run-job.ts`, `scripts/ops/reapply-erasures.ts`, `mailer.ts` and `upload.ts` are neighbors that produce or consume jobs, or manage the process lifecycle. The visible part of the file doesn't show how they call into it.
- `run-job.ts`, as the job runner, is the intended caller of `boundQueueRetries()`. The file says only that "the job runner" calls it.

## Notes
- Publishing uses a confirm channel so the broker's acknowledgement tells a real failure from write-buffer backpressure.
- A channel can close while the connection stays up. Recovery doesn't see that, so `setupChannel` re-opens one after a 1s backoff on an `unref()`'d timer.
- `PRECONDITION_FAILED` (a queue exists with different arguments) is not retried. It is logged every time, and queue work runs inline until the queue is redeclared and the app restarted.
- Under test, `maxRetries: 0` means the adapter tries once and stays unavailable. This keeps the process from hanging on an unreachable compose hostname.
- Queue unavailability is logged at `error`, not `warn`. Unlike the cache, it changes request latency because work falls back to inline.
- A generation counter, bumped by `stopQueue`, makes a connection that lands after a stop get closed instead of kept.
- Docs: `docs/understand/rabbitmq.md#architecture`.
