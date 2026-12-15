---
source: tests/support/clock.ts
source_sha256: 866baf46857cfa9e79eacb60dbb211a035418a1fd37e46723b7e3cb34b743ab4
context_sha256: 13ec44dd0b2a5458f71473911f352a1a1ce7c5555e6896338755734add27af51
generated_at: 2026-12-14T13:24:02.452420+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/clock.ts

## Purpose
Provides a controlled wall clock for tests that also talk to a real Mongo. It moves only `Date`, so tests can freeze and advance time without freezing the driver's own timers (heartbeats, socket timeouts, server selection). Faking those timers would hang the database round trip. Moving `Date` alone is enough because the rules under test read the clock in JavaScript (`Date.now()`, `new Date()`), not from the server.

## Key elements
- `REAL_TIMERS` (internal): the list of primitives passed to jest's `doNotFake`. It holds `setTimeout`, `clearTimeout`, `setInterval`, `clearInterval`, `setImmediate`, `clearImmediate`, `nextTick`, `hrtime`, `performance` and `queueMicrotask`. In other words, everything jest's modern fake timers would replace except `Date`.
- `freezeDate(at = Date.now())`: calls `jest.useFakeTimers({ doNotFake: [...REAL_TIMERS] })` and then `setSystemTime(at)`. `at` can be a number or a `Date`. `Date.now()` returns that instant until the clock is moved again.
- `advanceDate(ms)`: calls `jest.setSystemTime(Date.now() + ms)`. It moves the frozen clock forward without waiting and without firing any scheduled timers.

## Relationships
The neighbors listed are all test files, and they use this helper to control time in their scenarios:
- Account module integration tests: `auth-events`, `email-change-door`, `jwt`, `oauth-links`, `session-family`, `session-modes`.
- API keys integration tests: `activity` and `outcomes`.
- Cross-module tests: `an-accounts-whole-security-life`, `persistence/revision` and `security-events`.

## Notes
- Pair `freezeDate` with `jest.useRealTimers()` in an `afterEach` or a `finally`. The file itself never restores real timers.
- `advanceDate` is meant for a clock already frozen by `freezeDate`. It does not run timers, so time-based callbacks never fire.
- Code that reads server time (for example Mongo-side time) is not affected by this clock.
