---
source: tests/unit/infrastructure/runtime/shutdown-signal.test.ts
source_sha256: 4567e1dd22ec5c252626f935e0127606089b33b8a67e0a14b0d1b61495ad6084
context_sha256: 1d13ed48c139befaf3e6d5bcef391b9a4e82b64050f1195ef8928cfb54db47f3
generated_at: 2026-12-14T13:58:11.717641+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/runtime/shutdown-signal.test.ts

## Purpose
Unit tests for the shutdown signal path. They check what happens at the signal, in what order, and what a second signal does. Every adapter is stubbed and the clock is faked, so the lame-duck delay and the forced-exit deadline can be asserted exactly.

## Key elements
- **Mocks**: stub `queue` (`stopQueue`, `stopConsuming`), `readiness` (`markServerDraining`), and the database, cache, limits-redis, idempotency, i18n, analytics and otel-sdk teardown functions.
- **`node:timers/promises` mock**: wraps the global `setTimeout`. Jest fake timers don't cover the real module, so this lets the delay be advanced exactly.
- **`DELAY_MS` (5000) / `TIMEOUT_MS` (10 000)**: set through `NODE_SHUTDOWN_DELAY_MS` and `NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS`.
- **`calls`**: an ordered log that the stubs append to.
- **`exit`**: a spy on `process.exit` that does nothing, so each case can read the exit code.
- **`recordingStop()`**: a teardown stub that logs `'stopped'` and resolves.
- **`SHUTDOWN_SHARES` test**: the shares sum to less than 1, which leaves budget for the stores that close after the steps.
- **`createShutdownHandler` cases**:
  - At the signal, the server goes draining and consumers are cancelled. Teardown runs only after `DELAY_MS`.
  - A `stopConsuming` that never resolves does not delay teardown.
  - A completed teardown exits with 0.
  - With a delay of `0`, teardown starts on the next tick.
  - Second and later signals are ignored: one teardown, one `markServerDraining`, one `stopConsuming`.
  - A teardown that never ends forces exit 1 at delay + budget.
  - A rejected teardown exits 1 and never exits 0.

## Relationships
- Tests `createShutdownHandler` and `SHUTDOWN_SHARES` from `src/infrastructure/runtime/server-lifecycle.ts`.
- Mocks `src/infrastructure/adapters/queue.ts`. `stopConsuming` is asserted on for ordering and call count.
- Mocks `src/infrastructure/runtime/readiness.ts`. `markServerDraining` is asserted on for ordering and call count.
- Uses `setEnvironment` from `tests/support/environment.ts` (imported as `@tests/environment`) to set the delay and timeout variables.

## Notes
- Cases drive time with `jest.advanceTimersByTimeAsync`, using off-by-one steps (`DELAY_MS - 1`, then `1`) to pin the exact boundaries.
- `process.exit` is mocked in `beforeEach` and restored in `afterEach`, so no case terminates the test process.
