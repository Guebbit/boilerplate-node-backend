---
source: tests/unit/infrastructure/config/store.test.ts
source_sha256: 3e2635b1dbdc97662a7b839de55091c88024486cfb2880990923ea4c45f668d9
context_sha256: 2b4ef899e5d282f194775661bec528362e2b49675f86e3224d6a575284e15d0b
generated_at: 2026-12-19T06:35:32.647227+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/config/store.test.ts

## Purpose
Unit tests for `src/infrastructure/config/store.ts`, the environment store that reads the environment once and layers overrides on top. The tests pin down the contract other slices rely on: a stable frozen snapshot, overrides that win and can be undone exactly, and a version counter that moves only when a read could return something different.

## Key elements
- `NAME` (`NODE_STORE_TEST_VARIABLE`): a variable no real environment sets, so each case starts from "absent".
- `dropSlot()`: deletes the store's global slot (`Symbol.for('boilerplate-node-backend.config.store')`) via `Reflect.deleteProperty`. It runs in `beforeEach` and `afterEach`, so marks and state don't leak between cases.
- Snapshot tests:
  - The environment is read once, and later writes are not seen.
  - Writes made before the first read are seen.
  - `refreshEnvironment` re-takes the snapshot.
  - `currentEnvironment()` returns the same object until something changes.
  - The returned object is frozen.
- Override tests:
  - An override wins over the snapshot.
  - An `undefined` override hides the snapshot value, so the key is absent.
  - `overrideEnvironment` never writes to `process.env`.
- Version test: `environmentVersion()` is unchanged by a plain read and increases on both an override and its restore.
- "The undo an override hands back" tests: the restore function removes a fresh override. It puts back a prior override, not the snapshot value. It puts back an `undefined` ("unset") override as unset.
- Mark and reset tests:
  - `resetEnvironmentOverrides` returns to the last `markEnvironmentOverrides` state, not to nothing.
  - `installEnvironment` lays overrides that last until a reset removes them.
- Registry test: after `jest.resetModules()`, a re-imported store still sees the same overrides.

## Relationships
- Imports `currentEnvironment`, `environmentVersion`, `installEnvironment`, `markEnvironmentOverrides`, `overrideEnvironment`, `refreshEnvironment` and `resetEnvironmentOverrides` from `@infrastructure/config/store` (`src/infrastructure/config/store.ts`), the only module under test.
- Uses `setProcessEnvironment` from `@tests/environment` (`tests/support/environment.ts`) to write to the process environment between reads.

## Notes
- `dropSlot` also removes the worker harness's mark. The file says this is harmless because nothing here depends on it.
- The slot is dropped before the first case as well, because the harness took its snapshot at setup. Without that, a case running first would not see its own environment write.
- The "survives a registry reset" test shows that the store's state lives in a global slot, not in module scope. A freshly imported store therefore sees the same state.
