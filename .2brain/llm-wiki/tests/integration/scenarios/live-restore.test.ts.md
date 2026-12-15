---
source: tests/integration/scenarios/live-restore.test.ts
source_sha256: 657fbf136443221e585bbe2929827ad14ea000e638a27e17945a42def1a28953
context_sha256: 8f971e393682fb64cec2593347fd986821008012a293f798aed6ef3205a322d9
generated_at: 2026-12-14T13:15:30.918432+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/scenarios/live-restore.test.ts

## Purpose
Integration test that checks *when* the broker gate is consulted during a scenario restore through `installDemo` (`scenarios/support/demo.ts`). It runs against a real test database and a recording gate in place of a real broker. The broker itself is covered elsewhere, in `tests/broker/live-broker.test.ts`. This file covers the call ordering: wait for quiet before the first snapshot, and empty the broker before every restore. It also checks that the Redis rate-limit counters are cleared.

## Key elements
- **`mockEvents`**: ordered log of gate calls (`quiesce`, `purge`) and snapshot writes (`capture`, `write`).
- **`mockClearedCounters`**: the Redis URL passed to each counter-clear call.
- **`jest.mock('@scenarios/support/database-snapshot')`**: wraps the real `captureDatabase` and `restoreDatabaseCopy` so they push `capture` and `write` into `mockEvents`, then delegate to the real implementations.
- **`jest.mock('@infrastructure/http/middlewares/rate-limit-store')`**: keeps the real module but replaces `clearRateLimitCounters`. The replacement records the URL and returns `{ status: 'cleared', deleted: 0 }`.
- **`recordingGate(quiesce?)`**: builds a `BrokerGate` that logs its calls. The caller can supply a `quiesce` that rejects.
- **`appWith(gate?)`**: builds a throwaway Express app and calls `installDemo(app, resolveJobs(enabledModules), gate)`.
- **The single test, "a restore with a broker gate"**: sets `NODE_RATE_LIMIT_REDIS_URL`, then posts `/__test/restore` with `{ scenario: 'blank' }` in six steps:
  1. A `quiesce` that rejects gives a 500, events are `['quiesce']`, and no snapshot is kept.
  2. A working gate gives a 204, events are `['quiesce','capture','purge','write']`.
  3. Two replays give `['purge','write','purge','write']`, with no wait.
  4. No gate gives only `['write']`.
  5. A `purge` that throws `BrokerUnavailableError` gives a 503, and the error message mentions "management API". Nothing is written.
  6. The four completed restores each cleared counters with `redis://127.0.0.1:6379`.

## Relationships
- `scenarios/support/demo.ts`: provides `installDemo`, `BrokerGate` and `BrokerUnavailableError`, which are the subject of the test.
- `src/kernel/registry.ts`: `resolveJobs` is called on the enabled modules to build the demo.
- `src/modules.ts`: `enabledModules` is the module list passed to `resolveJobs`.
- `tests/support/setup-test-db.ts`: `setupTestDb()` provides the real database.
- `tests/support/environment.ts`: `setEnvironment` sets the Redis URL.
- `tests/unit/scripts/ops/reencrypt.test.ts`: no interaction is visible in this file.

## Notes
- The steps are deliberately one `it`. `demo.ts` keeps its built snapshots in module state (`copies`), so "first restore builds, later ones replay" depends on order and cannot be split into independent cases.
- Step 1 does not leave a kept snapshot. Step 2 therefore builds again and runs `quiesce` and `capture` once more.
- `mockEvents` and `mockClearedCounters` are cleared in `beforeEach`. The test also resets `mockEvents` manually between steps.
- The `mock` prefix on the variable names is required for Jest to allow them inside `jest.mock` factories.
