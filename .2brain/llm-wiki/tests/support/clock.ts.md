---
source: tests/support/clock.ts
source_sha256: 866baf46857cfa9e79eacb60dbb211a035418a1fd37e46723b7e3cb34b743ab4
context_sha256: f2d76d1f016c249259f7913be6f793b9a87e8f3d9e5ae158511d58eae91653e0
generated_at: 2026-12-14T08:45:50.629993+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/clock.ts

## Purpose
Test helper that gives jest tests a controlled wall clock when they also talk to a real Mongo. It moves only `Date`, leaving every timer primitive real, because the Mongo driver's own timers (heartbeats, socket timeouts, server selection) would freeze and hang the round trip if they were faked.

## Key elements
- `freezeDate(at = Date.now())`: calls `jest.useFakeTimers({ doNotFake: [...REAL_TIMERS] })` and then `setSystemTime(at)`. `Date.now()` and `new Date()` return `at` until the clock is moved again. `at` can be a number or a `Date`.
- `advanceDate(ms)`: moves a clock frozen by `freezeDate` forward by `ms`. It calls `jest.setSystemTime(Date.now() + ms)`, so it neither waits nor fires scheduled timers.
- `REAL_TIMERS` (internal, not exported): the list of primitives excluded from faking: `setTimeout`, `clearTimeout`, `setInterval`, `clearInterval`, `setImmediate`, `clearImmediate`, `nextTick`, `hrtime`, `performance` and `queueMicrotask`.

## Relationships
- Used by `tests/integration/persistence/revision.test.ts` and `tests/unit/kernel/authorizations.test.ts`, which are its graph neighbors. They presumably use it to control time in time-dependent rules.
- It depends on the global `jest` object and has no imports.

## Notes
- Only rules that read the clock in JavaScript (`Date.now()`, `new Date()`) are covered. Anything that asks the server for its time is not affected.
- Callers must restore real timers themselves, with `jest.useRealTimers()` in an `afterEach` or a `finally`. The helper provides no reset.
- `advanceDate` assumes the clock is already frozen. It is meant to be paired with `freezeDate`.
