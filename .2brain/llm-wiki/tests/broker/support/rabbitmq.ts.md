---
source: tests/broker/support/rabbitmq.ts
source_sha256: 4693bf612496d58a4705654153c5131975f6a5373c0bdcc9a8055058464b6379
context_sha256: 77e8182fc606bf87aad430cc7def8c838b256836057b39c23d29f1030ecde4d3
generated_at: 2026-12-14T12:48:51.365437+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/broker/support/rabbitmq.ts

## Purpose
Test-support helper that gives the broker test suite a real RabbitMQ to publish to, plus a small management-API handle. It either uses an already-listening broker (`NODE_TEST_RABBITMQ_URL`, as in CI) or starts a throwaway container from the management image. Each run gets its own vhost, because the adapter's queue and exchange names are fixed (`worker.email.send`, `dead-letter`). A shared broker that remembered an earlier run would answer `PRECONDITION_FAILED`.

## Key elements
- `startRabbitMq()`: the only runtime export. It resolves to a `TestRabbitMq`.
  - It rejects with a descriptive error if there is no `NODE_TEST_RABBITMQ_URL` and no container engine. The suite deliberately refuses to skip.
  - Otherwise it starts a container (ports 5672 and 15672, name prefix `node-backend-broker`) unless a URL was provided.
  - It then waits up to 90s for AMQP, creates a vhost named `broker-test-<8 hex>`, and grants the user full permissions on it.
- `TestRabbitMq` (interface):
  - `url`: AMQP URL of the run's vhost.
  - `vhost`: the vhost name, unencoded.
  - `managementUrl`: management origin with credentials.
  - `management`: the `ManagementApi` handle.
  - `stop()`: deletes the vhost, then stops the container if this run started one.
- `ManagementApi` (interface):
  - `queue(name)`: returns the declared queue as a `ManagedQueue`.
  - `dropConnections()`: closes every connection on the vhost from the broker's side and returns how many it closed.
- `ManagedQueue` (interface): the fields the suite reads from `GET /api/queues/{vhost}/{name}`. These are `type`, `durable`, `arguments`, `messages_ready` and `messages_unacknowledged`.
- Internal helpers:
  - `image()`: reads `NODE_TEST_RABBITMQ_IMAGE`, else `composeImage('compose.override.yaml', 'queue')`.
  - `call`: `fetch` with a Basic auth header.
  - `jsonOrThrow`: parses a response as JSON or rejects with the status.
  - `waitForBroker`: retries an AMQP connect until it succeeds or times out.
  - `listConnections`: polls the connection list.
  - `closeAll`: deletes the named connections.
  - `managementFor`: builds the `ManagementApi` for one vhost.
  - `createVhost`: creates the vhost and sets permissions.

## Relationships
- `tests/support/compose-image.ts`: `composeImage` resolves the default image name.
- `tests/support/container-engine.ts`: supplies `containerEngine`, `containerEngineAvailable` and `startContainer`, which start and stop the throwaway broker.
- `tests/support/eventually.ts`: `retryUntil` drives the `waitForBroker` retry loop (500 ms interval).
- `amqplib` is used only to probe broker readiness.
- The broker test files (`live-broker.test.ts`, `queue-broker.test.ts`, `worker-shutdown.test.ts`) are its neighbors in the dependency graph. They are the suite that consumes this helper. The file's own header says the returned `url` is meant for `NODE_RABBITMQ_URL`.
- `src/infrastructure/adapters/logger.ts` is a graph neighbor, but this file contains no direct interaction with it.

## Notes
- The test image is the management flavour from `compose.override.yaml`. Production runs `rabbitmq:4-alpine`, which lacks the management plugin. The management API is needed to read queue arguments and to drop connections.
- Management URL: `NODE_TEST_RABBITMQ_MANAGEMENT_URL` is used when set. Otherwise it is the AMQP host on port 15672 (or the container's mapped port), with the same credentials.
- Credentials: the default is `guest:guest`. They are sent as a Basic auth header because `fetch` refuses credentials embedded in a URL.
- `dropConnections` polls for up to 20s. The management API lists connections only on its stats interval (about 5s), so a fresh connection may not appear immediately.
- `stop()` swallows errors from the vhost deletion before stopping the container.
