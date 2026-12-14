---
source: tests/broker/live-broker.test.ts
source_sha256: 3a930e7e4f68a4a5675d21ee7f4332f0bd65efa9c1293f2eeddcd8062229f5eb
context_sha256: 4ebe65a9022e5b80c6df9668eb485e1a068d07bbcc3cf55823302aca374b7424
generated_at: 2026-12-14T08:22:38.915347+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/broker/live-broker.test.ts

## Purpose
Integration test suite for the live entry's broker gate (`createBrokerGate` in `scenarios/support/live-broker.ts`), run against a real throwaway RabbitMQ rather than a mocked `amqplib`. It verifies that a restore can't run with jobs queued before it, and that the first snapshot isn't taken while workers still have jobs to do. A real broker is needed to confirm that `purgeQueue` empties a quorum queue and that `checkQueue` on an undeclared queue behaves safely. It requires a broker via `tests/broker/support/rabbitmq.ts`.

## Key elements
- **`mockOutbox` / `jest.mock('@kernel/outbox')`**: stubs the outbox. `relayOutbox` does nothing, and `outboxEventModel.countDocuments` returns `mockOutbox.pending`, which each case sets.
- **Constants**: `WORK_QUEUE` (`worker.email.send`), `GATE_TIMEOUT_MS` (600), `QUIET_TIMEOUT_MS` (30 s), `STATISTICS_LAG_MS` (20 s). The Jest timeout is 120 s.
- **Lifecycle hooks**:
  - `beforeAll` starts the broker and opens an amqplib connection.
  - `afterAll` closes the connection and stops the broker.
  - `beforeEach` resets the outbox count, points `E2E_RABBITMQ_MANAGEMENT_URL` at the broker, and purges so every case starts empty.
- **Helpers**:
  - `onBroker` runs a body with `NODE_RABBITMQ_URL` set to the test broker.
  - `queueOne` declares a durable queue and publishes one message.
  - `depthOf` returns a queue's ready-message count.
  - `holdOne` consumes one message without acking and returns an ack function.
- **Test groups**:
  - `quiesce`: resolves on an undeclared broker. It rejects, naming the queue, for a waiting work-queue message. It also waits for retry queues and for pending outbox rows (`pending outbox rows: 2`).
  - `purge`: empties the work, retry and dead-letter queues, then the broker is quiet. It leaves undeclared queues alone.
  - `a job a worker holds`: an unacked message blocks `quiesce` ("held by a worker"). It also makes `purge` fail with "still holds" until acked.
  - `a management API that cannot be asked`: the gate refuses to build without `E2E_RABBITMQ_MANAGEMENT_URL`. With an unreachable URL, `quiesce` and `purge` reject with `BrokerUnavailableError`.
  - `a gate for a switched-off queue`: with `NODE_RABBITMQ_ENABLED=0`, both calls resolve `undefined` and never connect.

## Relationships
- `scenarios/support/live-broker.ts`: the unit under test (`createBrokerGate`, with `quiesce()` and `purge()`).
- `scenarios/support/demo.ts`: supplies `BrokerUnavailableError`, asserted in the unreachable-management-API cases.
- `src/infrastructure/adapters/queue.ts`: supplies `retryQueueOf` and `deadLetterQueueOf` for building queue names.
- `tests/broker/support/rabbitmq.ts`: supplies `startRabbitMq` and the `TestRabbitMq` handle, which provides the broker's `url`, `managementUrl` and `stop()`, plus a management client used to read a queue's unacknowledged count.
- `tests/support/environment.ts`: supplies `withEnvironmentOverrides` and `setProcessEnvironment`.
- `tests/support/eventually.ts`: supplies `eventually`, which polls until the management API shows the unacked job.

## Notes
- Queue counts from the management API lag deliveries by its 5 s statistics ticks, and longer for quorum queues. The "makes a restore wait" case therefore polls with `eventually` instead of sleeping a fixed time.
- An unacked message is not "ready", so `depthOf` returns 0 for it. Only the management API sees it.
- A clean quiesce needs two clean looks about 20 s apart, which is why `QUIET_TIMEOUT_MS` is 30 s.
- The file header cites a broker-testing design doc ("shape of the suite") for the rationale, but that doc is not part of this page's known files.
