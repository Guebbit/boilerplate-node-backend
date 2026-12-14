---
source: tests/unit/scenarios/demo-clock.test.ts
source_sha256: 33c44d6179d3c3524ce4a72c388d719d61abd61ebc9aef2211088623cef5b272
context_sha256: 5f214228ece847ef3c905ce831339dd806f335c0bab94d1c9104452305c44696
generated_at: 2026-12-14T09:17:36.116629+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/demo-clock.test.ts

## Purpose
Unit tests for the demo profile's clock, as installed by `installDemoClock()`. They check that `Date` can be moved forward on request, that backward or invalid jumps are rejected, that reset restores real time, and that real timers are unaffected.

## Key elements
- `HOUR_MS` (3,600,000): the jump size used in tests. It is large enough to tell apart from real-time drift.
- `DRIFT_MS` (2000): tolerance for real time elapsing between two reads.
- `beforeEach` / `afterEach`: install a fresh clock and call `clock.uninstall()` after each test.
- Test cases:
  - **Starts on real time:** `offsetMs()` is under `DRIFT_MS`.
  - **`advance` moves `Date.now()`:** the shift is at least `HOUR_MS` and under `HOUR_MS + DRIFT_MS`, and `offsetMs()` reflects it.
  - **`advance` moves `new Date()`:** the `Date` constructor shifts too, not only `Date.now()`.
  - **Accumulation:** two `advance(HOUR_MS)` calls add up to about 2 hours of offset.
  - **Invalid input:** `advance` with `-1`, `NaN` or `Infinity` throws `RangeError` (via `it.each`) and leaves the offset near zero.
  - **`reset()`:** returns the offset to near zero.
  - **Real timers:** after an advance, a 30 ms `setTimeout` still takes at least 20 ms of `performance.now()` time.

## Relationships
- Imports `installDemoClock` from `@scenarios/support/demo-clock` (`scenarios/support/demo-clock.ts`), the only module under test. The tests rely on the returned handle exposing `advance(ms)`, `offsetMs()`, `reset()` and `uninstall()`.

## Notes
- Assertions use `DRIFT_MS` slack because real time keeps passing between reads.
- The `new Date().getTime()` lines carry `eslint-disable unicorn/prefer-date-now` on purpose. The test targets the `Date` constructor, which `Date.now()` would not exercise.
- The clock must be uninstalled after every test, or the patched `Date` would leak into other tests.
