---
source: tests/support/environment.ts
source_sha256: 392dc73a71ab76bc2b109ac361384dde1cf653c5fb75e771576ce371c7469e01
context_sha256: 1ac546336d010efca113fb6c337fe386dc800515f9dde086821368acda87111f
generated_at: 2026-12-14T13:25:49.032759+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/environment.ts

## Purpose
Test helpers for changing configuration variables from inside a test. Most helpers write to the config store's override layer, not to `process.env`. The store reads the process environment only once, so only an override changes what the code under test sees. Overrides go through the store's real parser. A separate pair of helpers writes the real `process.env` for code that reads it directly.

## Key elements
- `withEnvironmentOverrides(overrides, body)`: applies overrides, awaits `body`, returns its resolved value, and restores the overrides in a `finally` whether `body` resolved or threw. `undefined` unsets a variable. It suits module reloads, such as a limiter whose budget is captured at import time. The caller runs `jest.resetModules()` and a fresh `import()` inside `body`.
- `withoutEnvironmentInThisFile(keys)`: registers a `beforeEach` that unsets `keys` for every case in the file. It is for deployments that configured nothing, and for suites that drive those variables case by case.
- `setEnvironment(overrides)`: sets overrides for the rest of the current case. It suits tests that vary a setting across several statements.
- `resetEnvironment()`: drops every override made so far in the case, so variables read as the worker started them. Use it to undo overrides mid-case. Nothing is needed at the end of a case.
- `setProcessEnvironment(overrides)`: writes the real `process.env`, for scripts under `scripts/` or libraries such as mongodb-memory-server. It records each variable's original value on the first touch only. `undefined` removes the variable.
- `restoreProcessEnvironment()`: restores the recorded originals, re-removing variables that did not exist, then clears the record.
- `unset` (private): builds an all-`undefined` override map from a list of keys.

## Relationships
- Imports `overrideEnvironment`, `resetEnvironmentOverrides` and the `EnvironmentOverrides` type from `src/infrastructure/config/store.ts`. All override-based helpers delegate to these.
- The account module's contract and integration tests (such as `jwt.test.ts`, `idle-timeout.test.ts`, `two-factor.contract.test.ts` and `cookie-hardening.test.ts`) are its neighbors in the dependency graph. They use these helpers to control configuration per test.

## Notes
- The file's comments refer to two setup files that are not among the graph neighbors listed here. One gives the worker its default values. The other drops overrides after each case and calls `restoreProcessEnvironment`.
- `setEnvironment` and `setProcessEnvironment` are cleaned up automatically after each case by that reset setup file. Only mid-case undoing needs `resetEnvironment`.
- Unsetting a variable through an override is deliberately not the same as deleting it from `process.env`. The store has already read the process environment, and the worker may have been given a value by the setup file.
- `restoreProcessEnvironment` restores "removed" and "empty" as different states, because code that reads the variable next can tell them apart.
