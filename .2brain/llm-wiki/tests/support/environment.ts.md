---
source: tests/support/environment.ts
source_sha256: 392dc73a71ab76bc2b109ac361384dde1cf653c5fb75e771576ce371c7469e01
context_sha256: f565cf1e8735f3047ce540e2b36bab0358e23315b634b371da96151d5df1c852
generated_at: 2026-12-25T00:52:00.858171+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/environment.ts

## Purpose
Test helpers for changing environment configuration inside Jest tests. Overrides go through the config store's override layer (`overrideEnvironment`), not `process.env`. The store reads the process environment only once, so only an override changes what application code sees. The file also has a separate helper for the real `process.env`, used by code that reads it directly.

## Key elements
- `withEnvironmentOverrides(overrides, body)`: Applies the overrides, awaits `body`, and returns its result. It restores the environment in a `finally`, so restoration happens whether `body` resolves, rejects or throws. Tests use it to reload modules whose values are captured at import time. The caller runs `jest.resetModules()` and a fresh `import()` inside `body`.
- `withoutEnvironmentInThisFile(keys)`: Registers a `beforeEach` that unsets `keys` as overrides. It is for suites that drive those variables case by case, or that test a deployment that configured nothing.
- `setEnvironment(overrides)`: Applies overrides for the rest of the current case, for tests that vary a setting across several statements. `undefined` unsets a variable.
- `resetEnvironment()`: Drops all overrides made so far in the case. Variables go back to the worker's starting values: the defaults from the worker setup plus whatever the real environment held.
- `setProcessEnvironment(overrides)`: Writes the real `process.env`, for subjects that read it directly (scripts under `scripts/`, libraries such as mongodb-memory-server). It records each variable's original value on first touch, and `undefined` deletes the variable.
- `restoreProcessEnvironment()`: Undoes every `setProcessEnvironment` write. It restores original values and removes variables that did not exist before, then clears the record.
- `unset(keys)` (private): Builds a map of key → `undefined` for use as an override set.

## Relationships
- Imports `overrideEnvironment`, `resetEnvironmentOverrides` and the `EnvironmentOverrides` type from `src/infrastructure/config/store.ts`. All config-store interaction goes through these.
- The account module's contract tests (`api`, `code-delivery`, `reauth`, `two-factor`) and integration tests (`auth-hardening`, `authenticator-removed-outbox`, `cookie-hardening`, `email-change-door`, `email-change-ttl`, `export`, `held-requests`, `idle-timeout`, `jobs`, `jwt`) are in this file's dependency neighborhood, so they use these helpers to vary configuration.

## Notes
- The comments refer to a worker setup file that supplies per-worker defaults and a reset file that runs after each case. The reset file drops overrides and calls `restoreProcessEnvironment`. Neither is among the listed neighbors.
- Overrides are not removed by the helpers themselves at the end of a case. The reset file does that. `resetEnvironment()` is only for undoing overrides mid-case.
- `withoutEnvironmentInThisFile` unsets variables with overrides rather than deleting them from `process.env`. The store has already read `process.env`, and the worker may have received values from the worker setup.
- Overrides pass through the real config parser.
- A variable removed and a variable set to an empty string behave differently for whatever reads `process.env` next. The restore logic keeps that distinction.
