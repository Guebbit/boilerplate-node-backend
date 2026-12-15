---
source: tests/unit/scenarios/demo-clock.test.ts
source_sha256: 33c44d6179d3c3524ce4a72c388d719d61abd61ebc9aef2211088623cef5b272
context_sha256: 5f214228ece847ef3c905ce831339dd806f335c0bab94d1c9104452305c44696
generated_at: 2026-12-14T14:02:37.999081+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/demo-clock.test.ts

## Purpose
Unit tests for the demo profile's clock, as provided by `installDemoClock`. They check that the clock moves `Date` forward on request, refuses invalid (backward or non-finite) jumps, returns to real time on reset, and leaves real timers on wall time.

## Key elements
- `HOUR_MS` — one hour in ms (`3_600_000`). Large enough to tell a clock jump from real-time drift.
- `DRIFT_MS` — 2000 ms of slack for real time that passes between two reads.
- `beforeEach` / `afterEach` — install a fresh clock with `installDemoClock()` and call `clock.uninstall()` after each test.
- Test cases:
  - Starts on real time: `offsetMs()` is under `DRIFT_MS`.
  - `advance(HOUR_MS)` moves `Date.now()` forward by at least an hour, and by less than an hour plus drift. `offsetMs()` reflects the jump.
  - `advance` also moves `new Date()`, not only `Date.now()`.
  - Advances accumulate: two one-hour jumps give an offset of about two hours.
  - `advance` throws `RangeError` for `-1`, `NaN` and `Infinity`, and the offset stays near zero.
  - `reset()` returns the offset to near zero.
  - Real timers are untouched: after an advance, a 30 ms `setTimeout` still takes at least 20 ms of `performance.now()` time.

## Relationships
- Imports `installDemoClock` from `@scenarios/support/demo-clock` (`scenarios/support/demo-clock.ts`) and tests its returned handle: `advance`, `reset`, `offsetMs` and `uninstall`.

## Notes
- Assertions use tolerances (`DRIFT_MS`) rather than exact values, since real time keeps passing between reads.
- The `new Date().getTime()` test deliberately disables the `unicorn/prefer-date-now` ESLint rule. It needs to exercise the `Date` constructor, which `Date.now()` does not measure.
- `uninstall()` runs in `afterEach` so the patched `Date` doesn't leak between tests.
