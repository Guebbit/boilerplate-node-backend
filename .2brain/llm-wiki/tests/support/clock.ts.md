---
source: tests/support/clock.ts
source_sha256: 866baf46857cfa9e79eacb60dbb211a035418a1fd37e46723b7e3cb34b743ab4
context_sha256: 3fb62895893cd372d5eeb040d410d3c007d3c0d80743b3679ba56e3d4b2962f7
generated_at: 2026-12-25T00:50:55.245091+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/clock.ts

## Purpose
A test helper that gives Jest tests a controlled wall clock while they talk to a real Mongo. It fakes only `Date`. The Mongo driver keeps its own timers (heartbeats, socket timeouts, server selection), and faking those would freeze them and hang the round trip. The rules under test read the clock in JavaScript (`Date.now()`, `new Date()`), so moving `Date` is enough.

## Key elements
- `REAL_TIMERS` (internal): the list of primitives that Jest's modern fake timers would normally replace and that must stay real. It holds `setTimeout`, `clearTimeout`, `setInterval`, `clearInterval`, `setImmediate`, `clearImmediate`, `nextTick`, `hrtime`, `performance` and `queueMicrotask`. It is passed as `doNotFake`.
- `freezeDate(at = Date.now())`: calls `jest.useFakeTimers({ doNotFake: [...REAL_TIMERS] })` and then `setSystemTime(at)`. `at` can be a number or a `Date`. `Date.now()` returns that instant until the clock is moved again.
- `advanceDate(ms)`: calls `jest.setSystemTime(Date.now() + ms)` to move a frozen clock forward. It doesn't wait and doesn't fire any scheduled timers.

## Relationships
The graph lists these test files as neighbors, so they are the consumers:
- Account tests: `auth-events`, `email-change-door`, `held-requests`, `jwt`, `oauth-links`, `session-family` and `session-modes` (integration).
- API keys tests: `activity` and `outcomes` (integration).
- Personal tokens tests: `personal-tokens` and `resolver` (integration).

The file has no imports of its own. It relies on the global `jest` object.

## Notes
- Pair `freezeDate` with `jest.useRealTimers()` in an `afterEach` or a `finally`. Nothing in the file restores real timers.
- `advanceDate` assumes `freezeDate` was called first. It does not freeze the clock itself.
- Server-side time is not controlled. Code that asks Mongo for its time instead of reading `Date` in JavaScript will not see the fake clock.
- `advanceDate` never runs timers. Anything that depends on a timer firing must be triggered another way.
