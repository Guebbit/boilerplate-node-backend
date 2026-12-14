---
source: tests/broker/queue-broker.test.ts
source_sha256: 6424cf27ec98359eca7fd024a4f2b4587b14d5e75fe5d5a1e09215282c5ed5e5
context_sha256: e7fdeaae28025339810c1492037b58385e873e80b67b91f7ed6944d2a5b6290a
generated_at: 2026-12-14T08:22:59.980062+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/broker/queue-broker.test.ts

## Purpose
Integration tests that run the queue adapter (`src/infrastructure/adapters/queue.ts`) against a real RabbitMQ. The unit suite mocks `amqplib`, so it only proves the arguments passed. These cases cover what only a broker can answer. They check that the topology declares on the running version, that a retry republish carries the `x-retry-attempt` header that `attemptsOf` reads, and where a message goes once a delivery limit is spent. The webhook path and publish-confirm refusal/timeout are deliberately left out.

## Key elements
- **Constants**: `RETRY_DELAY_SECONDS = 1`, `MAX_ATTEMPTS = 2` and `DELIVERY_LIMIT = 3`. The last mirrors `QUORUM_DELIVERY_LIMIT` in `queue.ts`. `jest.setTimeout(120_000)` allows for the image pull and real TTLs.
- **Lifecycle hooks**: `beforeAll` calls `startRabbitMq()` and `afterAll` stops the broker. `afterEach` stops every adapter copy and closes every raw connection, swallowing errors from connections a case already dropped. It also resets the `inspector` channel.
- **`uniqueQueue()`**: random queue names, so one case's leftovers never reach the next.
- **`waitUntil(check, what, timeoutMs)`**: polls via `retryUntil` every 100 ms. It rejects with `Timed out waiting for <what>`.
- **`quiet(ms)`**: a plain delay, for asserting that something does not happen.
- **`inBrokerEnvironment(body, extra)`**: wraps a case in `withEnvironmentOverrides`. It sets `NODE_RABBITMQ_URL`, `NODE_QUEUE_RETRY_DELAY_SECONDS` and `NODE_QUEUE_MAX_ATTEMPTS`, plus any extra variables.
- **`bootAdapter(environment)`**: calls `jest.resetModules()` and imports a fresh copy of the adapter module. It then calls `startQueue()` and waits for `queueState() === 'ready'`. Each copy is tracked for cleanup.
- **`rawChannel()`**: a plain amqplib channel on the run's vhost, standing in for anything that is not the adapter.
- **`depth(name)` / `consumers(name)`**: live message and consumer counts from a passive `checkQueue` on a lazily opened `inspector` channel. They do not use the management API.
- **`recorder(decide)`**: a handler that records each delivery as a `Seen` (`payload`, `raw`, `at`). Its `decide` callback returns true to ack, false to park, or throws to retry.
- **`crashOnce(queue)` / `crashRepeatedly(queue, times)`**: take a delivery and close the channel without acking, which simulates a crashed worker. They return the `x-delivery-count` header values.
- **Test groups**:
  - `the topology on a real broker` checks that the work and retry queues are quorum queues with the expected arguments (`x-delivery-limit`, `x-dead-letter-strategy`, `x-overflow`, dead-letter exchange and routing key, retry `x-message-ttl`). It also checks that a second declare from another adapter copy is accepted and that the `.dead` queue exists.
  - `retry and parking` checks that a throwing handler gets its job back after the TTL with `x-retry-attempt` set to 1. A further case covers parking in `<queue>.dead` once attempts are spent, with `parkedCounts` reporting it. The visible content cuts off partway through this case.

## Relationships
- **`src/infrastructure/adapters/queue.ts`**: the adapter under test. Its API (`startQueue`, `stopQueue`, `queueState`, `publishToQueue`, `consumeFromQueue`) is imported fresh for every case.
- **`tests/broker/support/rabbitmq.ts`**: provides `startRabbitMq` and the `TestRabbitMq` type. The broker handle supplies the `url` used for connections and a `management` client used to read queue type and arguments.
- **`tests/support/environment.ts`**: provides `withEnvironmentOverrides`, imported as `@tests/environment`.
- **`tests/support/eventually.ts`**: provides `retryUntil`, imported as `@tests/eventually` and used by `waitUntil`.
- **`tests/support/database.ts`** and **`tests/integration/kernel/outbox.test.ts`**: neighbors in the dependency graph. No interaction is visible in the shown content.

## Notes
- The suite needs a running broker with the management plugin (see `tests/broker/support/rabbitmq.ts`).
- The adapter keeps its channel in module state. `bootAdapter` therefore resets modules, so each copy behaves like a separate process with its own connection.
- Queue depth is read with a passive declare rather than the management API, whose counters lag by its stats interval.
- A second adapter copy re-declaring the same queue acts as a check. A differing argument would cause `PRECONDITION_FAILED` and close the channel, so a successful delivery proves the re-declare was accepted.
- The retry assertion allows slack on timing: the redelivery gap must be at least `RETRY_DELAY_SECONDS * 900` ms.
