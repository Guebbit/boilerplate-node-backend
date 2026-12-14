---
source: tests/unit/infrastructure/adapters/queue.test.ts
source_sha256: c41526c69a1b5f5476147550555d2364d5c9b768e737a1fc096c13c44fe497e4
context_sha256: 77ef079bc706e8b8659dfc830bb825cda21b0fea559ea86505adb66910b17c23
generated_at: 2026-12-14T09:01:22.625358+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/queue.test.ts

## Purpose
Unit tests for the RabbitMQ queue adapter (`@infrastructure/adapters/queue`). The tests replace `amqplib` with in-file mocks, so the adapter's connection setup, confirm-channel publishing, consuming, dead-lettering and shutdown behavior can be checked without a real broker.

## Key elements
- **Mock channel layer**: `mockSendToQueue`, `mockAssertQueue`, `mockConsume`, `mockAck`, `mockNack`, `mockCancel`, `mockPrefetch`, `mockAssertExchange`, `mockBindQueue` and `mockChannelOn`. `channelMock()` assembles them into one channel object.
  - `mockSendToQueue` calls its confirm callback with no error by default, which simulates a broker confirm. Individual tests override it to simulate backpressure, a broker refusal, or a confirm that never arrives.
- **Mock connection**: `mockConnect` replays amqplib's recovery contract.
  - It awaits the `setup` callback before resolving.
  - It resolves only once, and reconnects are modeled as `connect`/`disconnect` events.
  - `capturedSetup` holds the `setup` callback.
  - `modelListeners`, `mockModelOn` and `emitModelEvent` record and fire the connection events.
  - `simulateReconnect()` re-runs `setup` and then emits `connect`.
- **Separate plain channel**: `mockCreateChannel`, `mockPlainAssertQueue` and `mockPlainChannelClose` back `parkedCounts()`. This channel is deliberately kept apart from the confirm channel.
- **Queue argument constants**: `QUORUM_QUEUE_TYPE`, `DEAD_LETTER_ARGUMENTS` (7-day `x-message-ttl`) and `AT_LEAST_ONCE_DEAD_LETTERING` (`at-least-once` strategy, `reject-publish` overflow). They mirror values that are not exported from `queue.ts`, and they are used in `assertQueue` expectations.
- **Helpers**: `enableRabbitMQ()` sets `NODE_RABBITMQ_URL`. `disableRabbitMQ()` clears all `NODE_RABBITMQ_*` variables. `ensureConnected()` enables the queue, restarts it, and awaits the connection.
- **Test suites** (visible in this excerpt): `isQueueEnabled()` and `publishToQueue()`.
  - `isQueueEnabled()` covers URL, HOST+PORT, and the explicit disable flag. It also checks that credentials assembled from parts are URL-encoded, e.g. `p@ss/w#rd` becomes `p%40ss%2Fw%23rd`, with a host of `127.0.0.1`.
  - `publishToQueue()` covers the disabled case, publishing with `{ persistent: true }` and a callback, and backpressure still resolving `true` once the broker confirms.
- **Imported under test**: `isQueueEnabled`, `publishToQueue`, `consumeFromQueue`, `startQueue`, `stopQueue`, `stopConsuming`, `boundQueueRetries`, `redactedBrokerTarget`, `parkedCounts`, `DEAD_LETTER_EXCHANGE`, `deadLetterQueueOf` and `RETRY_ATTEMPT_HEADER`.

## Relationships
- **`src/infrastructure/adapters/queue.ts`**: the module under test, exercised through its public API only. Its non-exported queue arguments are mirrored as constants here.
- **`src/types/index.ts`** (via `@types`): supplies `EmailJobPayloadSchema` and `WORKER_CHANNELS`, which are imported in this file.
- **`src/infrastructure/adapters/logger.ts`**: `logger` is imported here, presumably so tests can observe logging from the queue.
- **`src/infrastructure/observability/metrics-queue.ts`**: `queueJobsDeadLetteredTotal` is imported, presumably so tests can check the dead-letter metric.
- **`tests/support/environment.ts`** (via `@tests/environment`): `setEnvironment` toggles the `NODE_RABBITMQ_*` variables per case.

## Notes
- `publishToQueue` waits for the broker's confirm callback, not for `sendToQueue`'s boolean return. A `false` return only means the local write buffer needs to drain. The tests are written around this so that a caller's inline fallback does not run alongside a publish that succeeds.
- `getChannel()` never waits for a connection, so most cases call `ensureConnected()` first.
- Most suites reset state with `afterEach(disableRabbitMQ)`.
- The 7-day TTL and the argument constants are duplicated here on purpose. A change in `queue.ts` should fail these tests instead of passing silently.
