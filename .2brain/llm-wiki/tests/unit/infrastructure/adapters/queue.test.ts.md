---
source: tests/unit/infrastructure/adapters/queue.test.ts
source_sha256: 421df7212de841db811384de92346ed26b985952a6b38d750907a67fc6555f8e
context_sha256: 77ef079bc706e8b8659dfc830bb825cda21b0fea559ea86505adb66910b17c23
generated_at: 2026-12-19T04:46:40.560397+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/queue.test.ts

## Purpose
Jest unit tests for the RabbitMQ queue adapter (`@infrastructure/adapters/queue`). The tests replace `amqplib` with hand-built mocks, so they check the adapter's behavior without a real broker. This includes connection recovery, publisher confirms, quorum-queue declarations and dead-lettering.

## Key elements
- **Mock amqplib** (`jest.mock('amqplib')`): `connect` delegates to `mockConnect`. `connectLikeAmqplib` replays amqplib's recovery contract:
  - `setup` is awaited before `connect` resolves.
  - `connect` resolves only once.
  - Reconnects surface as `connect`/`disconnect` events on the model.
- **Channel mocks**: `channelMock()` builds a confirm channel with every method mocked: `ack`, `nack`, `assertQueue`, `assertExchange`, `bindQueue`, `sendToQueue`, `prefetch`, `consume`, `cancel`, `close` and `on`.
  - `mockSendToQueue` invokes the confirm callback synchronously with no error by default. Individual tests override it to simulate backpressure, a broker refusal, or a confirm that never arrives.
  - A separate plain channel (`mockCreateChannel`, `mockPlainAssertQueue`) serves `parkedCounts()`, so errors on it stay distinct from the shared publish channel.
- **Constants mirrored from `queue.ts`**: `QUORUM_QUEUE_TYPE`, `DEAD_LETTER_ARGUMENTS` (7-day `x-message-ttl`) and `AT_LEAST_ONCE_DEAD_LETTERING` (`x-dead-letter-strategy: at-least-once`, `x-overflow: reject-publish`). They are copied because `queue.ts` does not export them, and they are meant to catch accidental changes to the declaration arguments.
- **`simulateReconnect()`**: re-runs the captured `setup` on a fresh model, then emits `connect`. `emitModelEvent` fires the handlers `queue.ts` registered through `mockModelOn`.
- **Helpers**:
  - `enableRabbitMQ` / `disableRabbitMQ` set or clear the `NODE_RABBITMQ_*` env vars through `setEnvironment`.
  - `ensureConnected()` enables the queue, stops it, starts it again and awaits the connect promise. `getChannel()` never waits for a connection itself, so cases that need a channel call this first.
- **Visible test suites**: `isQueueEnabled()` and `publishToQueue()`. The `isQueueEnabled()` cases cover:
  - no env vars set
  - `NODE_RABBITMQ_URL` set
  - HOST plus PORT set
  - explicit disable with `NODE_RABBITMQ_ENABLED=0`
  - URL-encoding of credentials assembled from parts: `p@ss/w#rd` becomes `p%40ss%2Fw%23rd`, with host defaulting to `127.0.0.1`
- **Imports of the other adapter APIs**: `consumeFromQueue`, `stopConsuming`, `boundQueueRetries`, `redactedBrokerTarget`, `parkedCounts`, `deadLetterQueueOf`, `DEAD_LETTER_EXCHANGE` and `RETRY_ATTEMPT_HEADER`. Also `EmailJobPayloadSchema`, `WORKER_CHANNELS`, `once`, and zod.

## Relationships
- **`src/infrastructure/adapters/queue.ts`**: the module under test. Its exports are imported directly, and its internal declaration arguments are mirrored in the test constants.
- **`src/infrastructure/adapters/logger.ts`**: `logger` is imported, which suggests tests check what the queue logs.
- **`src/infrastructure/observability/metrics-queue.ts`**: `queueJobsDeadLetteredTotal` is imported, which suggests tests check the dead-letter counter.
- **`src/types/index.ts`** (via `@types`): supplies `EmailJobPayloadSchema` and `WORKER_CHANNELS`.
- **`tests/support/environment.ts`**: imported as `@tests/environment`. `setEnvironment` toggles the broker env vars.

## Notes
- `beforeEach` calls `mockReset` on `mockConnect`, `mockCreateChannel` and `mockPlainAssertQueue`, then restores their default implementations. This stops a leftover `mockImplementationOnce` from leaking into whichever case runs next, since `clearMocks` alone doesn't clear those.
- `publishToQueue` waits for the confirm callback, not the return value of `sendToQueue`.
- The suites call `afterEach(disableRabbitMQ)` so env state does not leak between cases.
