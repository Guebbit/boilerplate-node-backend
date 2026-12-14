---
source: tests/unit/support/test-environment.test.ts
source_sha256: 7952d10e6742a1ea7b8ebb560fbebf3af9b07ca45e0184b8fbd1602b27dda32d
context_sha256: d051bcd556783a9117a8a212a5eb99f8c6f86e72b776093e985d4897c28f3bb3
generated_at: 2026-12-14T09:35:07.732587+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/support/test-environment.test.ts

## Purpose
Unit tests for the custom jest environment in `tests/support/test-environment.ts`. The environment's main promise is that nothing a test file registered (timers, intervals, performance observers) keeps running after the file ends, because a live callback would pin the file's whole VM context in memory. Each case builds a real environment, starts something through it, tears it down, and checks the callback never runs again. Further cases cover Stryker coverage records and garbage collection at teardown.

## Key elements
- `createEnvironment()`: constructs a real `TestEnvironment` with only the config `jest-environment-node` reads (`projectConfig`, `globalConfig`, `testPath`, `docblockPragmas`, `console`), then awaits `setup()`.
- `settle(ms)`: waits on the real clock (default `SETTLE_MS` = 40 ms), so the wait itself is never swept by the environment.
- `EnvironmentArguments`: type alias for the environment constructor's two arguments, used to type the stubbed config.
- Test cases:
  - An uncleared `setInterval` stops ticking after teardown.
  - A pending `setTimeout` is cancelled by teardown.
  - The file's own timers still work during the test: arguments are passed through and `clearTimeout` works.
  - `promisify(setTimeout)` still resolves to its value.
  - A `PerformanceObserver` is disconnected at teardown, so a mark made afterward is not seen.
  - Stryker's `mutantCoverage` records created in another realm (via `runInNewContext`) are replaced by equal copies with `Object.prototype` prototypes, so they leave the finished file's realm.
  - A coverage record already in this realm is kept by identity, and a renamed namespace (`__strykerGlobalNamespace__` set to `__renamed__`) is honoured.
  - Teardown calls `globalThis.gc` exactly once when it is defined.

## Relationships
- `tests/support/test-environment.ts`: the unit under test, imported as `@tests/test-environment`. It is instantiated, set up, and torn down by each case.
- `tests/support/stub.ts`: supplies `asStub`, used to cast partial config objects to the environment constructor's argument types.

## Notes
- The tests use the real clock and short real waits rather than fake timers, so they depend on timing (1 ms timers over a 40 ms window).
- The performance-observer test registers an observer on the real `performance` object of the test process, not the environment's.
- The GC test temporarily replaces `globalThis.gc` with a `jest.fn()` and restores the original afterwards. It does not need `--expose-gc`.
- Stryker's coverage namespace is written onto the environment's global with `Reflect.set`, under `__stryker__` by default.
