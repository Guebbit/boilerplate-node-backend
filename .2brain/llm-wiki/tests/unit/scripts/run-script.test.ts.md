---
source: tests/unit/scripts/run-script.test.ts
source_sha256: 01adea0c6f3c5279c4f1d5b594e89e914daf3d59b70d2ac2b7196b4bf7f83835
context_sha256: f8f0d8e718b9401aff43bd79d92568da0a1d9c3c345a07da10b191488e55d431
generated_at: 2026-12-24T23:44:30.202533+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/run-script.test.ts

## Purpose
Unit tests for `runScript` from `scripts/run-script.ts`, the entry-point wrapper for scripts (e.g. `scenario:apply`, `reap:orders`). The tests pin down four behaviours a bare promise chain lacks: a non-zero exit code on failure, cleanup on the failure path (without it, open Mongo/Redis sockets make the process hang), a logged reason, and a recorded job outcome for the health endpoint and `job_last_success_timestamp_seconds`.

## Key elements
- **Module mocks**: `logger`, `recordJobOutcome`, `assertProcessConfig` and `loadDevelopmentDoubles` are replaced with inline `jest.fn()`s. The comment in the file says inline is needed because `jest.mock` is hoisted above the imports.
- **`refuse()` helper**: makes `assertProcessConfig` throw a "Refusing to boot: invalid values — NODE_PORT…" error.
- **Setup/teardown**: `beforeEach` resets `loadDevelopmentDoubles` to resolve. `afterEach` restores `process.exitCode` and clears the `recordJobOutcome` and `assertProcessConfig` mocks.
- **`runScript` signature as used**: `runScript(jobName | undefined, main, cleanup)`.
- **Test groups**:
  - *Invalid environment*:
    - The body never runs, the error is logged, and the exit code is 1.
    - Cleanup still runs.
    - No job outcome is recorded.
    - A failing cleanup does not reject, and its failure is logged as a warning.
  - *Development doubles*:
    - Call order is doubles, then the config gate, then `main`.
    - If the doubles fail to load, the config gate and `main` are skipped. The error is logged, the exit code is 1, cleanup still runs, and no outcome is recorded.
  - *General behaviour*:
    - Order is `main`, then cleanup, and the exit code is untouched on success.
    - A throwing body sets exit code 1 and logs `error`.
    - Cleanup runs even when the body throws.
    - A cleanup failure on a successful run is only a warning and does not change the exit code.
    - When both fail, the exit code stays 1, the body's failure is logged as an error and cleanup's as a warning.
    - Non-Error throws are reported as strings with `stack: undefined`.
  - *Job-health recording*:
    - Success records `{ failed: false }`.
    - A throw records `{ failed: true, error }`.
    - No name means nothing is recorded.

## Relationships
- `scripts/run-script.ts`: the unit under test.
- `src/app/config.ts`: `assertProcessConfig` is mocked. The file's comments say the real gate's behaviour is covered by other tests (`tests/unit/app/config.test.ts` and `tests/unit/kernel/`), not here.
- `src/app/development-doubles.ts`: `loadDevelopmentDoubles` is mocked. Only when it runs is tested here. The file's comments say what the loader does is covered by a separate test.
- `src/infrastructure/adapters/logger.ts`: mocked. Tests assert `error` and `warn` calls with `{ error, stack? }` payloads.
- `src/infrastructure/persistence/lease.ts`: `recordJobOutcome` is mocked. Tests assert the job name and outcome payload.

## Notes
- `process.exitCode` is saved at module load and restored after each case, so assertions compare against `ORIGINAL_EXIT_CODE` rather than `undefined`.
- Mock call history for `logger.error` and `logger.warn` is not cleared in `afterEach`. Only the last test calls `mockWarn.mockClear()`.
- The non-Error rejection case uses an ESLint disable comment because the non-Error value is the case under test.
