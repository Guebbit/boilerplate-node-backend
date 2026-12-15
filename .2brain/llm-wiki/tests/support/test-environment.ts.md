---
source: tests/support/test-environment.ts
generated_at: 2026-12-14T13:33:50.978066+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/test-environment.ts

## Purpose
The jest environment every suite runs in. It extends `jest-environment-node` and makes sure a finished test file can be garbage-collected. Live timers and performance observers belong to the file's VM context, so they keep the whole context alive, which costs 35–80 MB per file. Stryker's coverage objects also pin the context. Jest workers hide the leak by recycling themselves. Stryker's in-band dry run does not, and it eventually hit the heap limit.

## Key elements
- **`TestEnvironment`** (default export): subclass of `NodeEnvironment` with these members:
  - `constructor`: replaces `setTimeout`, `setInterval`, `clearTimeout` and `clearInterval` on the file's global with tracking wrappers.
  - `setup()`: points the process-wide observer registry at this file's `observers` set, saving the previous slot. It also registers a `'warning'` listener on the host `process`.
  - `teardown()`: removes the warning listener and clears the timers the file left pending. Its remaining steps are cut off in the source I was given. Its docblock says it also clears observers, moves Stryker's records out of the file's realm, calls the base teardown, and runs `gc` when `--expose-gc` is set.
  - `forwardWarning`: re-emits host-process `'warning'` events on the file's own `process`.
- **`tracked(start, pending, oneShot)`**: wraps a timer starter and records each timer in `pending`. One-shot timers remove themselves when they fire.
- **`untracking(cancel, pending)`**: wraps a canceller so cleared timers leave the set. Only `Timeout` objects are tracked, so numeric and string ids are ignored.
- **`installObserverRegistry()` / `observerRegistry`**: patches `PerformanceObserver.prototype.observe` once per process so it records each observer into `registry.current`. The registry is stored on the prototype under a `Symbol.for` key (`'tests/support/test-environment#observers'`).
- **`withOwnProperties`**: copies the original function's own properties onto the wrapper. This keeps `util.promisify.custom`, so `promisify(setTimeout)` still works.
- **`releaseStrykerCoverage(global)`**: reads Stryker's namespace from the file's global. The name comes from `__strykerGlobalNamespace__` and defaults to `__stryker__`. It rebuilds `mutantCoverage` (`static` and `perTest`) with records created in this module's realm. It does nothing when no namespace exists.
- **`isRegistry`, `isRecord`, `inThisRealm`**: small type guards and a realm-copy helper.

## Relationships
- `tests/unit/support/test-environment.test.ts` is the unit test for this module. It likely loads the module through jest's registry, which is why the registry key is a global-registry symbol: a second copy of the module finds the first copy's patch instead of stacking another.

## Notes
- The `PerformanceObserver` patch is process-global, because `perf_hooks` is a core module shared by all files. Timer globals are per-file. The registry holds one slot because a process runs one file at a time.
- `previousObservers` is restored at teardown, so an environment constructed inside a test file hands the slot back to that file.
- Jest's `process` is a copy with its own empty listener list. That is why warnings must be forwarded explicitly.
- The `setTimeout` and `setInterval` assignments use casts because the wrappers take a widened `StartTimer` shape, while the real functions are overload sets.
- Forced collection only happens when `gc` is exposed (`--expose-gc`). Per the docs, only the mutation runs set this flag, so normal runs pay nothing.
- The source's `@see` references point to `docs/build/mutation-testing.md` (sections `one-process-per-dry-run` and `collect-after-each-file`).
