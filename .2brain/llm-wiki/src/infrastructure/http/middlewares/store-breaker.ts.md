---
source: src/infrastructure/http/middlewares/store-breaker.ts
source_sha256: 4167bd2cfee8268a99d1510d2dcc025cf295f78cddfe6d3a11c92e739d51830c
context_sha256: 7f5bfaf70a19fd8dff94a084dc66ec29e25b042f71b93215680a1f39d868bc60
generated_at: 2026-12-14T07:52:59.267398+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/store-breaker.ts

## Purpose

A hand-rolled circuit breaker for the single shared Redis behind all rate-limit budgets. Without it, a dead Redis makes every request wait the full connect timeout (1 s) before the store error, on every budget, for the whole outage. It is written by hand because breaker libraries wrap a function call, while `express-rate-limit`'s `Store` is a four-method interface that needs one state shared across all of its methods. Background is in `docs/understand/security.md#when-the-limits-redis-is-down`.

## Key elements

- `Breaker` (interface): the state machine, driven by whoever calls Redis.
  - `admit()`: whether this call may try Redis. Closed always returns `true`. Open returns `false` until the window passes. After that, exactly one caller gets `true` (the probe) and the rest get `false` until the probe reports back.
  - `succeeded()`: the Redis call worked, so close the breaker.
  - `failed()`: the Redis call (or the probe) failed, so open the breaker for a full window. It returns `true` only when this call moved the breaker from closed to open. A failed probe or a second failure inside the window returns `false`.
- `createBreaker(windowMs, now = Date.now)`: builds one breaker. `windowMs` is how long it stays open before one probe is allowed. `now` is an injectable clock so tests don't wait out the window.

## Relationships

- Neighbor `rate-limit-store.ts` is the likely consumer: the module doc describes the breaker as guarding the `express-rate-limit` `Store` methods. This file does not import it.
- `tests/unit/infrastructure/http/middlewares/store-breaker.test.ts` is the unit test for this file. The injectable `now` clock exists so tests can control time.

## Notes

- State is two closure variables. `openUntil` is `0` when closed, otherwise the timestamp when the window ends. `probing` is `true` while the single probe is in flight.
- `failed()` always resets `probing` to `false` and restarts the full window from the current time.
- `succeeded()` clears both variables.
- The `true`/`false` return from `failed()` lets a caller act only on the closed-to-open transition, for example to log it once. The file itself does no logging.
- The probe slot is held until the caller reports `succeeded()` or `failed()`. A caller that is admitted and reports neither leaves `probing` set, so every later `admit()` returns `false`.
