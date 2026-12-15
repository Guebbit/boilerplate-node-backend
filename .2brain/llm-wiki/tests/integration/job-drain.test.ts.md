---
source: tests/integration/job-drain.test.ts
source_sha256: bec284b40e1c2ec2e569d2ae5af49a8751eab52e20dc9809b920324f05658a6e
context_sha256: fc6e84b1f698b12d4beebab3d310254ba0681aa7722230d03bbf655bbc620c82
generated_at: 2026-12-14T13:09:54.645506+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/job-drain.test.ts

## Purpose
Integration tests for the durable fallback job queue, run against a real test database. They check that a held job is claimed, run through the same handler and schema as a broker delivery, and then removed, retried or parked. The broker is not involved. The tests cover which rows a drain loop may claim and what a failure does to a row.

## Key elements
- **`queueStateMock`**: a `jest.fn` standing in for `queueState()` from `@infrastructure/adapters/queue`. It returns `'ready'` by default, and cases set it to `'unavailable'` to simulate a broker outage.
- **`CLAIM_LEASE_MS` mock**: set to 300 ms in the mocked `job-store` module, so lease expiry and renewal can be tested in under a second.
- **`consumer(queue, outcome, kind)`**: builds a `DrainConsumer` with a zod schema (`{ n: number }`). Its handler records payloads in `ran` and resolves `true`, resolves `false` (refuse) or rejects with an `Error`. The default kind is `'external'`.
- **`withSweep(fallbackSweep)`**: a `worker.webhook.deliver` consumer that declares a `fallbackSweep`.
- **`until(done)`**: polls the database every 20 ms, up to 150 times, and throws if the condition never holds.
- **`deferred()`**: a hand-settled promise (`gate` and `release`) for holding a handler open.
- **`deadLettered(queue)`**: reads the `queueJobsDeadLetteredTotal` metric value for one channel.
- **Hooks**: `beforeEach` clears `ran` and sets `NODE_QUEUE_MAX_ATTEMPTS=2` and `NODE_QUEUE_RETRY_DELAY_SECONDS=1`. `afterEach` calls `stopJobDrain(1000)`.

Test groups:
- **A held job**:
  - It runs and is removed.
  - It is parked without running when its payload fails the schema.
  - It is parked, not retried, when the handler returns `false`.
  - It goes back to `pending` with `attempts` incremented, `lastError` kept and a later `nextAttemptAt` when the handler throws.
- **Which rows a loop may claim**:
  - It never claims a dead row or one that is not yet due.
  - It does not claim a row under a live lease.
  - It takes over a row whose lease has lapsed.
- **A job that outlasts its lease**: a long-running handler's lease is renewed, so a second `claimNextJob` call finds nothing to claim.
- **Parking**: a job parked after its last attempt increments the dead-letter metric for its channel, keeps `lastError`, and gets an `expiresAt` date.
- **The urgent mail loop**: `worker.email.urgent` drains while the shared loop is stuck in a slow handler on `worker.email.send`.
- **Which jobs a role takes**: a `'standard'` drain leaves a `'heavy'` channel to the heavy worker.
- **The fallback sweep**:
  - It runs while the queue state is `'unavailable'`.
  - It does not run while the state is `'ready'`.
  - The visible part of the heavy-role case sets up the sweep with the `'heavy'` role, but the file content is cut off before its assertion.

## Relationships
- **`src/infrastructure/adapters/job-drain.ts`**: the unit under test. It provides `startJobDrain`, `stopJobDrain` and the `DrainConsumer` type.
- **`src/infrastructure/persistence/job-store.ts`**: provides `holdJob`, `claimNextJob` and `jobModel`, used to seed and inspect rows. Its `CLAIM_LEASE_MS` is mocked.
- **`src/infrastructure/adapters/job-kinds.ts`**: provides the `JobKind` type, which decides the role that takes a job.
- **`src/infrastructure/observability/metrics-queue.ts`**: provides `queueJobsDeadLetteredTotal`, which is read to check the dead-letter count.
- **`tests/support/setup-test-db.ts`**: `setupTestDb()` provides the real test database.
- **`tests/support/environment.ts`**: `setEnvironment` sets the queue attempt and retry env vars.
- **`src/app/workers.ts`**: it is not imported here. The `'standard'` and `'heavy'` roles and the `worker.*` channel names suggest it is the worker entry point that uses the drain. This is an inference from the names, not something shown in the file.

## Notes
- Only `queueState` is overridden in the `@infrastructure/adapters/queue` mock. The rest is the real module through `jest.requireActual`.
- Several tests use fixed sleeps, from 100 to 900 ms, to show that something does not happen. The 900 ms wait covers about three 300 ms leases.
- Retry timing depends on the env vars set in `beforeEach`. With `NODE_QUEUE_MAX_ATTEMPTS=2`, a row seeded with `attempts: 1` is parked on its next failure.
