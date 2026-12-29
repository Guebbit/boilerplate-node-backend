---
source: tests/support/environment.ts
source_sha256: 392dc73a71ab76bc2b109ac361384dde1cf653c5fb75e771576ce371c7469e01
context_sha256: 50c76b722f6619b1ec43021493613d925be017945e7bb66f59f03b27ef853432
generated_at: 2026-12-29T06:43:10.974376+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/environment.ts

## Purpose
Test helpers for changing configuration variables during Jest tests. Overrides go through the config store's override layer (`@infrastructure/config/store`), not `process.env`, because the store reads the process environment only once. The file also has a separate pair of helpers for writing the real `process.env`.

## Key elements
- `withEnvironmentOverrides(overrides, body)`: applies the overrides, awaits `body`, and returns its resolved value. The restore runs in a `finally`, so it happens whether `body` resolves, rejects or throws. Passing `undefined` for a variable unsets it. It is the shape to use for module reloads. A limiter's budget is captured at import time, so the caller runs `jest.resetModules()` and a fresh `import()` inside `body`.
- `withoutEnvironmentInThisFile(keys)`: registers a `beforeEach` that unsets `keys` through the override layer. Use it when a file's subject is a deployment that configured nothing, or when the suite drives these variables case by case.
- `setEnvironment(overrides)`: applies overrides for the rest of the current case. It suits tests that vary a setting across several statements.
- `resetEnvironment()`: drops every override made so far in the case, so each variable reads as the worker started it. It is for undoing overrides mid-case.
- `setProcessEnvironment(overrides)`: writes the real `process.env`, for subjects that read it directly, such as scripts under `scripts/` or mongodb-memory-server. It records each variable's original value on first touch, and `undefined` removes the variable.
- `restoreProcessEnvironment()`: restores the recorded originals, removing variables that did not exist before, then clears the record.
- `unset` (private): builds an override set that maps each key to `undefined`.

## Relationships
- Depends on `src/infrastructure/config/store.ts` for `overrideEnvironment`, `resetEnvironmentOverrides` and the `EnvironmentOverrides` type. Overrides pass through the store's real parser.
- The comments say `tests/support/setup-environment.ts` gives each worker default values.
- The comments say `setup-environment-reset.ts` drops overrides after each case and calls `restoreProcessEnvironment`.
- The account module's contract tests (`account-view`, `api`, `code-delivery`, `reauth`, `two-factor`) and integration tests (`auth-hardening`, `authenticator-removed-outbox`, `cookie-hardening`, `email-change-door`, `email-change-freeze`, `email-change-ttl`, `export`, `held-requests`, `idle-timeout`) are the neighbors in the dependency graph, so they consume these helpers.

## Notes
- Only `withEnvironmentOverrides` restores its own overrides. For the others, the end-of-case reset is done by `setup-environment-reset.ts`, so a case needs no manual cleanup.
- `withoutEnvironmentInThisFile` re-applies the unset before every case in the file. The per-case reset restores the worker's values afterwards.
- Config-store overrides and `process.env` writes are independent. `setProcessEnvironment` has no effect on what the config store sees.
- `restoreProcessEnvironment` distinguishes a removed variable from an empty one, because the two behave differently for whatever reads the variable next.
