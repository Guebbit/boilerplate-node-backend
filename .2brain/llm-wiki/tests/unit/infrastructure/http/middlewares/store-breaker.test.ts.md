---
source: tests/unit/infrastructure/http/middlewares/store-breaker.test.ts
source_sha256: 5ff51c1caf89c0044d01ef20248901e26132220f8aaa9169d1127118cac2aa6f
context_sha256: 33e419ad5ac77c90a8635f1970584cdc9f1b0cf0f7ef4f6e38ecdf57baca1a50
generated_at: 2026-12-14T09:07:17.267149+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/store-breaker.test.ts

## Purpose
Unit tests for `createBreaker`, the circuit breaker placed in front of the limits Redis. The clock is injected, so tests move a number forward instead of waiting out the 30-second window.

## Key elements
- `breakerWithClock()` — local helper. Builds a breaker with a 30 000 ms window and a manually controlled clock (starting at `1_000_000`). It returns `{ breaker, advance(ms) }`.
- `describe('createBreaker')` — covers the breaker's state machine through `admit()`, `failed()` and `succeeded()`:
  - **Closed:** every call is admitted.
  - **After a failure:** all calls are refused for the full window. At 29 999 ms the breaker is still refusing.
  - **After the window passes (30 000 ms):** exactly one probe is admitted, and further calls are refused.
  - **Successful probe:** `succeeded()` closes the breaker, so calls are admitted again.
  - **Failed probe:** the breaker re-opens for a full new window. It refuses at +29 999 ms and admits at +30 000 ms.
  - **Return value of `failed()`:** `true` only when it opens the breaker. Repeated failures return `false`, and so does a failed probe. It returns `true` again after the breaker has closed.

## Relationships
- Tests `createBreaker` from `src/infrastructure/http/middlewares/store-breaker.ts` (imported via the `@infrastructure/...` alias). It uses the breaker's `(windowMs, now)` signature and the `admit`, `failed` and `succeeded` methods.

## Notes
- The window boundary is exact: refusal holds at 29 999 ms and a probe is allowed at 30 000 ms.
- `failed()`'s boolean return signals "this call opened the breaker", so a caller can report the opening once.
- The tests use globals (`describe`, `it`, `expect`) with no explicit test-framework import.
