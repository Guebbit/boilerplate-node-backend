---
source: tests/unit/infrastructure/http/middlewares/store-breaker.test.ts
source_sha256: 5ff51c1caf89c0044d01ef20248901e26132220f8aaa9169d1127118cac2aa6f
context_sha256: 33e419ad5ac77c90a8635f1970584cdc9f1b0cf0f7ef4f6e38ecdf57baca1a50
generated_at: 2026-12-14T13:50:22.132575+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/store-breaker.test.ts

## Purpose
Unit tests for `createBreaker`, the circuit breaker placed in front of the limits Redis. The clock is injected, so no test waits out the 30 s window. Each test advances a fake time value by hand.

## Key elements
- `breakerWithClock()`: test helper. It builds `createBreaker(30_000, () => time)` with a starting time of `1_000_000`. It returns `{ breaker, advance(ms) }`, and `advance` moves the fake clock forward.
- `describe('createBreaker')`: contains eight cases covering the breaker's state machine through `admit()`, `failed()` and `succeeded()`:
  - **Closed:** every call is admitted.
  - **Open:** after `failed()`, all calls are refused until the full window passes. 29,999 ms later it still refuses.
  - **Half-open:** once 30,000 ms have passed, exactly one probe is admitted. The next calls get `[true, false, false]`.
  - **Probe succeeds:** `succeeded()` closes the breaker and calls are admitted again.
  - **Probe fails:** the breaker re-opens for a full window. It refuses at +29,999 ms and admits again at +30,000 ms.
  - **Return value of `failed()`:** it returns `true` only when it opens the breaker. A second failure while open returns `false`. A failed probe returns `false`. A failure after the breaker has closed returns `true` again.

## Relationships
- Tests `createBreaker` from `src/infrastructure/http/middlewares/store-breaker.ts`, imported through the `@infrastructure/http/middlewares/store-breaker` alias. It exercises the factory's `(windowMs, clock)` signature and the `admit`, `failed` and `succeeded` methods.

## Notes
- The window boundary is exact. At 29,999 ms the breaker is still open, and at 30,000 ms it allows a probe.
- `failed()` is meant to be used as an "opening" signal. Its boolean return reports only the transition into open, not every failure.
