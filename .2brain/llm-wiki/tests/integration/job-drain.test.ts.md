---
source: tests/integration/job-drain.test.ts
source_sha256: bec284b40e1c2ec2e569d2ae5af49a8751eab52e20dc9809b920324f05658a6e
context_sha256: fc6e84b1f698b12d4beebab3d310254ba0681aa7722230d03bbf655bbc620c82
generated_at: 2026-12-14T08:37:51.806108+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/job-drain.test.ts

## Purpose
Integration test of the durable fallback job queue against a real database. It checks that a held job is claimed, run through the same handler and schema as a broker delivery, and ends up removed, retried or parked. The behaviour under test is which rows a drain loop may claim (its role's channels, never dead or not-yet-due rows) and what a failure does to the row. The broker itself is not involved.

## Key elements
- `queueStateMock`: a `jest.fn` standing in for the queue adapter's `queueState()` (default `'ready'`). Cases set it to `'unavailable'` to simulate a broker outage. `@infrastructure/adapters/queue` is otherwise left real via `requireActual`.
- `CLAIM_LEASE_MS` mock: overrides the job-store lease to 300 ms so lease expiry and renewal can be tested in under a second.
- `setupTestDb()`: sets up the test database.
- `consumer(queue, outcome, kind)`: builds a `DrainConsumer` with a zod schema (`{ n: number }`). Its handler records payloads in `ran` and resolves `true`, resolves `false` (refuse), or rejects with an `Error`.
- `until(done)`: polls every 20 ms, up to 150 times, and throws if the condition never holds.
- `withSweep(fallbackSweep)`: a webhook-channel consumer (`worker.webhook.deliver`) with a custom `fallbackSweep`.
- `deferred()`: a manually released promise (`gate` / `release`) that holds a handler open.
- `deadLettered(queue)`: reads `queueJobsDeadLetteredTotal` for one channel.
- Hooks: `beforeEach` clears `ran` and sets `NODE_QUEUE_MAX_ATTEMPTS=2` and `NODE_QUEUE_RETRY_DELAY_SECONDS=1`. `afterEach` calls `stopJobDrain(1000)`.
- Test groups:
  - **a held job**: a successful run removes the row. A payload that fails the schema is parked without running. A refusal is parked, not retried. A throw returns the row to `pending` with `attempts` incremented, `lastError` kept and `nextAttemptAt` in the future.
  - **which rows a loop may claim**: dead and not-yet-due rows are skipped. A row under a live lease is skipped. A row with a lapsed lease is taken over.
  - **a job that outlasts its lease**: the lease is renewed while the handler runs, so a second `claimNextJob` returns null.
  - **parking**: a failure on the last allowed attempt parks the row and increments the dead-letter metric by channel. The row keeps `lastError` and gets an `expiresAt` date.
  - **the urgent mail loop**: `worker.email.urgent` drains while the shared loop is stuck on a slow `worker.email.send` handler.
  - **which jobs a role takes**: a `'standard'` role leaves `'heavy'`-kind channels to the heavy worker.
  - **the fallback sweep**: runs while the queue state is `'unavailable'` and does not run while it is `'ready'`. A further case, where the sweep is not run on the `'heavy'` role, is cut off in the visible content.

## Relationships
- `src/infrastructure/adapters/job-drain.ts`: the unit under test. The file uses `startJobDrain`, `stopJobDrain` and the `DrainConsumer` type.
- `src/infrastructure/persistence/job-store.ts`: provides `holdJob`, `claimNextJob` and `jobModel`, used to seed and inspect rows. `CLAIM_LEASE_MS` is mocked here.
- `src/infrastructure/adapters/job-kinds.ts`: the `JobKind` type (`'external'`, `'heavy'`) that decides which role takes a channel.
- `src/infrastructure/observability/metrics-queue.ts`: `queueJobsDeadLetteredTotal`, asserted in the parking case.
- `tests/support/setup-test-db.ts` (`@tests/setup-test-db`) and `tests/support/environment.ts` (`@tests/environment`): provide `setupTestDb` and `setEnvironment`.
- `src/app/workers.ts`: not imported in the visible content. The role names used (`'standard'`, `'heavy'`) suggest a link to the worker roles.

## Notes
- The `jest.mock` calls for the queue adapter and the job store must stay ahead of the code that uses them. They spread `requireActual`, so only `queueState` and `CLAIM_LEASE_MS` are replaced.
- Timing-based cases rely on the 300 ms lease. The renewal case waits 900 ms, three leases, to show the claim would have lapsed without renewal.
- Negative cases ("never claims", "live lease") wait a fixed 150 ms and assert that nothing ran, rather than polling.
- `queueStateMock` is set with `mockReturnValue` and is not reset in `beforeEach`. Each sweep case sets it explicitly.
