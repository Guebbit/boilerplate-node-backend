---
source: scenarios/support/demo-clock.ts
source_sha256: b93499e89af1b966ff9264620b0a820f529db22088e7ad9775b97b4838b3003c
context_sha256: e6f816a6270029061f22546235c81cebad46194db4b8c4808b2bc672652650a0
generated_at: 2026-12-14T07:04:40.620722+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/support/demo-clock.ts

## Purpose
Provides the demo profile's clock: a `Date`-only fake, built on `@sinonjs/fake-timers`, that time journeys can move forward. Only `Date` is faked because the Mongo driver and Node keep their own timers (heartbeats, socket timeouts), and faking those would freeze round trips. Every rule a journey needs to age reads `Date.now()` or `new Date()`, so moving `Date` is enough.

## Key elements
- `DemoClock` (interface): the handle a spec uses.
  - `now()` returns the current fake instant as a `Date`.
  - `offsetMs()` returns how many ms the clock is ahead of real time (never below 0).
  - `advance(ms)` moves the clock forward. It throws `RangeError` for negative or non-finite values.
  - `reset()` puts the clock back to real time.
- `installDemoClock()`: installs the fake with `toFake: ['Date']` and `shouldAdvanceTime: true`. It returns a `DemoClock` plus `uninstall()`, which restores the real `Date`.
- `registerDemoClock(clock | undefined)`: stores the clock in a module-level slot. Passing `undefined` unregisters it.
- `getDemoClock()`: reads the slot and returns `undefined` if nothing is registered.
- `realNow()` (private): real wall time computed as `performance.timeOrigin + performance.now()`. `performance` is not faked, so it keeps counting real time.

## Relationships
- `scenarios/run-server.ts`: the only installer. It calls `installDemoClock()` and registers the result with `registerDemoClock`. Deployments never install the clock.
- `scenarios/support/demo.ts`: the control surface. It reads the clock through `getDemoClock()`. If a test mounts the routes directly and no clock is registered, it gets a clean "no clock" answer.
- `tests/unit/scenarios/demo-clock.test.ts`: the unit test for this module. `uninstall()` exists for test cleanup.

## Notes
- Time only moves forward, by design. A clock that could go backward would let one spec hand the next a session that has not started yet. `reset()` is the only way back, and it returns to real time.
- `shouldAdvanceTime: true` keeps the fake ticking at real speed between jumps, so code that measures elapsed time does not see a frozen world.
- `advance` and `reset` use `setSystemTime`, which shifts `Date` only and fires no timers. The file comments that there are none to fire.
- `offsetMs()` is computed against the real clock, not tracked as a counter.
- The same Date-only choice is made by `tests/support/clock.ts` for jest, per the module header.
