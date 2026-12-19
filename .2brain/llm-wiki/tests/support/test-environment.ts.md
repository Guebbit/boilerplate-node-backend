---
source: tests/support/test-environment.ts
generated_at: 2026-12-19T04:45:32.939573+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/test-environment.ts

## Purpose
A custom jest environment (`jest-environment-node` plus extras) that every suite runs in. It ensures a finished test file can be garbage-collected: timers and performance observers the file left running are cleared, Stryker's shared coverage objects are moved out of the file's VM context, and (under `--expose-gc`) a GC runs before the next file starts. Live callbacks otherwise keep a file's whole VM context alive (35–80 MB per file). Jest workers hide this by recycling, but Stryker forces `runInBand`, so its dry run grew until the heap limit killed it. It also forwards Node `'warning'` events into the file's `process`.

## Key elements
- **`TestEnvironment`** (default export) extends `NodeEnvironment`.
  - The constructor replaces the file's `setTimeout`, `setInterval`, `clearTimeout` and `clearInterval` with tracking wrappers.
  - `setup()` points the observer registry at this file's observer set, remembers the previous one, and registers the `'warning'` forwarder on the host `process`.
  - `teardown()` removes the warning listener and clears pending timers. The visible part of the file ends there, but the doc comment says teardown also disconnects observers, moves Stryker's records, lets the base class release the context, and runs `gc` if available.
- **`tracked(start, pending, oneShot)`** wraps a timer starter and records each timer in a set. One-shot timers remove themselves when they fire.
- **`untracking(cancel, pending)`** wraps a canceller so cleared timers leave the set. Only `Timeout` objects are tracked, so numeric or string ids are passed straight through.
- **`installObserverRegistry()`** and **`observerRegistry`** patch `PerformanceObserver.prototype.observe` once per process. The patch records each observer into the registry's `current` set, and `teardown` does the disconnecting.
- **`withOwnProperties`** copies the original function's own properties onto a wrapper. This keeps `util.promisify.custom`, so `promisify(setTimeout)` still works.
- **`releaseStrykerCoverage(global)`** rebuilds Stryker's `mutantCoverage` (`static` and `perTest`) so that no record belongs to the file's VM realm. `inThisRealm` copies a record only if its prototype isn't this realm's `Object.prototype`. It does nothing when no Stryker namespace exists.
- **`isRegistry`** and **`isRecord`** are type guards.

## Relationships
- `tests/unit/support/test-environment.test.ts` is the unit test for this module.

## Notes
- The observer registry is keyed with `Symbol.for`, so a second copy of the module loaded through jest's registry reuses the first copy's patch instead of stacking another.
- The file's doc comments point to `docs/build/mutation-testing.md` (anchors `one-process-per-dry-run` and `collect-after-each-file`) for the rationale.
- `PerformanceObserver.prototype` is shared by all test files, because `perf_hooks` is a core module. The timer globals, by contrast, are per-file. The registry holds one slot, which is enough because a process runs one file at a time.
- `previousObservers` is restored at teardown, so an environment built inside a test file hands the slot back to that file.
- Jest's `process` is a copy with its own empty listener list, so the environment forwards warnings itself.
- Stryker's namespace name comes from the `__strykerGlobalNamespace__` global and defaults to `__stryker__`.
- The GC step needs `--expose-gc`, which only the mutation runs set, so normal runs pay nothing.
- Types are taken from `ConstructorParameters<typeof NodeEnvironment>` because `@jest/environment` is not a declared dependency. The timer wrappers need casts because `typeof setTimeout` is an overload set.
