---
source: tests/unit/infrastructure/config/store.test.ts
source_sha256: 051871bf863bee5e7ea220d2298118c0db598b1fe44e744677bf66247123208b
context_sha256: 2b4ef899e5d282f194775661bec528362e2b49675f86e3224d6a575284e15d0b
generated_at: 2026-12-14T13:45:47.726263+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/config/store.test.ts

## Purpose
Unit tests for `src/infrastructure/config/store.ts`, the environment store that reads `process.env` once and layers overrides on top. The tests pin down the contract other slices depend on: a stable snapshot, overrides that win and undo exactly, and a version counter that moves only when a read could return something different.

## Key elements
- **`NAME`**: `NODE_STORE_TEST_VARIABLE`, a variable no real environment sets, so each case starts from "absent".
- **`afterEach`**: deletes the store's global slot (`Symbol.for('boilerplate-node-backend.config.store')`) so state, including marks, doesn't leak between cases.
- **Snapshot tests**:
  - `process.env` is read once, so a later write isn't seen.
  - A write made before the first read is seen.
  - `refreshEnvironment` re-takes the snapshot.
  - The same object is returned until something changes.
  - The snapshot is frozen.
- **Override tests**:
  - An override wins over the snapshot.
  - An `undefined` override hides the snapshot value, so the key is absent.
  - Overrides never write to `process.env`.
- **Version test**: `environmentVersion` is unchanged by reads, and increases on an override and again on restore.
- **Undo tests** (`the undo an override hands back`):
  - Restore removes an override that wasn't there before.
  - Restore puts back the previous override, not the snapshot value.
  - Restore puts back an "unset" override as unset.
- **Mark/reset test**: `resetEnvironmentOverrides` returns to the last `markEnvironmentOverrides` state, not to empty.
- **`installEnvironment` test**: it lays overrides that last until a reset removes them.
- **Registry-reset test**: after `jest.resetModules()`, a re-imported store still sees the same overrides.

## Relationships
- Imports `currentEnvironment`, `environmentVersion`, `installEnvironment`, `markEnvironmentOverrides`, `overrideEnvironment`, `refreshEnvironment` and `resetEnvironmentOverrides` from `src/infrastructure/config/store.ts` (via `@infrastructure/config/store`). That module is the only subject under test.
- Imports `setProcessEnvironment` from `tests/support/environment.ts` (via the `@tests/environment` alias). The tests use it to write to the process environment before or after the snapshot is taken.

## Notes
- The `afterEach` cleanup also drops the worker's harness mark. The file says this is harmless because nothing here depends on it.
- The last test passes only if the store's state lives on a `globalThis` symbol slot, not in module-local variables. That is why the cleanup deletes that slot instead of calling a reset function.
- Tests that read `NODE_ENV` rely on it being set in the test process. The mark/reset test compares against `process.env.NODE_ENV`.
