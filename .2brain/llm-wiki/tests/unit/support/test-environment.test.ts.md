---
source: tests/unit/support/test-environment.test.ts
source_sha256: 7952d10e6742a1ea7b8ebb560fbebf3af9b07ca45e0184b8fbd1602b27dda32d
context_sha256: d051bcd556783a9117a8a212a5eb99f8c6f86e72b776093e985d4897c28f3bb3
generated_at: 2026-12-14T14:20:01.282561+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/support/test-environment.test.ts

## Purpose
Unit tests for the custom jest environment in `tests/support/test-environment.ts`. Its central promise is that nothing a test file registered (timers, intervals, performance observers) keeps running after the file ends, because a live callback would pin the file's whole VM context in memory. Each case builds a real environment, starts something through it, tears it down, and checks the callback never fires again. Further cases cover Stryker coverage records leaving the file's realm and a GC run at teardown.

## Key elements
- `createEnvironment()` — builds a real `TestEnvironment` from stubbed constructor arguments (only the config `jest-environment-node` reads), calls `setup()`, and returns it.
- `settle(ms = SETTLE_MS)` — waits on the real clock, not the environment's, so the wait itself is never swept. `SETTLE_MS` is 40.
- `EnvironmentArguments` — type alias for the environment constructor's two parameters, used to type the stubs.
- Test cases in `describe('TestEnvironment')`:
  - An uncleared `setInterval` stops ticking after teardown.
  - A pending `setTimeout` is cancelled at teardown.
  - The file's own timers still work during the file's life: arguments are passed and `clearTimeout` is honoured.
  - `promisify(setTimeout)` still resolves to its value.
  - A `PerformanceObserver` is disconnected at teardown, so marks made afterwards are not seen.
  - Stryker's `mutantCoverage` records created via `runInNewContext` are moved into this realm at teardown: values equal, a different object, and prototypes are `Object.prototype`.
  - A coverage record already in this realm is kept as the same object, and a renamed namespace set via `__strykerGlobalNamespace__` is honoured.
  - `globalThis.gc` is called exactly once at teardown when present.

## Relationships
- `tests/support/test-environment.ts` — the subject under test, imported as `@tests/test-environment` and instantiated directly.
- `tests/support/stub.ts` — provides `asStub`, used to build partial config and context objects typed as the environment's constructor arguments.

## Notes
- The tests use real timers and short real waits, so they rely on timing: an interval at 1 ms, a timeout at half of `SETTLE_MS`.
- The GC test temporarily replaces `globalThis.gc` with a `jest.fn()` and restores it afterwards, so it does not need `--expose-gc`.
- The performance observer test observes `performance.mark` entries on this realm's `performance`, not the environment's global.
