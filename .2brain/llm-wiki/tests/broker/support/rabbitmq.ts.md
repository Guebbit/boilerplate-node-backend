---
source: tests/broker/support/rabbitmq.ts
source_sha256: 4693bf612496d58a4705654153c5131975f6a5373c0bdcc9a8055058464b6379
context_sha256: 77e8182fc606bf87aad430cc7def8c838b256836057b39c23d29f1030ecde4d3
generated_at: 2026-12-14T08:23:23.617127+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/broker/support/rabbitmq.ts

## Purpose
Test support that gives the broker suite a real RabbitMQ to publish to, plus a management-API handle to inspect and disturb it. It either uses an already-listening broker (CI) or starts a throwaway container, and isolates each run in its own virtual host. The adapter's queue and exchange names are fixed (`worker.email.send`, `dead-letter`), so a shared broker that remembered an earlier run would answer `PRECONDITION_FAILED`.

## Key elements
- `startRabbitMq()`: the entry point. It resolves to a `TestRabbitMq`. It rejects if `NODE_TEST_RABBITMQ_URL` is unset and no container engine is available; the suite deliberately refuses to skip. Otherwise it:
  - starts a container (ports 5672 and 15672) unless a URL was provided;
  - waits up to 90s for AMQP to answer;
  - creates a `broker-test-<8 hex>` vhost with full permissions for the built-in user;
  - returns the vhost-scoped AMQP URL.
- `TestRabbitMq`: the returned handle, with these fields:
  - `url`: the vhost-scoped AMQP URL, for `NODE_RABBITMQ_URL`.
  - `vhost`: the vhost name, unencoded.
  - `managementUrl`: the management API origin with credentials.
  - `management`: a `ManagementApi`.
  - `stop()`: deletes the vhost, ignoring errors, then stops the container if this run started one.
- `ManagementApi`: has two calls:
  - `queue(name)` returns a `ManagedQueue` with `type`, `durable`, `arguments`, `messages_ready` and `messages_unacknowledged`.
  - `dropConnections()` closes every connection on the vhost from the broker's side and returns how many were closed.
- `image()` (internal): the container image. `NODE_TEST_RABBITMQ_IMAGE` wins, otherwise it reads the `queue` service from `compose.override.yaml`.
- `call()`, `jsonOrThrow()` (internal): `fetch` wrappers for the management API. `call()` sends credentials as a Basic auth header, because `fetch` refuses credentials embedded in a URL.
- `listConnections()`, `closeAll()` (internal): the machinery behind `dropConnections`. `listConnections()` polls until a connection is listed or its 20s deadline passes.

## Relationships
- `@tests/compose-image` (`tests/support/compose-image.ts`): `composeImage` resolves the broker image.
- `@tests/container-engine` (`tests/support/container-engine.ts`): supplies `containerEngine`, `containerEngineAvailable` and `startContainer`, which runs and later stops the container.
- `@tests/eventually` (`tests/support/eventually.ts`): `retryUntil` drives the AMQP readiness wait in `waitForBroker`.
- `tests/broker/live-broker.test.ts`, `queue-broker.test.ts` and `worker-shutdown.test.ts`: the broker suite that consumes this helper.
- `src/infrastructure/adapters/logger.ts`: no direct code dependency is visible in this file.

## Notes
- The image is the management flavour, because two cases need the HTTP API: reading back a queue's declared arguments and dropping a connection. Production runs `rabbitmq:4-alpine`, which has neither plugin; the broker itself is the same.
- Env overrides:
  - `NODE_TEST_RABBITMQ_URL`: use an existing broker (the CI case).
  - `NODE_TEST_RABBITMQ_MANAGEMENT_URL`: its HTTP API. Unset, it defaults to the same host on port 15672 with the AMQP URL's credentials.
  - `NODE_TEST_RABBITMQ_IMAGE`: overrides the container image.
- The credentials are `guest:guest`, the image's built-in user.
- The management API reports connections on its stats interval (5s by default), so a connection opened just now may not be listed yet. This is why `dropConnections` polls.
- When a URL is provided, `stop()` deletes only the vhost; it never removes the broker itself.
