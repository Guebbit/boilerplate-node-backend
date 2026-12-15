---
source: tests/unit/infrastructure/http/middlewares/rate-limit-escalation.test.ts
source_sha256: a6461cf1c50678c1c85f4921a5c077cd3bb1b74443156825268821c9ca0d4f48
context_sha256: c1d43c39dfefb3533cacab7d399e803a75e13acaead50e6a70069a6c094a15f9
generated_at: 2026-12-14T13:48:55.073479+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/rate-limit-escalation.test.ts

## Purpose
Unit tests for the escalating behavior of `rateLimitStore`. After a key exceeds its cap, each repeated lockout lasts twice as long as the previous one, up to a ceiling, and a key that stays quiet is forgotten. The tests use the in-process store (the suite blanks the `limits` Redis URL) and Jest fake timers, because the behavior being tested is duration.

## Key elements
- `WINDOW_MS` — the base window of 1 second. With `limit: 2` and `doublings: 3`, lockouts run 1s, 2s, 4s, 8s.
- `freshStore()` — builds `rateLimitStore('test-escalation', { limit: 2, doublings: 3 })` and calls `init` with `windowMs: WINDOW_MS`.
- `refused(store, key)` — counts one hit via `increment` and returns whether `totalHits > 2`.
- `tripCap(store, key)` — spends the cap with three hits and asserts the third is refused.
- `beforeEach`/`afterEach` — switch Jest fake timers on and off.
- Test cases, in the `an escalating store` suite:
  - Refusal lifts when the base window ends.
  - Lockouts double across consecutive trips (1s, 2s, 4s, 8s, then 8s again) up to the ceiling.
  - The lockout lengthens across consecutive trips without a reset in between.
  - A key that stays quiet longer than the strike memory (16s) is forgotten, so its next trip is a first one.
  - Keys are isolated from each other.
  - `decrement` un-counts at the level the hit was counted at, both at the base level and at the escalated level once the key has a strike.
  - `resetKey` clears every level and the strike count together.

## Relationships
- Tests `rateLimitStore` from `src/infrastructure/http/middlewares/rate-limit-store.ts` through the `express-rate-limit` `Store` interface (`init`, `increment`, `decrement`, `resetKey`).
- Uses `asStub` from `tests/support/stub.ts` (imported as `@tests/stub`) to pass a partial options object, `{ windowMs }`, to `init`.

## Notes
- `MemoryStore#get` answers an entry whose window has ended until its sweep runs. The "ends exactly when its window does" tests exist for that case. The header comment says so, but the file has no test with that exact name.
- The lockout checks use boundary timing. They advance `lockout - 1` ms and expect a refusal, then advance 2 ms and move on. The doubling loop deliberately does not reset between trips.
- The comment in the quiet-key test gives the strike memory as base × 2^(doublings + 1) = 16s.
