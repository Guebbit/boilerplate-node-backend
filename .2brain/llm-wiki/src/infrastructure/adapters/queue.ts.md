---
source: src/infrastructure/adapters/queue.ts
source_sha256: 12aa42a689398a48c2b35d691f0b2ae2fd1fc381bf23092179f7d8d916e3913f
context_sha256: 0b565c1fb0cd635754d6a545dd59db59a984c4f1c30de7915facce7ad5ece7b4
generated_at: 2026-12-14T10:35:36.430866+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/queue.ts

## Purpose
RabbitMQ (AMQP 0-9-1) adapter built on `amqplib`. It owns the process's single confirm channel, queue declaration and consumer binding. When the broker isn't configured or is unreachable, its functions no-op (`publishToQueue` returns `false`). Producers go through `job-dispatch.ts`, which either holds the job in a durable fallback queue (broker down) or tells the caller to run it inline (no broker configured).

## Key elements
- `isQueueEnabled()` – true when an AMQP URL can be built and `NODE_RABBITMQ_ENABLED` is set. It is exported so callers can branch before building a payload (e.g. `enqueueEmail` sends inline).
- `getAmqpUrl()` (private) – uses `NODE_RABBITMQ_URL` if set. Otherwise it assembles `amqp://user:pass@host:port` from fragments, URL-encoding the credentials. `NODE_RABBITMQ_PORT` is the required fragment; without it the queue is off.
- `setupChannel(model)` – amqplib's recovery `setup` callback, run after every (re)connect including the first. It:
  - creates a confirm channel;
  - wires `error` and `close` handlers;
  - sets `currentChannel`;
  - calls `replayConsumers` to re-bind known consumers.
- `RECOVERY_OPTIONS` / `recoveryOptions()` – recovery config. Under test, `maxRetries: 0`. When bounded, `maxRetries` is capped at `JOB_MAX_RETRIES` (3).
- `boundQueueRetries()` – exported. The job runner calls it so an unreachable broker doesn't keep the process alive forever. Servers never call it.
- Module state:
  - `currentChannel`
  - `recoveringConnection`
  - `connectionStarted`
  - `connectionGeneration` (bumped by `stopQueue` so late-landing dials are closed)
  - `consumerTags`
  - `inFlightHandlers`
- `unavailabilityLog` – a warn-once latch (from `managed-connection`), logged at `error` level. It is shared by publish failures and the connection's `disconnect` event.
- Constants: `CHANNEL_REOPEN_DELAY_MS` (1000) and `PRECONDITION_FAILED` (406).

The file continues past what is shown here. The docs and comments also refer to `publishToQueue`, `stopQueue`, `ensureConnecting`, `replayConsumers`, `getChannel` and `assertJobQueue`.

## Relationships
- `config.ts` – `queueConfig()` supplies the `NODE_RABBITMQ_*` settings.
- `logger.ts` – used to log outages and queue declaration refusals.
- `managed-connection.ts` – only its `unavailabilityLatch` / `DependencyStatus` are reused. Redis keeps its own demand-driven lifecycle there, while this adapter relies on amqplib's `recovery` option.
- `job-dispatch.ts` – the producer-side entry point. It falls back to a durable queue or inline execution when `publishToQueue` fails or the queue is disabled.
- `@domain-primitives/time` – imports `DAY_MS`.
- `@types` – imports `WORKER_CHANNELS`.
- `@infrastructure/runtime/config` and `@infrastructure/runtime/settle` – imports `isTestEnvironment` and `settleWithin`.
- `@infrastructure/observability/metrics-queue` – imports the `queueJobsDeadLetteredTotal` metric.
- Other neighbors are listed in the dependency graph. They include `run-job.ts`, `reapply-erasures.ts`, `process-boot.ts`, `workers.ts`, `email.worker.ts`, `image.worker.ts`, `job-drain.ts`, `mailer.ts`, `upload.ts` and `live-broker.ts`. The visible portion of the file doesn't show how they use it.

## Notes
- It uses a confirm channel, not a plain one, so a genuinely failed publish can be told apart from local write-buffer backpressure.
- A channel can close while its connection stays up, and amqplib recovery doesn't see that. The `close` handler therefore re-opens the channel after 1 s via an `.unref()`'d timer.
- `PRECONDITION_FAILED` (406) is the exception. It is not retried and is logged every time, because only a deploy and restart can fix a mismatched queue declaration. Work then runs inline.
- Retry timers are `.unref()`'d and `maxRetries` is 0 under test, so unreachable-broker retries don't hang test processes or shutdowns.
- `.env` points at the compose hostname, which doesn't resolve outside compose. Unreachable-broker retries are therefore routine locally.
- Further detail: `docs/understand/rabbitmq.md#architecture`.
