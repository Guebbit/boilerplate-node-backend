---
source: tests/support/clock.ts
source_sha256: 866baf46857cfa9e79eacb60dbb211a035418a1fd37e46723b7e3cb34b743ab4
context_sha256: 40edd5db1a65d8952fcabbf17c700d0492e7029fd70b4d018298b29eec865465
generated_at: 2026-12-29T06:42:43.525784+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/clock.ts

## Purpose
A test helper that gives jest tests a controllable wall clock while still talking to a real Mongo. It fakes only `Date`. The MongoDB driver relies on its own timers (heartbeats, socket timeouts, server selection), and faking those would freeze them and hang the round trip. Moving `Date` alone is enough because the rules under test read the time in JavaScript (`Date.now()`, `new Date()`). They don't ask the server for it.

## Key elements
- `freezeDate(at = Date.now())` calls `jest.useFakeTimers` with `doNotFake` set to every timer primitive, then `setSystemTime(at)`. `Date.now()` then stays fixed at `at`, and all real timers keep running. `at` can be a number or a `Date`.
- `advanceDate(ms)` calls `jest.setSystemTime(Date.now() + ms)`. It moves a frozen clock forward without waiting and without firing any scheduled timers.
- `REAL_TIMERS` is an internal list of the primitives kept real: `setTimeout`, `clearTimeout`, `setInterval`, `clearInterval`, `setImmediate`, `clearImmediate`, `nextTick`, `hrtime`, `performance` and `queueMicrotask`.

## Relationships
The graph neighbors are tests in the account module (contract and integration tests such as `email-change-ttl`, `reap-unverified`, `session-family`, `jwt` and `reauth`) and in the api-keys contract tests. They sit on the consumer side of this file and use its helpers to control time in time-dependent rules. The file has no imports of its own and uses the global `jest`.

## Notes
- Callers must restore the real clock themselves with `jest.useRealTimers()`, for example in an `afterEach` or a `finally`. The file provides no teardown.
- `advanceDate` is meant to follow `freezeDate`. It reads `Date.now()` from the current fake clock, so it advances relative to the frozen time.
- Because no timers fire when the clock moves, code that depends on `setTimeout` or `setInterval` callbacks won't see time pass. Only code that reads `Date` will.
- Rules that depend on the server's own clock aren't affected by these helpers.
