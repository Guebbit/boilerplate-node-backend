---
source: tests/support/test-environment.ts
source_sha256: c24d702036335b7c75eb19390e32d14922cd6c7fd649ddb0941224fff5f03958
context_sha256: 4aa0744c50177a1ce93021910bcf99081aa5425444e576af552d8a8a0d410a28
generated_at: 2026-12-24T23:39:34.352819+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/test-environment.ts

## Purpose
The custom jest environment every suite runs in. It extends `jest-environment-node` and ensures a finished test file can be garbage-collected. Live callbacks (timers, performance observers) belong to the file's VM context and keep the whole context alive, which retains 35–80 MB per file. Jest workers hide this by recycling, but Stryker's in-band dry run grew until the heap limit killed it. The environment also forwards Node `'warning'` events into the file's `process`.

## Key elements
- **`TestEnvironment`** (default export): subclass of `NodeEnvironment`.
  - The constructor replaces `setTimeout`, `setInterval`, `clearTimeout` and `clearInterval` on the file's global with tracking wrappers. These run before any module in the file loads.
  - `setup()` points the process-wide observer registry at this file's observer set, saves the previous slot, and adds a `process.on('warning')` listener.
  - `teardown()` removes the warning listener and clears the timers the file left pending. It also moves Stryker's coverage records out of the file's realm, lets the base class release the context, and runs `gc` when `--expose-gc` is set. The visible source cuts off partway through `teardown()`, so the rest of it is not documented here.
- **`tracked(start, pending, oneShot)`**: wraps a timer starter and records each timer in `pending`. One-shot timers remove themselves when they fire.
- **`untracking(cancel, pending)`**: wraps a canceller so a canceled `Timeout` object leaves the set. Numeric or string ids are never in the set.
- **`withOwnProperties`**: copies the original function's own properties onto the wrapper. This keeps `util.promisify.custom` working for `promisify(setTimeout)`.
- **`installObserverRegistry()` / `observerRegistry`**: patches `PerformanceObserver.prototype.observe` once per process so each observer is recorded into `registry.current`. The registry is stored on the prototype under `Symbol.for('tests/support/test-environment#observers')`, and `isRegistry` detects an existing one.
- **`releaseStrykerCoverage(global)`**: rebuilds Stryker's `mutantCoverage` (`{ static, perTest }`) so none of its objects belong to the file's VM context. `inThisRealm` copies a record only if its prototype isn't this realm's `Object.prototype`. It reads the namespace name from `__strykerGlobalNamespace__`, defaulting to `__stryker__`, and does nothing when no namespace exists.
- **`isRecord`**: a type guard for non-null objects.

## Relationships
- `tests/unit/support/test-environment.test.ts` is the unit test for this module. The registry key is global-symbol based so that a second copy of this module, loaded through jest's registry in a test, finds the first copy's patch instead of stacking another.

## Notes
- The observer patch lives on the shared `perf_hooks` prototype, because core modules are shared across test files. Timer globals are per-file. One registry slot suffices because a process runs one file at a time.
- `previousObservers` is restored at teardown, so an environment built inside a test file hands the slot back to that file.
- Jest's `process` is a copy with its own empty listener list, so the host process's warnings never reach it without `forwardWarning`.
- `--expose-gc` is passed only for mutation runs, so normal runs pay no collection cost.
- Environment constructor argument types are derived from `ConstructorParameters<typeof NodeEnvironment>`, because `@jest/environment` is not a declared dependency.
- The timer overrides use one cast per assignment. The wrappers take a widened `StartTimer` shape, while `typeof setTimeout` is an overload set.
- The source's `@see` references point to `docs/build/mutation-testing.md` for background on the one-process-per-dry-run and collect-after-each-file behavior.
