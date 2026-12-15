---
source: scenarios/support/live-broker.ts
source_sha256: 110ac8265bf9b7110452deea189858492685ee033e52afeef5dc86404fcfc052
context_sha256: a0cd3269bc9321fd164284e3de2e39d7698e4a2dcf823635444784d82e9ff287
generated_at: 2026-12-14T09:54:31.533529+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/support/live-broker.ts

## Purpose
Gives the live E2E entry a view of RabbitMQ: it can wait until nothing is queued or in flight, and it can empty every queue. The demo is built once at boot and replayed by every `POST /__test/restore`. Without this gate, a snapshot could capture rows a worker later rewrites, and a restore could leave earlier jobs to run against the restored demo. So the build waits for the broker to go quiet before the snapshot, and a restore purges the broker before it writes rows back.

## Key elements
- `createBrokerGate(timeoutMs = 120_000)` – the only visible export. It returns a `BrokerGate` with `quiesce` and `purge`.
  - If the queue is switched off, both are no-ops.
  - If the queue is on and `E2E_RABBITMQ_MANAGEMENT_URL` is unset, it throws.
  - `quiesce` opens an AMQP connection and polls every 250 ms until the deadline. A look is "clean" when no ready messages, no unacknowledged messages and no pending outbox rows remain. The code that decides when the boot wait finishes and what `purge` does is past the end of the provided content.
- `brokerUrl()` – rebuilds the broker URL from `queueConfig()`, either `NODE_RABBITMQ_URL` or host, port and credentials. It returns `undefined` when RabbitMQ is disabled.
- `workQueues()` – lists the work queues (from `WORKER_CHANNELS`), their retry queues and their dead-letter queues.
- `onChannel` – runs one operation on its own channel. A missing queue (AMQP 404) returns a fallback value instead of an error. It attaches a no-op `error` listener, because the broker closes the channel on a 404.
- `nonEmpty` – uses `checkQueue` to find queues with ready messages and their depths.
- `withConnection` – opens a connection, runs a callback, then closes the connection.
- `managementTarget` – parses `E2E_RABBITMQ_MANAGEMENT_URL` into origin, Basic auth header and vhost. The vhost comes from the AMQP URL, defaulting to `/`.
- `unacknowledged` – calls the management API `GET /api/queues/{vhost}` and returns queues that hold at least one unacknowledged message. It throws `BrokerUnavailableError` if the API is unreachable, answers with a non-OK status, or times out (5 s).
- `pendingOutbox` – runs `relayOutbox()`, then counts outbox events with status `pending`.

## Relationships
- `./demo` – supplies `BrokerGate` and `BrokerUnavailableError`. Its `installDemo` calls the gate around the build and around each restore.
- `@infrastructure/adapters/config` – `queueConfig()` provides the RabbitMQ settings.
- `@infrastructure/adapters/queue` – `retryQueueOf` and `deadLetterQueueOf` give the derived queue names.
- `@kernel/outbox` – `relayOutbox` and `outboxEventModel` are used to flush and count pending outbox events.
- `@types` – `WORKER_CHANNELS` lists the work queues.
- `tests/broker/live-broker.test.ts` is a neighbor in the graph. Its contents are not visible here.

## Notes
- A worker must run beside the server (`npm run e2e:worker`). With none, the quiesce wait times out.
- The "unacknowledged" count comes from the management API, which lags by its statistics interval (5 s by default). This is a documented accepted limit: a job a worker took less than about 10 s before a restore can read as "held: 0". Mail or rows from that job can then appear after the restore.
- The boot wait avoids this limit by taking two clean looks 20 s apart (`SETTLE_MS`).
- An unreachable management API fails the wait or the restore (503) rather than being guessed as "nothing running".
- The file lives in `scenarios/` on purpose. `src/` exposes no queue depth or purge, and the file's header says none is to be added for this.
- A channel is opened per queue operation because the broker closes a channel that asks about a missing queue. A queue nobody has published to yet is a normal state.
