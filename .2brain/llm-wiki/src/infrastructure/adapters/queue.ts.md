---
source: src/infrastructure/adapters/queue.ts
source_sha256: 12aa42a689398a48c2b35d691f0b2ae2fd1fc381bf23092179f7d8d916e3913f
context_sha256: c25068505d7f0e647c1ab633283d15dbf2e6fb10debb52e58154ab36ab2ee9e4
generated_at: 2026-12-14T07:45:03.419808+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/queue.ts

## Purpose
RabbitMQ (AMQP 0-9-1) adapter built on `amqplib`. It owns the single confirm channel this process publishes and consumes on, and it keeps that channel alive across reconnects. When the broker is not configured, every function is a no-op and `publishToQueue` returns `false`. Producers go through `job-dispatch.ts`, which either holds the job in the durable fallback queue (broker down) or has the caller run it inline (no broker configured).

## Key elements
- `getAmqpUrl` (internal): uses `NODE_RABBITMQ_URL` if set. Otherwise it builds an `amqp://` URL from the user, password, host and port, with user and password URI-encoded. It returns `undefined` when there is no URL and no port, which means the queue is off.
- `isQueueEnabled()`: exported. True when a URL exists and `NODE_RABBITMQ_ENABLED` is set. Callers check it before building a job payload (for example `enqueueEmail` sends inline).
- `currentChannel`: module-level `ConfirmChannel`. It is a confirm channel so `publishToQueue` can use the broker's own acknowledgement to tell a real failure from write-buffer backpressure.
- `recoveringConnection`, `connectionStarted`, `connectionGeneration`: connection state. `stopQueue` closes the connection. The generation counter makes a connection that lands after a stop get closed instead of kept.
- `unavailabilityLog`: warn-once latch from `managed-connection`. It is shared by mid-flight publish failures and the connection's `disconnect` event, and it logs at `error` level.
- `setupChannel(model)`: amqplib's recovery `setup` hook. It runs after every (re)connect, creates a confirm channel, wires `error` and `close` handlers, sets `currentChannel`, and calls `replayConsumers` to re-bind consumers.
- `RECOVERY_OPTIONS` / `recoveryOptions()`: recovery config. `maxRetries: 0` under test. `boundQueueRetries()` caps retries at `JOB_MAX_RETRIES` (3).
- `boundQueueRetries()`: exported. The job runner calls it so a scheduled job gives up on an unreachable broker instead of retrying forever. Servers never call it.
- `consumerTags` and `inFlightHandlers`: sets tracking registered consumers and running handlers, so `stopQueue` can cancel consumers and let handlers finish.
- Constants: `CHANNEL_REOPEN_DELAY_MS` (1000) and `PRECONDITION_FAILED` (406).

The `ensureConnecting` function, `publishToQueue`, `stopQueue`, `getChannel`, `replayConsumers` and `assertJobQueue` are referenced in the visible docblocks, but their code is not shown here.

## Relationships
- `config.ts`: `queueConfig()` supplies the connection settings and the enabled flag.
- `managed-connection.ts`: supplies `unavailabilityLatch` and the `DependencyStatus` type. Only its warn-once latch is reused; its demand-driven lifecycle is not (that stays with Redis).
- `logger.ts`: reports outages and PRECONDITION_FAILED at `error` level.
- `metrics-queue.ts`: `queueJobsDeadLetteredTotal` is imported from it.
- `time.ts`: `DAY_MS` is imported from it.
- `job-dispatch.ts`: the producer entry point. It decides between the fallback queue and inline execution based on this adapter's state.
- `src/app/workers.ts`, `email.worker.ts` and `image.worker.ts`: the consumer side of this adapter's queues. The visible code does not show how they bind.
- `scripts/ops/run-job.ts`: the job runner that the `boundQueueRetries` docblock refers to.

## Notes
- amqplib's own `recovery` option handles reconnects, with infinite retries by default. This adapter does not use `managed-connection`'s lifecycle.
- A channel can close while the connection stays up, which recovery does not see. `setupChannel` then re-opens a channel on the same connection after 1 s, using an `.unref()`'d timer.
- On `PRECONDITION_FAILED` (406, a queue already exists with different arguments), there is no retry. It is logged at `error` on every occurrence rather than through the once-only latch. Queue work then runs inline until the queue is redeclared and the app restarted.
- A dead queue is logged at `error`, not `warn`. Callers such as `quarantineUploadedImages` and `enqueueImageDigest` fall back to inline work, which changes request latency.
- Under test, `maxRetries: 0` is set because amqplib's retry timer is not `.unref()`'d and would keep the process alive.
- Several imports (`getJson`, `ZodType`, `WORKER_CHANNELS`, `settleWithin`, `ConsumeMessage`, `MessagePropertyHeaders`) are used by code beyond the visible portion of the file.
