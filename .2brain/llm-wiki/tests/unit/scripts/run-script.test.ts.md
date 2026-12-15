---
source: tests/unit/scripts/run-script.test.ts
source_sha256: da9bec2995ba42b0e80d6eba44a87c97c2982c1de61c91fce9bcb6d64c1927d0
context_sha256: f8f0d8e718b9401aff43bd79d92568da0a1d9c3c345a07da10b191488e55d431
generated_at: 2026-12-14T14:16:39.542998+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/run-script.test.ts

## Purpose
Unit tests for `runScript` (`scripts/run-script.ts`), the entry-point wrapper for scripts and crontab jobs. The tests pin four behaviours a bare promise chain lacks: a non-zero exit code on failure, cleanup on the failure path (without it `scenario:apply` leaves Mongo and Redis sockets open on a throw and the process hangs), a logged reason, and a recorded job outcome that health reporting can see.

## Key elements
- **Module mocks**: `logger`, `recordJobOutcome`, `assertProcessConfig` and `loadDevelopmentDoubles` are replaced with inline `jest.fn()`s. They are inline because `jest.mock` is hoisted above the imports.
- **`mockError` / `mockWarn` / `mockRecordJobOutcome` / `mockAssertProcessConfig` / `mockLoadDevelopmentDoubles`**: typed handles on the mocked functions.
- **`ORIGINAL_EXIT_CODE`**: the exit code at load time. `afterEach` restores `process.exitCode` to it.
- **`refuse()`**: makes the config gate throw a "Refusing to boot: invalid values — NODE_PORT…" error.
- **`describe` groups**:
  - *Invalid environment*:
    - The body never runs.
    - The exit code is 1 and the error is logged.
    - Cleanup still runs.
    - No job outcome is recorded.
    - A failing cleanup does not reject.
  - *Development doubles*:
    - They load before the config gate runs; the order is doubles, gate, main.
    - If they fail to load, the body and the gate are skipped, and the exit code is 1.
    - In that case the error is logged, cleanup still runs, and no outcome is recorded.
  - *Core behaviour*:
    - The order is main, then cleanup, and the exit code is untouched on success.
    - A body that throws gives exit code 1 and a logged error.
    - Cleanup runs even when the body throws.
    - `runScript` never rejects.
    - A cleanup failure on a successful run is logged as a warning and leaves the exit code alone.
    - When both fail, the exit code stays 1, the body error goes to `error` and the cleanup error to `warn`.
    - A non-Error rejection is reported as a string with `stack: undefined`.
  - *Job-health recording*:
    - Success calls `recordJobOutcome(name, { failed: false })`.
    - Failure calls it with `{ failed: true, error }`.
    - Nothing is recorded when the name is `undefined`, for one-off scripts rather than crontab jobs.
  - *Invalid environment with failing cleanup*: the cleanup failure is logged as a warning.

## Relationships
- **`scripts/run-script.ts`**: the subject under test. Calls take the form `runScript(name | undefined, main, cleanup)`.
- **`src/app/config.ts`** (`@app/config`): `assertProcessConfig` is mocked. Only `runScript`'s reaction to the gate's verdict is tested here; the real gate loads every module.
- **`src/app/development-doubles.ts`** (`@app/development-doubles`): `loadDevelopmentDoubles` is mocked. Only when it runs relative to the gate is checked here, not what the loader does.
- **`src/infrastructure/adapters/logger.ts`** (`@infrastructure/adapters/logger`): mocked, so `error` and `warn` calls can be asserted on.
- **`src/infrastructure/persistence/lease.ts`** (`@infrastructure/persistence/lease`): `recordJobOutcome` is mocked. This avoids the database, which the invalid-environment case could not reach anyway.

## Notes
- `beforeEach` resets the doubles loader to resolve successfully. `afterEach` resets the config gate mock and clears `recordJobOutcome`, so tests start with a passing gate.
- `mockError` and `mockWarn` are not cleared in `afterEach`, which is why "does not fail a successful run because cleanup failed" can assert on the warning. The final test calls `mockWarn.mockClear()` explicitly.
- Error logs are asserted with `expect.objectContaining({ error: ... })`, so the logged payload has an `error` string and, for non-Errors, `stack: undefined`.
