---
source: tests/unit/infrastructure/config/store.test.ts
source_sha256: 051871bf863bee5e7ea220d2298118c0db598b1fe44e744677bf66247123208b
context_sha256: 2b4ef899e5d282f194775661bec528362e2b49675f86e3224d6a575284e15d0b
generated_at: 2026-12-14T09:03:24.748879+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/config/store.test.ts

## Purpose
Unit tests for `src/infrastructure/config/store.ts`, the environment store that reads the process environment once and layers overrides on top. The tests pin down the contract that slices depend on: a stable snapshot, overrides that win and can be undone exactly, and a version counter that moves only when a read could return something different.

## Key elements
- **`NAME`**: `NODE_STORE_TEST_VARIABLE`, a variable no real environment sets, so each case starts from "absent".
- **`afterEach`**: deletes the store's global slot (`Symbol.for('boilerplate-node-backend.config.store')`) so marks and state don't leak between cases. It also drops the worker's harness mark, which the file says is harmless here.
- **Snapshot tests**:
  - The environment is read once, so a later write is not seen.
  - A write made before the first read is seen.
  - `refreshEnvironment` retakes the snapshot, and nothing else does.
  - `currentEnvironment()` returns the same object until something changes.
  - The returned object is frozen.
- **Override tests**:
  - An override wins over the snapshot.
  - An `undefined` override means "unset" and hides the snapshot value.
  - Overrides never write to `process.env`.
- **Version test**: `environmentVersion()` is unchanged by a read, and increases on an override and again on its restore.
- **Undo (`restore`) tests**:
  - Undoing a new override removes it.
  - Undoing a nested override puts back the previous override, not the snapshot value.
  - Undoing over an "unset" override puts the unset back.
- **Mark/reset test**: `resetEnvironmentOverrides` returns to the last `markEnvironmentOverrides` state, not to empty.
- **`installEnvironment` test**: it lays overrides that last until a reset removes them.
- **Registry-reset test**: after `jest.resetModules()`, a freshly imported store sees the same state (`'kept'`).

## Relationships
- Tests `src/infrastructure/config/store.ts`, importing `currentEnvironment`, `environmentVersion`, `installEnvironment`, `markEnvironmentOverrides`, `overrideEnvironment`, `refreshEnvironment` and `resetEnvironmentOverrides` through the `@infrastructure/config/store` alias.
- Uses `setProcessEnvironment` from `tests/support/environment.ts` (imported as `@tests/environment`) to write to the process environment between reads.

## Notes
- The store keeps its state in a global slot keyed by `Symbol.for(...)`. That is why the registry-reset test passes, and why `afterEach` must delete that slot to isolate cases.
- The last test uses a dynamic `import()` after `jest.resetModules()` and returns the promise, so Jest awaits it.
