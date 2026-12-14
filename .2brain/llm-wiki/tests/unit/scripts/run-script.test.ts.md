---
source: tests/unit/scripts/run-script.test.ts
source_sha256: da9bec2995ba42b0e80d6eba44a87c97c2982c1de61c91fce9bcb6d64c1927d0
context_sha256: f8f0d8e718b9401aff43bd79d92568da0a1d9c3c345a07da10b191488e55d431
generated_at: 2026-12-14T09:31:20.827209+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/run-script.test.ts

## Purpose
Unit tests for `runScript` (`scripts/run-script.ts`), the entry-point wrapper for scripts such as `scenario:apply` and crontab jobs. It pins four behaviours a bare promise chain lacks: a non-zero exit code on failure, cleanup on the failure path (without it, open Mongo/Redis sockets make the process hang), a logged reason, and a recorded job outcome visible to health/metrics.

## Key elements
- **Module mocks** (inline `jest.fn()`s because `jest.mock` is hoisted): `logger` (info/warn/error/debug), `recordJobOutcome` (resolves undefined), `assertProcessConfig`, `loadDevelopmentDoubles`.
- **`refuse()`**: makes `assertProcessConfig` throw a "Refusing to boot: invalid values — NODE_PORT…" error, simulating a typo'd env var.
- **`ORIGINAL_EXIT_CODE`**: saved `process.exitCode`, restored in `afterEach`. `beforeEach` resets `loadDevelopmentDoubles` to resolve.
- **`runScript on an invalid environment`**: the body never runs, the error is logged, the exit code is 1, cleanup still runs, no job outcome is recorded, and a failing cleanup does not reject.
- **`runScript and the development doubles`**: call order is doubles → config gate → main. If the doubles fail to load, the run is refused: error logged, exit code 1, `assertProcessConfig` and `main` not called, cleanup still runs, no outcome recorded.
- **`runScript`** (core behaviour):
  - Order is main, then cleanup, and the exit code is left alone on success.
  - A throwing body sets exit code 1 and logs the error; cleanup still runs.
  - It never rejects.
  - A failing cleanup after a successful run only logs a warning and leaves the exit code unchanged.
  - If both the body and cleanup fail, the exit code stays 1: the body's failure goes to `error` and cleanup's to `warn`.
  - A non-Error throw is logged as its string value with `stack: undefined`.
- **`job-health recording`**: with a name, records `{ failed: false }` on success or `{ failed: true, error }` on failure. With no name (a one-off script), nothing is recorded.
- **Invalid env with failing cleanup**: the cleanup failure is logged as a warning rather than swallowed.

## Relationships
- Tests `runScript(name | undefined, main, cleanup)` from `scripts/run-script.ts`.
- Mocks `assertProcessConfig` from `src/app/config.ts`, replacing the real gate that loads every module. Only what `runScript` does with its verdict is tested here.
- Mocks `loadDevelopmentDoubles` from `src/app/development-doubles.ts`. Here only the timing of the call (before the config gate) and the effect of its failure are checked, not what the loader does.
- Mocks `src/infrastructure/adapters/logger.ts` to assert on `error` and `warn` payloads (`{ error, stack }`).
- Mocks `recordJobOutcome` from `src/infrastructure/persistence/lease.ts` to assert health recording.

## Notes
- `process.exitCode` is real global state, so each test relies on the `afterEach` restore. Success cases assert against `ORIGINAL_EXIT_CODE`, not `0`.
- `mockError` and `mockWarn` are never cleared in `afterEach`. Only `mockRecordJobOutcome` is cleared and `mockAssertProcessConfig` reset, so the last test calls `mockWarn.mockClear()` explicitly. Any jest config such as `clearMocks` is not visible here.
- An unnamed run (`undefined`) is treated as a one-off script, not a crontab job, so no outcome is recorded.
