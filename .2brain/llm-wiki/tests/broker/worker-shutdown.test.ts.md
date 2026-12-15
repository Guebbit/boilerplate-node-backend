---
source: tests/broker/worker-shutdown.test.ts
source_sha256: a6cbd507d99fd8b1cfc4198df33082fcc861f4bcd2b5f1709931240ca7ccc90e
context_sha256: a867568840d8d767f92bcbe93d4f7a736420388b656791647f0d848dcdc41df3
generated_at: 2026-12-14T12:49:13.104721+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/broker/worker-shutdown.test.ts

## Purpose
An integration test for what a worker does when SIGTERM arrives while it is running a job. The job must finish and be acked. Nothing may be left on the broker. The process must exit 0 inside the grace period. `src/worker.ts` is spawned as a real process, as a kubelet would run it. The test covers the signal handler, `stop` and `process.exit` together, and none of those run under jest. The slow part of the job is a fake SMTP server that withholds its final answer, so no demo code lives in `src/`.

## Key elements
- **Scenario** (single `it` in `describe('a worker that gets SIGTERM while it runs a job')`):
  1. Worker A boots as the only consumer.
  2. A mail job is published and A blocks on the held SMTP answer.
  3. Worker B boots as the rolling-update replacement, then A gets SIGTERM.
  4. After A logs the signal and the lame-duck delay passes, the SMTP answer is released.
  5. A exits 0 inside the grace period. Nothing is left ready, unacked, in retry or parked. The mail was sent once, so no redelivery reached B.
- **`bootWorker(consumersAfterBoot)`**:
  - Spawns `node --import tsx src/worker.ts`, so the signalled pid is the worker's own.
  - Sets env for the broker, mongod (`NODE_TEST_MONGO_URI`), SMTP, `NODE_SHUTDOWN_DELAY_MS` and `NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS`.
  - Captures stdout and stderr into the `Worker` record.
  - Waits for the ready log line, then polls the broker until the mail queue has the expected consumer count.
  - On failure it throws with the worker's output attached.
- **`Worker` interface**: holds `child`, `ready` and `signalled` marker counters, and an `output` buffer.
- **`consumersOnMailQueue()`**: reads the live consumer count with a passive `checkQueue` declare. The management API's counters lag, so it doesn't use them.
- **`publishMailJob()`**: publishes a `worker.email.send` job through a raw confirm channel, using the adapter's own JSON envelope (`templateName: 'account.reset-request'`, plus `data`).
- **`waitFor(check, what, timeoutMs)`**: wraps `retryUntil` and adds a descriptive timeout message.
- **Constants**:
  - `READY_MARKER` is `'Worker listening on port'`.
  - `SIGNAL_MARKER` is `'starting graceful shutdown'`.
  - `GRACEFUL_SHUTDOWN_TIMEOUT_MS` is 30 s.
  - `SHUTDOWN_DELAY_MS` is 500 ms.
  - The management stats interval is 5 s, and the settle window is 4× that.
  - `MAIL_QUEUE` is `worker.email.send`.
- **Lifecycle hooks**:
  - `beforeAll` starts RabbitMQ, then the held SMTP server.
  - `afterAll` stops both.
  - `afterEach` stops every spawned worker.
  - The jest timeout is 180 s.

## Relationships
- `tests/broker/support/rabbitmq.ts`: `startRabbitMq` / `TestRabbitMq` provide the throwaway broker. It needs the management plugin. The broker's URL is passed to the workers and the amqplib clients.
- `tests/broker/support/held-smtp.ts`: `startHeldSmtp` / `HeldSmtp` is the fake SMTP server. Its port is given to the worker, and its `held()` signals that the job reached SMTP. It is stopped in teardown.
- `tests/support/spawned-app.ts` (imported as `@tests/spawned-app`): supplies `bootableEnvironment`, `createMarkerCounter`, `freePort` and `stopChild`. `stopChild` is used both for cleanup and to deliver the SIGTERM.
- `tests/support/eventually.ts` (imported as `@tests/eventually`): supplies `retryUntil`, the polling primitive.
- `tests/support/paths.ts` (imported as `@tests/paths`): supplies `REPO_ROOT`, the spawn working directory.
- `src/infrastructure/adapters/logger.ts`: no direct import is visible in the shown content. The test depends on log lines (`SIGNAL_MARKER` from `createShutdownHandler`, `READY_MARKER` from the worker process) that the worker emits.

## Notes
- The ready log line is emitted before the consumer is bound. A job published in that gap goes to a queue that doesn't exist yet and is dropped, so `bootWorker` waits on the broker's consumer count instead.
- Jobs are published through a raw channel, not the producer (`enqueueEmail`), to avoid pulling in the web process's boot.
- The 30 s grace period (the default is 15 s) is chosen so `stopQueue`'s 20 % wait for running jobs (6 s) leaves about 4.8 s of margin on a slow runner.
- `NODE_SMTP_REQUIRE_TLS` is `'false'` because the held SMTP server is plain. `NODE_METRICS_TOKEN` is set to a long token because `NODE_ENV=development` rejects short or placeholder tokens.
- The mongod URI comes from `NODE_TEST_MONGO_URI`, which `jest.config.broker.js`'s globalSetup sets.
