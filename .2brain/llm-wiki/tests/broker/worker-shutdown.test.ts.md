---
source: tests/broker/worker-shutdown.test.ts
source_sha256: a6cbd507d99fd8b1cfc4198df33082fcc861f4bcd2b5f1709931240ca7ccc90e
context_sha256: a867568840d8d767f92bcbe93d4f7a736420388b656791647f0d848dcdc41df3
generated_at: 2026-12-14T08:23:44.407305+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/broker/worker-shutdown.test.ts

## Purpose
An integration test for graceful worker shutdown. It spawns `src/worker.ts` as a real Node process (as a kubelet would), starts a real mail job (`worker.email.send`) that is held in flight by a fake SMTP server, then sends SIGTERM. It asserts that the worker finishes and acks the job, leaves nothing on the broker, and exits 0 inside the grace period. It runs as a real process because the signal handler, `stop` and `process.exit` do not work under jest. It needs a RabbitMQ broker with the management plugin.

## Key elements
- **Scenario (in order):** worker A boots alone and is the only consumer. A mail job is published and A blocks on the SMTP answer. Worker B (the rolling-update replacement) boots, then A gets SIGTERM. After A logs the signal and the lame-duck delay passes, the SMTP answer is released. A should exit 0. Nothing should be left ready, unacked, in retry or parked, and the mail should be sent once, so B gets no redelivery.
- **Constants:** `READY_MARKER` (`'Worker listening on port'`) and `SIGNAL_MARKER` (`'starting graceful shutdown'`) are log lines matched in worker output. `GRACEFUL_SHUTDOWN_TIMEOUT_MS` is 30 s, `SHUTDOWN_DELAY_MS` is 500 ms, and the management stats constants are 5 s with a 20 s settle window. `MAIL_QUEUE` is `worker.email.send`. `jest.setTimeout` is 180 s.
- **Suite state:** `broker` (`TestRabbitMq`), `smtp` (`HeldSmtp`) and a `workers` list. `beforeAll` starts the broker and then the SMTP server. `afterAll` stops both. `afterEach` stops every spawned worker.
- **`Worker` interface:** holds the `child` process, `ready` and `signalled` marker counters, and an `output` buffer that is shown when boot fails.
- **`waitFor(check, what, timeoutMs)`:** a wrapper over `retryUntil` that polls a throwing check and rejects with a message naming `what`.
- **`bootWorker(consumersAfterBoot)`:** spawns `node --import tsx src/worker.ts` with an env built from `bootableEnvironment`. The env points at the test broker, the shared in-memory mongod (`NODE_TEST_MONGO_URI`) and the fake SMTP server. It sets a metrics token, plain SMTP (`NODE_SMTP_REQUIRE_TLS=false`) and the shutdown timing variables. It waits for the ready line, then for the mail queue to reach the expected consumer count.
- **`consumersOnMailQueue()`:** reads the live consumer count with a passive `checkQueue` over amqplib. It rejects while the queue does not exist.
- **`publishMailJob()`:** publishes a persistent JSON mail job (template `account.reset-request`) directly to `worker.email.send` over a confirm channel. It uses the adapter's envelope rather than the producer code.
- **The test:** `describe('a worker that gets SIGTERM while it runs a job')`. It boots A, publishes the job, and waits for the fake SMTP server to report the job is held, with a 30 s guard. It then boots B with 2 expected consumers, records `signalledAt`, sends the signal through `stopChild`, and waits for the signal log line.

## Relationships
- `tests/broker/support/rabbitmq.ts`: `startRabbitMq` and `TestRabbitMq` provide the throwaway broker. The broker's connection URL is passed to the workers and to amqplib.
- `tests/broker/support/held-smtp.ts`: `startHeldSmtp` and `HeldSmtp` provide the fake SMTP server. Its port is given to the worker, its held signal tells the test the job is in flight, and it is stopped in teardown.
- `tests/support/spawned-app.ts`: `bootableEnvironment`, `createMarkerCounter`, `freePort` and `stopChild` build the child env, count log markers, pick a port and signal or stop processes.
- `tests/support/eventually.ts`: `retryUntil` is the polling primitive behind `waitFor` and the consumer-count wait.
- `tests/support/paths.ts`: `REPO_ROOT` is the child's working directory.
- `src/infrastructure/adapters/logger.ts`: no import is visible in the shown portion. The log markers the test matches come from worker logging.

## Notes
- The ready line is logged before the consumer is bound, and a job published into that gap would be dropped. For that reason `bootWorker` also polls the broker for the consumer count.
- The worker is started with `node --import tsx` and not `npx tsx`, so the signalled pid is the worker's own and it receives a single SIGTERM.
- The 30 s grace period is chosen so that `stopQueue`'s wait for running jobs (20 %, 6 s) leaves about 4.8 s of margin after the SMTP release.
- The mongod URI comes from `NODE_TEST_MONGO_URI`, set by `jest.config.broker.js`'s globalSetup.
