---
source: tests/unit/infrastructure/adapters/queue.test.ts
source_sha256: c41526c69a1b5f5476147550555d2364d5c9b768e737a1fc096c13c44fe497e4
context_sha256: dd12580bda9e3c6bb020a3d720dfcd89abdc609d5161498c511cafba102f812e
generated_at: 2026-12-14T13:43:37.221785+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/queue.test.ts

## Purpose
Unit tests for the RabbitMQ queue adapter (`@infrastructure/adapters/queue`). It mocks `amqplib` completely, so no broker is needed. The tests cover enablement detection, publishing with publisher confirms, consuming, dead-lettering and retry bounds, connection recovery, and graceful shutdown.

## Key elements
- **amqplib mock**: `mockConnect` replays amqplib's recovery contract. It awaits the captured `setup` callback before resolving, and resolves only once. Later reconnects are simulated by `simulateReconnect()`, which re-runs `setup` and then emits `connect`.
- **Channel mocks**: `channelMock()` builds a channel with `mockAck`, `mockNack`, `mockSendToQueue`, `mockAssertQueue`, `mockAssertExchange`, `mockBindQueue`, `mockConsume`, `mockCancel`, `mockPrefetch` and `mockChannelClose`.
  - The default `mockSendToQueue` invokes its confirm callback synchronously with no error.
  - Tests override it to simulate backpressure, broker refusal, or a confirm that never arrives.
- **Separate plain channel**: `parkedCounts()` uses its own channel from `mockCreateChannel`, backed by `mockPlainAssertQueue`. This is deliberately separate from the confirm channel.
- **Model events**: `modelListeners`, `mockModelOn` and `emitModelEvent` capture and fire the connection's `connect` and `disconnect` handlers.
- **Quorum queue constants**: `QUORUM_QUEUE_TYPE`, `DEAD_LETTER_ARGUMENTS` (7-day `x-message-ttl`) and `AT_LEAST_ONCE_DEAD_LETTERING` (`at-least-once` strategy, `reject-publish` overflow). These mirror arguments that `queue.ts` doesn't export.
- **Helpers**: `enableRabbitMQ()` and `disableRabbitMQ()` set or clear the `NODE_RABBITMQ_*` env vars through `setEnvironment`. `ensureConnected()` enables the queue, restarts it, and awaits the connect promise.
- **Visible suites**: `isQueueEnabled()` and `publishToQueue()`.
  - The `isQueueEnabled()` cases cover URL, HOST+PORT, and an explicit `NODE_RABBITMQ_ENABLED=0`. They also check that credentials built from parts are URL-encoded.
  - The `publishToQueue()` cases cover `false` when disabled, a persistent publish with a confirm callback, and `true` on backpressure once the broker confirms.
- **Imports under test**: `startQueue`, `stopQueue`, `stopConsuming`, `consumeFromQueue`, `boundQueueRetries`, `redactedBrokerTarget`, `parkedCounts`, `DEAD_LETTER_EXCHANGE`, `deadLetterQueueOf` and `RETRY_ATTEMPT_HEADER`. The suites that exercise them lie beyond what is shown here.

## Relationships
- **`src/infrastructure/adapters/queue.ts`**: the module under test.
- **`src/infrastructure/adapters/logger.ts`**: `logger` is imported, presumably so tests can assert on logging.
- **`src/infrastructure/observability/metrics-queue.ts`**: `queueJobsDeadLetteredTotal` is imported, presumably to check the dead-letter metric.
- **`src/types/index.ts`** (`@types`): provides `EmailJobPayloadSchema` and `WORKER_CHANNELS`.
- **`tests/support/environment.ts`** (`@tests/environment`): provides `setEnvironment`, which toggles the RabbitMQ env vars.
- **Webhook and account services** (`webhooks/services/{attempt,deliveries,publish,sweep}.ts`, `account/services/{reauth,two-factor-outcomes}.ts`): these are graph neighbors, probably queue consumers or publishers. The visible portion of the test doesn't reference them directly.

## Notes
- `publishToQueue` waits for the broker's confirm callback, not `sendToQueue`'s boolean return. That return value only signals local write-buffer backpressure. This avoids a caller running an inline fallback alongside a publish that actually succeeds.
- `getChannel()` never waits for a connection. Tests that need a channel must use `ensureConnected()`.
- Each `afterEach(disableRabbitMQ)` resets the env, so tests don't leak queue enablement into each other.
