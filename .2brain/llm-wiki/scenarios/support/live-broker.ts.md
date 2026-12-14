---
source: scenarios/support/live-broker.ts
source_sha256: 110ac8265bf9b7110452deea189858492685ee033e52afeef5dc86404fcfc052
context_sha256: a0cd3269bc9321fd164284e3de2e39d7698e4a2dcf823635444784d82e9ff287
generated_at: 2026-12-14T07:05:50.619853+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/support/live-broker.ts

## Purpose
Gives the live (e2e demo) entry a view of RabbitMQ. It can wait until no jobs are queued, retrying, held by a worker, or pending in the outbox. It can also empty every queue. The demo is built once at boot and replayed by every `POST /__test/restore`. The broker must be quiet before the snapshot is taken, and it must be emptied before a restore writes rows back. Otherwise a worker could rewrite snapshotted rows, or leftover jobs from a previous spec could run against the restored demo.

## Key elements
- `createBrokerGate(timeoutMs = 120_000)` is the only export visible here. It returns a `BrokerGate` with `quiesce` and `purge`, the two halves that `installDemo` in `./demo` calls around a build and a restore.
  - When the queue is disabled, both are no-ops that resolve immediately.
  - When the queue is enabled but `E2E_RABBITMQ_MANAGEMENT_URL` is unset, it throws.
  - `quiesce` opens a connection and polls every 250 ms. Each poll checks ready messages, unacknowledged messages and pending outbox rows. The rest of its logic, and `purge`, are beyond the part of the file shown here.
- `brokerUrl()` rebuilds the AMQP URL from `queueConfig()`, either from a ready URL or from host, port and credentials. It returns `undefined` when the queue is off. It duplicates a private helper in `queue.ts`.
- `workQueues()` lists the work queues from `WORKER_CHANNELS`, plus their retry queues (`retryQueueOf`) and dead-letter queues (`deadLetterQueueOf`).
- `onChannel()` runs one operation on a fresh channel. It reads a 404 "no such queue" error as a fallback value, and it attaches a no-op `error` listener so the broker's channel close doesn't stall the connection.
- `nonEmpty()` uses `checkQueue` to return the queues that have ready messages, with their depth.
- `withConnection()` opens an amqplib connection, runs a callback and always closes the connection.
- `managementTarget()` parses `E2E_RABBITMQ_MANAGEMENT_URL` into an origin, a Basic auth header and a vhost taken from the AMQP URL.
- `unacknowledged()` calls the management API `GET /api/queues/{vhost}` and returns the queues holding unacknowledged messages. A response is validated with zod (`QUEUE_LIST`). It throws `BrokerUnavailableError` if the API doesn't answer, refuses, or times out (5 s).
- `pendingOutbox()` runs `relayOutbox()` and then counts outbox events whose status is `pending`.
- Constants: `QUIESCE_TIMEOUT_MS` (120 s), `POLL_MS` (250 ms), `SETTLE_MS` (20 s), `MANAGEMENT_TIMEOUT_MS` (5 s) and `NOT_FOUND` (404).

## Relationships
- `./demo` (`scenarios/support/demo.ts`) supplies the `BrokerGate` type and `BrokerUnavailableError`. Its `installDemo` calls the gate.
- `@infrastructure/adapters/config` supplies `queueConfig()`, which is used to build the broker URL.
- `@infrastructure/adapters/queue` supplies `retryQueueOf` and `deadLetterQueueOf`, which give the queue names.
- `@kernel/outbox` supplies `relayOutbox` and `outboxEventModel`, which `pendingOutbox()` uses.
- `@types` supplies `WORKER_CHANNELS`, the list of work queues.
- `tests/broker/live-broker.test.ts` is a test neighbor.

## Notes
- A worker must run beside the server (`npm run e2e:worker`). Without one, `quiesce` times out.
- The file lives in `scenarios/` on purpose. `src/` exposes no queue depth or purge, and none is added for this.
- Accepted limit: the management API's counts lag by its statistics interval (5 s by default). A job a worker took less than about 10 s before a restore can read as "held: 0", so its mail or row can appear after the restore.
- The boot wait avoids that limit by checking twice, 20 s apart (`SETTLE_MS`).
- An unreachable management API fails the wait or the restore (503). The gate does not guess that nothing is running.
- The comment on `SETTLE_MS` says the work queues are quorum queues, whose statistics lag longer.
