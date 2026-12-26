---
source: tests/support/environment.ts
source_sha256: 392dc73a71ab76bc2b109ac361384dde1cf653c5fb75e771576ce371c7469e01
context_sha256: 48229217a981e70b97987f648f9b381f4505a822349fc8dfe397b7e86d155fb6
generated_at: 2026-12-24T23:38:46.885355+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/environment.ts

## Purpose
Test helpers for changing configuration variables in a test. They write to the config store's override layer, not to `process.env`. The store reads the process environment only once, so only an override can change what the code under test sees. Overrides go through the real parser. A separate pair of helpers writes the real `process.env` for subjects that read it directly.

## Key elements
- `withEnvironmentOverrides(overrides, body)`: sets the overrides, awaits `body`, returns its resolved value, and restores in a `finally` block whether `body` resolved, rejected or threw. A caller can run `jest.resetModules()` and a fresh `import()` inside `body` to rebuild something that captures its configuration at import time, such as a limiter's budget.
- `withoutEnvironmentInThisFile(keys)`: registers a `beforeEach` that unsets `keys` through the override layer. Use it for suites that drive those variables case by case, or for a "nothing configured" deployment that the worker's own environment can't express.
- `setEnvironment(overrides)`: overrides variables for the rest of the current case. `undefined` unsets a variable.
- `resetEnvironment()`: drops every override made so far in the case. Variables read as the worker started them, meaning the defaults from the worker setup plus the real environment. It is only needed to undo overrides mid-case.
- `setProcessEnvironment(overrides)`: writes the real `process.env`. It records each variable's original value on first touch, and `undefined` removes the variable. Use it for scripts under `scripts/` or libraries such as mongodb-memory-server.
- `restoreProcessEnvironment()`: restores the recorded originals. Variables that didn't exist are removed again. It clears the record.
- `unset` (internal): builds a `{key: undefined}` override map.

## Relationships
- Imports `resetEnvironmentOverrides`, `overrideEnvironment` and the `EnvironmentOverrides` type from `src/infrastructure/config/store.ts`. Everything except the `process.env` helpers is a thin wrapper over these.
- The listed test files use these helpers: the broker, contract, cross-cutting conformance, integration (health, job-drain, outbox) and module test suites, including the notes and site operator tests.

## Notes
- `setEnvironment` and `withoutEnvironmentInThisFile` need no cleanup in the test. A separate per-case reset setup file undoes them after each case. That file also calls `restoreProcessEnvironment`.
- `setProcessEnvironment` has no effect on the config store, which has already read the process environment.
- Removing a variable and setting it to an empty string are different to whatever reads it next. The restore helper keeps that distinction.
