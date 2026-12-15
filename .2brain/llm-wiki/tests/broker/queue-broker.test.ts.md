---
source: tests/broker/queue-broker.test.ts
source_sha256: 8b9f98f3d1aa6116cd33a70b3530e324861de8cfd67eb3b03391ebbe88515a4e
context_sha256: e7fdeaae28025339810c1492037b58385e873e80b67b91f7ed6944d2a5b6290a
generated_at: 2026-12-14T12:48:26.115558+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/broker/queue-broker.test.ts

## Purpose
Integration tests for the queue adapter (`src/infrastructure/adapters/queue.ts`) running against a real RabbitMQ. The unit suite mocks `amqplib` and only proves the arguments `queue.ts` passes. This file covers what only a broker can answer: whether the topology declares on the running version, whether retry republishes carry the `x-retry-attempt` header that `attemptsOf` reads, and where a message ends up once a delivery limit is spent. It deliberately omits the webhook path through the broker and publish-confirm refusal/timeout.

## Key elements
- **Constants**: `RETRY_DELAY_SECONDS = 1`, `MAX_ATTEMPTS = 2` and `DELIVERY_LIMIT = 3`. The delivery limit mirrors `QUORUM_DELIVERY_LIMIT` in `queue.ts`. `jest.setTimeout(120_000)` allows for image pulls and real TTLs.
- **Lifecycle hooks**: `beforeAll` starts the broker with `startRabbitMq()`, and `afterAll` stops it. `afterEach` calls `stopQueue()` on every adapter copy, closes all raw connections and clears the `inspector` channel. It swallows close errors.
- **`uniqueQueue()`**: returns a random queue name so cases don't share leftovers.
- **`waitUntil(check, what, timeoutMs)`**: polls through `retryUntil` every 100 ms (default timeout 15 s) and throws `Timed out waiting for <what>`.
- **`quiet(ms)`**: a plain sleep, used to assert that something does not happen.
- **`inBrokerEnvironment(body, extra)`**: wraps `withEnvironmentOverrides` to set `NODE_RABBITMQ_URL`, `NODE_QUEUE_RETRY_DELAY_SECONDS` and `NODE_QUEUE_MAX_ATTEMPTS`, plus any extras.
- **`bootAdapter(environment)`**: calls `jest.resetModules()`, imports a fresh copy of the adapter, runs `startQueue()` and waits for `queueState() === 'ready'`. It registers the copy for cleanup.
- **`rawChannel()`**: opens a plain amqplib connection and channel, tracked for cleanup, to stand in for non-adapter clients.
- **`depth(name)` / `consumers(name)`**: read live message and consumer counts through a passive `checkQueue`. They use a lazily opened shared `inspector` channel and avoid the management API, whose counters lag.
- **`recorder(decide)`**: a handler that records each delivery as a `Seen` (`payload`, `raw`, `at`). `decide` gets the call index and returns true to ack, false to park, or throws to retry.
- **`crashOnce(queue)` / `crashRepeatedly(queue, times)`**: take a delivery and close the channel without acking, which simulates a crashed worker. The second one returns each delivery's `x-delivery-count` header.
- **Test groups visible**:
  - *"the topology on a real broker"*: checks that the work, `.retry` and `.dead` queues are quorum queues with the expected arguments. These are the delivery limit, at-least-once dead-lettering, `reject-publish` overflow, the dead-letter exchange and routing keys, and the retry TTL. It also checks that a second adapter copy re-declaring the same topology is accepted.
  - *"retry and parking"*: a throwing handler is redelivered after the TTL with `x-retry-attempt` set to 1, and a job is parked in `<queue>.dead` once its attempts are spent. More cases follow in that group.

## Relationships
- **`src/infrastructure/adapters/queue.ts`**: the adapter under test. It is imported with `startQueue`, `stopQueue`, `queueState`, `publishToQueue` and `consumeFromQueue`.
- **`tests/broker/support/rabbitmq.ts`**: provides `startRabbitMq` and the `TestRabbitMq` type, which the tests use for the broker's `url`, its `stop()` and its management-API queue lookups.
- **`tests/support/environment.ts`** (imported as `@tests/environment`): provides `withEnvironmentOverrides`.
- **`tests/support/eventually.ts`** (imported as `@tests/eventually`): provides `retryUntil`, which `waitUntil` wraps.
- **`tests/support/database.ts`** and **`tests/integration/kernel/outbox.test.ts`**: graph neighbors, but nothing in the visible portion of this file uses them.

## Notes
- Each `bootAdapter()` call is a separate module copy with its own connection and channel state. That is why two copies stand in for two processes.
- Settings the adapter reads at import time need to go through `bootAdapter`'s `environment` argument, because they have to be set while the module loads.
- Timing assertions are loose on purpose, for example the redelivery gap is at least `RETRY_DELAY_SECONDS * 900` ms.
- The suite needs a RabbitMQ broker with the management plugin. The file header points to `tests/broker/support/rabbitmq.ts` for how that broker is provided.
