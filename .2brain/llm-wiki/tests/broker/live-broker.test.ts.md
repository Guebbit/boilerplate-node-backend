---
source: tests/broker/live-broker.test.ts
source_sha256: 3a930e7e4f68a4a5675d21ee7f4332f0bd65efa9c1293f2eeddcd8062229f5eb
context_sha256: 4ebe65a9022e5b80c6df9668eb485e1a068d07bbcc3cf55823302aca374b7424
generated_at: 2026-12-14T12:48:04.866621+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/broker/live-broker.test.ts

## Purpose
Integration test of the live entry's broker gate (`createBrokerGate` in `scenarios/support/live-broker.ts`) against a real, throwaway RabbitMQ. It checks that a restore can't run alongside jobs queued before it, and that the first snapshot isn't taken while a worker still has build jobs to do. A mocked `amqplib` couldn't show whether `purgeQueue` empties a quorum queue, or whether `checkQueue` on an undeclared queue kills the channel. Requires a broker, which `tests/broker/support/rabbitmq.ts` provides.

## Key elements
- **Suite lifecycle**
  - `beforeAll` starts RabbitMQ with `startRabbitMq()` and opens an `amqplib` connection.
  - `afterAll` closes the connection and stops the broker.
  - `beforeEach` resets the mocked outbox count, points `E2E_RABBITMQ_MANAGEMENT_URL` at the broker, and runs `purge()` so every case starts on an empty broker.
- **Mocked `@kernel/outbox`**
  - `relayOutbox` is a no-op that reports zero published, retried and dead.
  - `outboxEventModel.countDocuments` returns `mockOutbox.pending`, which each case sets.
- **Helpers**
  - `onBroker(body)` runs `body` with `NODE_RABBITMQ_URL` pointing at the test broker.
  - `queueOne(queue)` declares a durable queue and publishes one message to it.
  - `depthOf(queue)` returns the ready message count from `checkQueue`.
  - `holdOne(queue)` consumes one message and leaves it unacknowledged, like a worker mid-job. It returns an acknowledge function.
- **Constants**
  - `WORK_QUEUE` is `worker.email.send`.
  - `GATE_TIMEOUT_MS` is 600 ms, for cases that expect a refusal.
  - `QUIET_TIMEOUT_MS` is 30 s, long enough for two clean looks a settle (20 s) apart.
  - `STATISTICS_LAG_MS` is 20 s, for management API stats lag.
- **Test groups**
  - `quiesce`:
    - It resolves when no queue has been declared.
    - It rejects, naming the queue, while a work queue holds a message.
    - It rejects for a retry queue message.
    - It rejects while outbox rows are pending (`pending outbox rows: 2`).
  - `purge`: it empties the work, retry and dead-letter queues, after which the broker is quiet. It ignores undeclared queues without error.
  - `a job a worker holds`:
    - `quiesce` is blocked until the job is acknowledged (`held by a worker`).
    - `purge` rejects with `still holds` until the job is acknowledged.
  - `a management API that cannot be asked`:
    - Building the gate without `E2E_RABBITMQ_MANAGEMENT_URL` throws.
    - With an unreachable management URL, `quiesce` and `purge` both reject with `BrokerUnavailableError`.
  - `a gate for a switched-off queue`: with `NODE_RABBITMQ_ENABLED=0`, `quiesce` and `purge` do nothing and never connect.

## Relationships
- `scenarios/support/live-broker.ts`: provides `createBrokerGate`, the unit under test (`quiesce()` and `purge()`).
- `scenarios/support/demo.ts`: provides `BrokerUnavailableError`, which the unreachable-management-API cases assert on.
- `src/infrastructure/adapters/queue.ts`: provides `retryQueueOf` and `deadLetterQueueOf`, which derive the retry and dead-letter queue names from `WORK_QUEUE`.
- `tests/broker/support/rabbitmq.ts`: provides `startRabbitMq` and the `TestRabbitMq` handle (`url`, `managementUrl`, `management`, `stop()`).
- `tests/support/environment.ts`: provides `withEnvironmentOverrides` and `setProcessEnvironment` for scoped environment changes.
- `tests/support/eventually.ts`: provides `eventually`, which polls until the management API shows an unacknowledged message.

## Notes
- The management API's counts trail deliveries by its 5 s statistics ticks. Held-job cases account for this: the purge case polls with `eventually` for up to `STATISTICS_LAG_MS`, rather than sleeping for a fixed time.
- A held, unacknowledged message is not "ready". `depthOf` reports 0 for it, so only the management API can see it.
- The outbox is mocked because it is a database concern. Only the broker side is real.
- The suite-wide timeout is 120 s (`jest.setTimeout`).
- The `quiesce` success cases can take a while. The gate needs two clean looks a settle (20 s) apart, hence the 30 s timeout.
