---
source: tests/support/test-environment.ts
generated_at: 2026-12-14T08:53:11.168103+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/test-environment.ts

## Purpose
The jest environment every suite runs in: `jest-environment-node` plus guarantees that a finished test file can be freed. Live callbacks in a file's VM context keep the whole context alive (app, models, loaded modules), retaining 35–80 MB per file. That was hidden by jest workers' recycling but made Stryker's in-band dry run hit the heap limit. The environment also forwards Node `'warning'` events into the file's `process`.

## Key elements
- **`TestEnvironment` (default export)**: extends `NodeEnvironment`.
  - The constructor replaces the file's `setTimeout`, `setInterval`, `clearTimeout` and `clearInterval` with tracking wrappers backed by a `pending` set.
  - `setup()` points the observer registry at this file's `observers` set and subscribes `forwardWarning` to the host `process`'s `'warning'` event.
  - `teardown()` unsubscribes the warning listener and clears every pending timer. Beyond the visible part of the source, the doc comment says it also moves Stryker's records out of the file, lets the base class release the context, and runs `gc` when `--expose-gc` made it available.
- **`tracked(start, pending, oneShot)`**: wraps a timer starter and records each timer. One-shot timers leave the set when they fire.
- **`untracking(cancel, pending)`**: wraps a canceller so canceled `Timeout` objects stop being tracked. Numeric or string ids are passed through untouched.
- **`withOwnProperties`**: copies the original function's own properties onto the wrapper, notably `util.promisify.custom`, so `promisify(setTimeout)` still works.
- **`installObserverRegistry` / `observerRegistry`**: patch `PerformanceObserver.prototype.observe` once per process so that each observed instance is added to the current registry set.
- **`releaseStrykerCoverage(global)`**: replaces Stryker's `mutantCoverage` (`static` and `perTest` records) with copies made in this module's realm. Objects created inside the file's VM context would otherwise keep that context alive (~420 MB). It does nothing when no Stryker namespace exists. The namespace name comes from `__strykerGlobalNamespace__`, defaulting to `__stryker__`.
- **`inThisRealm`, `isRecord`, `isRegistry`**: small helpers for realm copying and type narrowing.

## Relationships
- `tests/unit/support/test-environment.test.ts` is the unit test for this module.
- It builds on `jest-environment-node` and `node:perf_hooks`.

## Notes
- The observer patch lives on the shared `PerformanceObserver` prototype, because core modules are shared across test files, unlike the per-file timer globals. The registry is keyed by `Symbol.for(...)`, so a second copy of the module (for example one loaded through jest's registry) reuses the existing patch instead of stacking another.
- The registry has a single `current` slot, which assumes one file runs at a time per process. `setup()` saves the previous slot in `previousObservers`, so an environment built inside a test file hands the slot back to that file at teardown.
- Warnings need explicit forwarding because jest's `process` is a copy with its own empty listener list.
- The timer wrappers need a cast to `typeof setTimeout` / `typeof setInterval`, because those types are overload sets. The runtime contract is unchanged.
- GC is only forced in the mutation runs, which pass `--expose-gc`, so normal runs pay nothing.
- Background on the Stryker memory problem is in `docs/build/mutation-testing.md`, which the source references.
