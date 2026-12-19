---
source: tests/unit/infrastructure/adapters/queue.test.ts
source_sha256: 421df7212de841db811384de92346ed26b985952a6b38d750907a67fc6555f8e
context_sha256: dd12580bda9e3c6bb020a3d720dfcd89abdc609d5161498c511cafba102f812e
generated_at: 2026-12-19T06:35:21.143360+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/queue.test.ts

## Purpose
Jest unit tests for the RabbitMQ queue adapter (`@infrastructure/adapters/queue`). It replaces `amqplib` with in-file mocks so the adapter's behavior can be checked without a real broker. The mocks cover enabling and disabling the queue, connecting, publishing, consuming, dead-lettering, parked-message counts, and reconnect handling.

## Key elements
- **Mocked `amqplib`**: `jest.mock('amqplib')` routes `connect` to `mockConnect`. `connectLikeAmqplib` follows amqplib's recovery contract:
  - It awaits the captured `recovery.setup` callback before it resolves.
  - It resolves once, on the first connect.
  - It returns `recoveringModelMock`, which exposes `createConfirmChannel`, `createChannel`, `on` and `close`.
- **Channel mocks**: `channelMock()` builds a channel from `mockAck`, `mockNack`, `mockSendToQueue`, `mockAssertQueue`, `mockAssertExchange`, `mockBindQueue`, `mockPrefetch`, `mockConsume`, `mockCancel`, `mockChannelClose` and `mockChannelOn`.
  - `mockSendToQueue` invokes the confirm callback with no error by default, which simulates a successful broker confirm. Tests override it to simulate backpressure, a refusal, or a confirm that never arrives.
- **Plain channel for `parkedCounts()`**: `mockCreateChannel`, `mockPlainAssertQueue` and `mockPlainChannelClose` form a separate plain channel. A broker error while checking one queue's dead-letter depth therefore cannot be mistaken for an error on the shared publish channel.
- **Reconnect helpers**: `modelListeners`, `emitModelEvent` and `simulateReconnect`. `simulateReconnect` re-runs the captured `setup` on a fresh model and then emits `connect`.
- **Env helpers**: `enableRabbitMQ`, `disableRabbitMQ` and `ensureConnected`. `ensureConnected` enables the queue, runs `stopQueue()` then `startQueue()`, and awaits the connect promise.
- **Mirrored constants**: `QUORUM_QUEUE_TYPE`, `DEAD_LETTER_ARGUMENTS` (quorum plus a 7-day `x-message-ttl`) and `AT_LEAST_ONCE_DEAD_LETTERING`. These are not exported by `queue.ts`, so they are copied here so a change to the real arguments breaks the `assertQueue` expectations.
- **`beforeEach`**: resets `mockConnect`, `mockCreateChannel` and `mockPlainAssertQueue` to their defaults, so an unused `mockImplementationOnce` from one case does not leak into the next.
- **Visible `describe` blocks**:
  - `isQueueEnabled()` covers the env var combinations (URL, HOST+PORT, `NODE_RABBITMQ_ENABLED=0`) and URL-encoding of credentials assembled from parts.
  - `publishToQueue()` covers the disabled case (returns `false`) and a successful publish.
- **Other imports**: the file also imports `consumeFromQueue`, `stopConsuming`, `boundQueueRetries`, `redactedBrokerTarget`, `parkedCounts`, `DEAD_LETTER_EXCHANGE`, `deadLetterQueueOf`, `RETRY_ATTEMPT_HEADER`, `queueJobsDeadLetteredTotal`, `logger`, `EmailJobPayloadSchema`, `WORKER_CHANNELS`, `once` and zod. These are used by later tests that fall outside the visible portion.

## Relationships
- **`src/infrastructure/adapters/queue.ts`**: the module under test. Every adapter function it exports is imported and exercised here.
- **`src/infrastructure/adapters/logger.ts`**: `logger` is imported so tests can check what the adapter logs.
- **`src/infrastructure/observability/metrics-queue.ts`**: `queueJobsDeadLetteredTotal` is imported, presumably to check the dead-letter metric.
- **`src/types/index.ts`**: provides `EmailJobPayloadSchema` and `WORKER_CHANNELS` through the `@types` alias.
- **`tests/support/environment.ts`**: provides `setEnvironment`, imported as `@tests/environment`. It toggles the `NODE_RABBITMQ_*` variables.
- **Account and webhook services** (`reauth`, `two-factor-outcomes`, `attempt`, `deliveries`, `publish`, `sweep`): these are graph neighbors, and the visible portion has no direct interaction with them. They are likely consumers of the queue adapter.

## Notes
- `getChannel()` in `queue.ts` deliberately never waits for a connection. Tests that need a ready channel must use `ensureConnected()`.
- Publishing now waits for the confirm callback, not `sendToQueue`'s return value. Backpressure is the case where `sendToQueue` returns `false` but the callback still reports success.
- Most `describe` blocks use `afterEach(disableRabbitMQ)` to stop one test's env state leaking into another.
- The `enableRabbitMQ` URL in the test is masked in the source (`******localhost:5672`).
