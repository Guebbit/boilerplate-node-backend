---
source: tests/support/test-environment.ts
source_sha256: c24d702036335b7c75eb19390e32d14922cd6c7fd649ddb0941224fff5f03958
context_sha256: 4aa0744c50177a1ce93021910bcf99081aa5425444e576af552d8a8a0d410a28
generated_at: 2026-12-29T06:46:29.352639+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/test-environment.ts

## Purpose
The Jest environment that every suite runs in. It extends `jest-environment-node` and guarantees that a finished test file can be garbage-collected. A live callback keeps its whole VM context alive (app, models, loaded modules), which retains 35–80 MB per file. The main culprits are `express-rate-limit`'s MemoryStore intervals and prom-client's GC `PerformanceObserver`. Jest workers hide this by recycling, but Stryker's `runInBand` dry run grew until the heap limit killed it.

## Key elements
- **`TestEnvironment`** (default export) extends `NodeEnvironment`.
  - The constructor replaces `setTimeout`, `setInterval`, `clearTimeout` and `clearInterval` on the file's globals with tracking wrappers.
  - `setup()` points the process-wide observer registry at this file's observer set and registers a `'warning'` forwarder on the host `process`.
  - `teardown()` removes the warning forwarder and clears the timers still pending. The visible part of the file ends partway through this method. The doc comment says teardown also handles performance observers and Stryker coverage records, then lets `jest-environment-node` release the context. It then runs garbage collection when `--expose-gc` provides `gc`.
- **`tracked(start, pending, oneShot)`** wraps a timer starter and records each timer in a `Set`. One-shot timers remove themselves when they fire.
- **`untracking(cancel, pending)`** wraps a canceller so cleared timers leave the set. Numeric or string ids are ignored, because only `Timeout` objects are tracked.
- **`withOwnProperties`** copies the original function's own properties onto the wrapper. This keeps `util.promisify.custom`, so `promisify(setTimeout)` still works.
- **`installObserverRegistry()` / `observerRegistry`** patch `PerformanceObserver.prototype.observe` once per process. The patch records each observer into `registry.current`, and teardown disconnects them. The registry is stored on the prototype under `Symbol.for('tests/support/test-environment#observers')`, so a second copy of the module reuses the first patch. `isRegistry` is the type guard for that lookup.
- **`releaseStrykerCoverage(global)`** replaces Stryker's `mutantCoverage` (`static` and `perTest`) with records created in this module's realm. Objects made inside the file's VM context would otherwise keep that context alive (~420 MB). It reads the namespace name from `__strykerGlobalNamespace__` and defaults to `__stryker__`. It does nothing when there is no namespace. Helpers: `isRecord` and `inThisRealm`.
- **`forwardWarning`** re-emits host-process `'warning'` events on the file's `process`. Jest's `process` is a copy with its own empty listener list, so it hears none of them.

## Relationships
- `tests/unit/support/test-environment.test.ts` is the unit test for this module.
- The `@see` links point to `docs/build/mutation-testing.md` (sections `one-process-per-dry-run` and `collect-after-each-file`).
- The file depends on `jest-environment-node` and `node:perf_hooks`.

## Notes
- A process runs one test file at a time, so a single registry slot is enough. `setup()` saves the previous slot in `previousObservers`. Teardown restores it, so an environment built inside a test file hands the slot back to that file.
- `PerformanceObserver.prototype` is shared by every test file, because `perf_hooks` is a core module. The timer globals are per-file copies. The `observe` patch only records, and teardown does the disconnecting.
- The timer wrappers need casts to `typeof setTimeout` and `typeof setInterval`, because those are overload sets. The runtime contract (same arguments in, same `Timeout` out) is preserved.
- The explicit garbage collection only happens when Node runs with `--expose-gc`. Only the mutation runs set that flag, so normal runs pay nothing.
- The `EnvironmentArguments` types are derived from `NodeEnvironment`'s constructor, because `@jest/environment` is not a declared dependency of this repo.
