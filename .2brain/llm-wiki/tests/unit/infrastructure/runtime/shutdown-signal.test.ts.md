---
source: tests/unit/infrastructure/runtime/shutdown-signal.test.ts
source_sha256: 4567e1dd22ec5c252626f935e0127606089b33b8a67e0a14b0d1b61495ad6084
context_sha256: 1d13ed48c139befaf3e6d5bcef391b9a4e82b64050f1195ef8928cfb54db47f3
generated_at: 2026-12-14T09:14:17.193416+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/runtime/shutdown-signal.test.ts

## Purpose
Unit tests for the shutdown signal path: what happens when a signal arrives, in what order, and how a second signal is treated. All adapters are stubbed and Jest's fake timers are used, so the lame-duck delay and the forced-exit deadline can be advanced exactly.

## Key elements
- **Module mocks**: Stubs `queue` (`stopQueue`, `stopConsuming`), `readiness` (`markServerDraining`), and the database, cache, limits-redis, idempotency, i18n, analytics and OTel tracing teardowns. It also replaces `node:timers/promises` with a promise wrapper around the global `setTimeout`, because fake timers don't cover the `node:timers/promises` version.
- **Constants**: `DELAY_MS` (5000) is the lame-duck delay and `TIMEOUT_MS` (10_000) is the teardown budget.
- **`calls`**: A string array recording the order of events (`'draining'`, `'consumers cancelled'`, `'stopped'`).
- **`exit`**: A spy on `process.exit` with a no-op implementation, so each case can check the exit code.
- **`recordingStop()`**: Builds a teardown mock that pushes `'stopped'` to `calls` and resolves.
- **`beforeEach` / `afterEach`**: Enable fake timers, set `NODE_SHUTDOWN_DELAY_MS` and `NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS` through `setEnvironment`, and install the `calls`-recording implementations of `markServerDraining` and `stopConsuming`. The `afterEach` restores `process.exit` and the real timers.

### Test cases
- `SHUTDOWN_SHARES`: the shares sum to less than 1, which leaves part of the budget for stores that close after the steps.
- `createShutdownHandler`:
  - At the signal it marks the server draining and cancels consumers. Teardown runs only after the delay.
  - A `stopConsuming` call that never resolves does not delay teardown.
  - It exits 0 when teardown completes.
  - With a delay of 0, teardown starts on the next tick.
  - Repeated signals are ignored: teardown, `markServerDraining` and `stopConsuming` each run once.
  - If teardown never ends, it forces exit 1 at delay + budget (15 s).
  - If teardown rejects, it exits 1 and never exits 0.

## Relationships
- Imports `createShutdownHandler` and `SHUTDOWN_SHARES` from `src/infrastructure/runtime/server-lifecycle.ts`, the unit under test.
- Mocks `src/infrastructure/adapters/queue.ts` and uses `stopConsuming` to assert the cancel-consumers step, including its non-blocking behavior.
- Mocks `src/infrastructure/runtime/readiness.ts` and uses `markServerDraining` to assert that the server goes unready at the signal.
- Uses `setEnvironment` from `tests/support/environment.ts` (imported as `@tests/environment`) to set the delay and timeout env vars.

## Notes
- The forced-exit deadline is measured from the signal: delay plus budget, not budget alone.
- Neither `stopQueue` nor any of the other stubbed teardown mocks is asserted on directly. They are stubbed so that importing `server-lifecycle` does not touch real adapters.
