---
source: src/infrastructure/http/middlewares/store-breaker.ts
source_sha256: 4167bd2cfee8268a99d1510d2dcc025cf295f78cddfe6d3a11c92e739d51830c
context_sha256: 7f5bfaf70a19fd8dff94a084dc66ec29e25b042f71b93215680a1f39d868bc60
generated_at: 2026-12-14T10:43:48.057840+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/store-breaker.ts

## Purpose
A hand-rolled circuit breaker for the single shared Redis behind every rate-limit budget. Without it, a dead Redis costs every request its full connect timeout (1 s) before the store error, on every budget, for the whole outage. It is written by hand because breaker libraries wrap a function call, whereas `express-rate-limit`'s `Store` is a four-method interface whose breaker state must be shared across all of them. Background is in `docs/understand/security.md#when-the-limits-redis-is-down`.

## Key elements
- `Breaker` (interface): the state machine, driven by whoever calls Redis.
  - `admit()`: whether this call may try Redis. Closed: always `true`. Open: `false` until the window passes. After that, exactly one caller gets `true` (the probe) and the rest get `false` until the probe reports back.
  - `succeeded()`: Redis call worked; closes the breaker.
  - `failed()`: Redis call (or probe) failed; opens the breaker for a full window. Returns `true` only when this call moved it from closed to open. A failed probe or a second failure inside the window returns `false`.
- `createBreaker(windowMs, now = Date.now)`: factory returning a `Breaker`. `windowMs` is how long it stays open before one probe is allowed. `now` is an injectable clock so tests don't wait out the window.

## Relationships
- `rate-limit-store.ts`: the rate-limit store is the intended consumer. The breaker's header comment describes sharing one breaker across the store's four methods. This file does not import it.
- `tests/unit/infrastructure/http/middlewares/store-breaker.test.ts`: unit tests for this file. The injectable `now` clock exists so they can control time.

## Notes
- State is two closure variables: `openUntil` (`0` means closed) and `probing`. A `failed()` call sets `openUntil = now() + windowMs` and clears `probing`. `succeeded()` resets both.
- The probe is claimed in `admit()`. If the probe caller never reports `succeeded()` or `failed()`, `probing` stays `true` and later callers keep getting `false`.
- The `true` return from `failed()` lets the caller act once per outage, for example by logging. The file itself does no logging.
