---
source: tests/integration/scenarios/live-restore.test.ts
source_sha256: 657fbf136443221e585bbe2929827ad14ea000e638a27e17945a42def1a28953
context_sha256: 8f971e393682fb64cec2593347fd986821008012a293f798aed6ef3205a322d9
generated_at: 2026-12-14T08:41:43.170014+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/scenarios/live-restore.test.ts

## Purpose

Integration test for what the "live" demo entry adds on top of a database restore: the broker gate (`quiesce` before the first snapshot, `purge` before every restore) and the Redis rate-limit counter clear. It runs against a real test database and a recording gate instead of a real broker. The broker itself is tested elsewhere (`tests/broker/live-broker.test.ts`); this file verifies *when* the gate is invoked.

## Key elements

- `mockEvents` / `mockClearedCounters`: module-level logs of ordered events (`quiesce`, `capture`, `purge`, `write`) and of Redis URLs passed to each counter clear.
- `jest.mock('@scenarios/support/database-snapshot')`: wraps the real `captureDatabase` and `restoreDatabaseCopy` to push `'capture'` / `'write'` into `mockEvents`, then delegates to the real implementations.
- `jest.mock('@infrastructure/http/middlewares/rate-limit-store')`: replaces `clearRateLimitCounters` with a stub that records the URL and resolves `{ status: 'cleared', deleted: 0 }`.
- `recordingGate(quiesce?)`: builds a `BrokerGate` that logs `quiesce`/`purge` calls; the quiesce behavior can be overridden (e.g. to reject).
- `appWith(gate?)`: creates a throwaway Express app with JSON parsing and calls `installDemo(app, resolveJobs(enabledModules), gate)`.
- The single test, `a restore with a broker gate`, posts to `/__test/restore` with `{ scenario: 'blank' }` and asserts, in order:
  1. A quiesce that rejects yields 500 with events `['quiesce']` and no snapshot kept.
  2. A successful quiesce rebuilds: `['quiesce', 'capture', 'purge', 'write']` (204).
  3. Replays skip quiesce and capture: `['purge', 'write']` per restore.
  4. No gate (in-memory demo) gives just `['write']`.
  5. A `BrokerUnavailableError` from `purge` gives 503, with the error message containing "management API" and no `write`.
  6. The four completed restores each cleared counters with `redis://127.0.0.1:6379`.

## Relationships

- `scenarios/support/demo.ts`: provides `installDemo`, `BrokerGate`, and `BrokerUnavailableError`. This is the code under test, including its module-level `copies` state.
- `src/kernel/registry.ts`: `resolveJobs` supplies the job list passed to `installDemo`.
- `src/modules.ts`: `enabledModules` is the input to `resolveJobs`.
- `tests/support/setup-test-db.ts`: `setupTestDb()` sets up the real test database.
- `tests/support/environment.ts`: `setEnvironment` sets `NODE_RATE_LIMIT_REDIS_URL` for the test.
- `tests/unit/scripts/ops/reencrypt.test.ts`: no direct interaction is visible in this file.

## Notes

- There is deliberately only one `it`. `demo.ts` keeps built snapshots in module state, so "first restore builds, later ones replay" depends on step order and can't be split into independently passing cases.
- Step 1's failed quiesce must leave no kept snapshot; step 2 then relies on that by expecting a fresh `capture`.
- Imports use path aliases (`@tests/`, `@scenarios/`, `@kernel/`, `@infrastructure/`), except `enabledModules`, which uses a relative path.
