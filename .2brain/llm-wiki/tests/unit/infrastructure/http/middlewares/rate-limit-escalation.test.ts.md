---
source: tests/unit/infrastructure/http/middlewares/rate-limit-escalation.test.ts
source_sha256: a6461cf1c50678c1c85f4921a5c077cd3bb1b74443156825268821c9ca0d4f48
context_sha256: 4ee9ada0b4a968072989963100a1b4c3e648c295628130b6740909324c6a046a
generated_at: 2026-12-14T09:06:10.519979+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/rate-limit-escalation.test.ts

## Purpose
Unit tests for the escalation behavior of `rateLimitStore`. After a key exceeds its cap, each repeated lockout lasts twice as long as the previous one, up to a ceiling. A key that stays quiet is forgotten. The tests use the in-process store (the suite blanks the `limits` Redis URL) and Jest fake timers, because the behavior under test is duration.

## Key elements
- `WINDOW_MS` — the 1-second base window. With a cap of 2 and 3 doublings, lockouts are 1s, 2s, 4s and 8s.
- `freshStore()` — builds `rateLimitStore('test-escalation', { limit: 2, doublings: 3 })` and calls `init` with `windowMs: WINDOW_MS`.
- `refused(store, key)` — counts one hit via `increment` and returns whether `totalHits > 2`.
- `tripCap(store, key)` — spends the cap with three hits and asserts the third is refused.
- `beforeEach`/`afterEach` — switch to fake timers and back to real ones.
- Test cases under `describe('an escalating store')`:
  - Refuses past the cap and lifts exactly when the base window ends.
  - Doubles each lockout (1s, 2s, 4s, 8s, then 8s again) without resets in between.
  - Lengthens the lockout across consecutive trips.
  - Forgets a key after it has been quiet longer than the strike memory (16s = base × 2^(doublings+1)).
  - Keeps keys independent.
  - `decrement` un-counts at the level the hit was counted at, both at the base level and at the escalated level once a strike exists.
  - `resetKey` clears all levels and the strike count together.

## Relationships
- `src/infrastructure/http/middlewares/rate-limit-store.ts` — the module under test. Only its `rateLimitStore` factory is used, through the `Store` interface (`init`, `increment`, `decrement`, `resetKey`).
- `tests/support/stub.ts` — supplies `asStub`, which casts a partial `{ windowMs }` object to the type of `init`'s options argument.
- `tests/unit/infrastructure/http/uploads.test.ts` — a neighboring unit test in the same HTTP infrastructure area. This file has no direct code interaction with it.

## Notes
- The "ends exactly when its window does" tests exist because `MemoryStore#get` still returns an entry whose window has ended until its sweep runs. That is why the tests advance the clock by `WINDOW_MS - 1` and then by 2 to check the boundary.
- Several tests deliberately do not reset between trips, so strikes accumulate.
- Jest globals (`describe`, `it`, `expect`, `jest`) are used without imports.
