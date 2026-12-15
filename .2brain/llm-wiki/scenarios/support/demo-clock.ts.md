---
source: scenarios/support/demo-clock.ts
source_sha256: b93499e89af1b966ff9264620b0a820f529db22088e7ad9775b97b4838b3003c
context_sha256: e6f816a6270029061f22546235c81cebad46194db4b8c4808b2bc672652650a0
generated_at: 2026-12-14T09:52:59.403108+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/support/demo-clock.ts

## Purpose
Provides the demo profile's clock: a `Date`-only fake, built on `@sinonjs/fake-timers`, that "time journeys" can move forward. Only `Date` is faked because the Mongo driver and Node keep their own timers (heartbeats, socket timeouts), and faking those would freeze round trips. It mirrors the choice made by `tests/support/clock.ts` for jest.

## Key elements
- `DemoClock` (interface): the handle a spec uses to control time.
  - `now()` returns the current fake instant as a `Date`.
  - `offsetMs()` returns how far ahead of real time the clock is (0 if unmoved).
  - `advance(ms)` moves the clock forward only. It throws a `RangeError` for negative or non-finite values.
  - `reset()` puts the clock back to real time.
- `installDemoClock()`: installs the fake with `toFake: ['Date']` and `shouldAdvanceTime: true`. It returns a `DemoClock` plus `uninstall()`, which restores the real `Date`.
- `registerDemoClock(clock)`: stores the clock in a module-level slot. Passing `undefined` unregisters it.
- `getDemoClock()`: reads the slot, returning `undefined` if no clock was registered.
- `realNow()` (private): real wall time computed as `performance.timeOrigin + performance.now()`. `performance` is not faked, so this stays accurate.

## Relationships
- `scenarios/run-server.ts`: the only installer. It calls `installDemoClock()` and `registerDemoClock()`. Deployments never install the clock.
- `scenarios/support/demo.ts`: the control surface. It reaches the clock through `getDemoClock()`. If a test mounts the routes directly and no clock is registered, it gets a clean "no clock" answer.
- `tests/unit/scenarios/demo-clock.test.ts`: the unit test for this module. It can use `uninstall` for cleanup and `registerDemoClock(undefined)` to unregister.

## Notes
- The clock only moves forward. The stated reason is that a backward jump could hand the next spec a session that has not started yet.
- `shouldAdvanceTime` keeps the fake ticking at real speed between jumps.
- `advance` and `reset` use `setSystemTime`, which shifts `Date` without firing timers. No timers are faked, so there are none to fire.
- `offsetMs()` is clamped at 0 with `Math.max`.
- `reset()` sets the fake to the real time. The server never calls `uninstall`.
