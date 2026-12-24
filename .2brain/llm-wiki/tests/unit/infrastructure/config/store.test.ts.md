---
source: tests/unit/infrastructure/config/store.test.ts
source_sha256: 3e2635b1dbdc97662a7b839de55091c88024486cfb2880990923ea4c45f668d9
context_sha256: 2b4ef899e5d282f194775661bec528362e2b49675f86e3224d6a575284e15d0b
generated_at: 2026-12-24T04:35:16.623361+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/config/store.test.ts

## Purpose
Unit tests for `src/infrastructure/config/store.ts`, the environment store that reads `process.env` once and layers overrides on top. The tests pin the contract other slices depend on: a stable snapshot, overrides that win and are cleanly undone, and a version counter that moves only when a read could return something different.

## Key elements
- `NAME`: a variable name (`NODE_STORE_TEST_VARIABLE`) that no real environment sets, so each case starts from "absent".
- `dropSlot()`: deletes the store's global slot (`Symbol.for('boilerplate-node-backend.config.store')`) from `globalThis`. It runs in both `beforeEach` and `afterEach`, so marks and state never leak between cases.
- Snapshot tests:
  - `process.env` is read once, and later writes are not seen.
  - A write made before the first read is seen.
  - `refreshEnvironment` re-reads the snapshot.
  - The same object is returned until something changes.
  - The snapshot is frozen.
- Override tests:
  - An override wins over the snapshot.
  - An `undefined` override hides the snapshot value, so the key is absent.
  - Overrides never write to `process.env`.
- Version test: `environmentVersion` is unchanged by a read. It increases on an override and again on its restore.
- Undo tests: the function returned by `overrideEnvironment` removes an override that was not there before. It restores a prior override, not the snapshot value. It restores an "unset" override as unset.
- Mark/reset tests: `resetEnvironmentOverrides` returns to the last `markEnvironmentOverrides` state, not to empty. `installEnvironment` lays overrides that last until a reset removes them.
- Registry test: after `jest.resetModules()`, a re-imported store still sees the same overrides.

## Relationships
- Tests `src/infrastructure/config/store.ts` and exercises its exports: `currentEnvironment`, `environmentVersion`, `installEnvironment`, `markEnvironmentOverrides`, `overrideEnvironment`, `refreshEnvironment` and `resetEnvironmentOverrides`.
- Imports `setProcessEnvironment` through the `@tests/environment` alias. This is presumably `tests/support/environment.ts`, and the tests use it to write to the process environment before or after the store's first read.

## Notes
- The slot is dropped before the first case because the test harness already took its snapshot at setup. Without the drop, a case that ran first would not see its own write.
- Dropping the slot also removes the worker's harness mark. The file says this is harmless because nothing in it depends on that mark.
- The state survives `jest.resetModules()` because it lives on `globalThis` under a `Symbol.for` key, not in module scope. The last test checks this.
