---
source: tests/support/environment.ts
source_sha256: 392dc73a71ab76bc2b109ac361384dde1cf653c5fb75e771576ce371c7469e01
context_sha256: bb2778feae5e1ce00796df405803f4735b580134d2351bb36e342be44a7aefe8
generated_at: 2026-12-14T08:47:07.200309+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/environment.ts

## Purpose
Test helpers for controlling configuration variables in Jest suites. Most helpers write to the config store's override layer rather than `process.env`, because the store reads the process environment only once. A separate pair of helpers writes the real `process.env` for code that reads it directly.

## Key elements
- `withEnvironmentOverrides(overrides, body)`: applies overrides, awaits `body`, returns its result, and restores the overrides in a `finally`, so a throw or rejection still restores. Suited to module-reload cases: the caller runs `jest.resetModules()` and a fresh `import()` inside `body`, which matters when a limiter captures its budget at import time.
- `withoutEnvironmentInThisFile(keys)`: registers a `beforeEach` that unsets `keys` via overrides. For suites that drive the configuration case by case, or that test a deployment with nothing configured.
- `setEnvironment(overrides)`: sets overrides for the rest of the current case. `undefined` unsets a variable.
- `resetEnvironment()`: drops all overrides made so far in the case. Variables then read as the worker started them: the worker-wide defaults plus the real environment.
- `setProcessEnvironment(overrides)`: writes the real `process.env`, for scripts under `scripts/` or libraries such as mongodb-memory-server. It records each variable's original value on first touch, and `undefined` removes the variable.
- `restoreProcessEnvironment()`: restores the recorded originals, removing variables that did not exist before, then clears the record.
- `unset` (private): builds an override map with every given key set to `undefined`.

## Relationships
- Imports `overrideEnvironment`, `resetEnvironmentOverrides` and the `EnvironmentOverrides` type from `src/infrastructure/config/store.ts`. The override helpers are thin wrappers over these.
- The listed test files (broker, contract, cross-cutting, integration, and the notes and site module tests) are the consumers in the dependency graph. They use these helpers to vary configuration.

## Notes
- Overrides pass through the real config parser, not around it.
- `setEnvironment` and `setProcessEnvironment` need no manual cleanup at the end of a case, because the comments say a separate reset setup file handles it. `resetEnvironment` is only for undoing overrides mid-case.
- Do not use `setProcessEnvironment` for anything read through the config store, because the store never sees those values.
- "Removed" and "empty" are different states for whatever reads a variable next, which is why the original value is tracked as `undefined` rather than an empty string.
