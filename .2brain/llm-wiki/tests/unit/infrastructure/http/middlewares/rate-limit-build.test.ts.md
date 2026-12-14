---
source: tests/unit/infrastructure/http/middlewares/rate-limit-build.test.ts
source_sha256: c84f0b63b055189a161176d843616289bbbfc38b0ddeddc641049433987da5df
context_sha256: 005933a58d4266c329592c1445fb9e635edf081fc81bdadc003933328bf5d9e8
generated_at: 2026-12-14T09:06:03.803327+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/rate-limit-build.test.ts

## Purpose
Unit tests for `buildRateLimiter` and `chargeBudget`, which turn a declared `RateLimitBudget` into a working Express limiter. The tests run the built middleware with hand-made request and response stubs against the in-process store (the suite blanks the `limits` Redis URL). The refusal's body and audit behavior are covered separately in `rate-limit.test.ts`.

## Key elements
- `budgetOf(limit, overrides)`: builds a `RateLimitBudget` with a unique namespace and environment variable per call, and sets that variable to `limit` through `setEnvironment`. Defaults are a 60 s window, `keyedBy: 'address'`, `audited: false`. This keeps cases from sharing counters.
- `hit(limiter, extra, statusCode)`: sends one request through a limiter and returns an `Outcome` (`passed`, `status`, `headers`, `request`, `response`). The response stub records headers, captures `on`/`once` listeners and detects refusal through `status()`. For a passed request it fires the `finish` listeners, then waits a `setImmediate` tick.
- `passes(...)`: shorthand that returns only `hit(...).passed`.
- `waitOf(budget, key)` and `fits(budget, key)`: helpers over `chargeBudget` that return `retryAfterSeconds` and `allowed`.
- `afterEach` calls `resetEnvironment()`.
- Test groups, all under `buildRateLimiter`:
  - **the limit**: the limiter allows `limit` requests, then answers 429. It sends draft-11 `RateLimit` and `RateLimit-Policy` headers and no `X-RateLimit-*` headers. Headers never expose a partition key or the caller's address. Stacked budgets accumulate in the policy header, and a skipped request adds no headers. A refusal lists its own budget once and sets `Retry-After` to at least 1.
  - **the window**: a numeric `windowMs` is used as given, and `'shared'` takes `rateLimitConfig().NODE_RATE_LIMIT_WINDOW_MS`.
  - **skipSuccessfulRequests**: successes are refunded when it is on, failures (a 401) stay spent, and the default spends the budget on success.
  - **optional hooks**: `keyGenerator`, the default address bucketing, `requestWasSuccessful`, `requestPropertyName` (read back with `rateLimitInfoOf`) and `skip`.
  - **escalation**: uses fake timers (`setImmediate` and `nextTick` left real) to check that the lockout window doubles for a key that hits the cap again. The visible content ends partway through this group.

## Relationships
- `src/infrastructure/http/middlewares/rate-limit.ts`: the module under test, supplying `buildRateLimiter`, `chargeBudget` and `rateLimitInfoOf`.
- `src/infrastructure/http/config.ts`: `rateLimitConfig()` supplies the shared window value that the `'shared'` window test compares against.
- `src/types/rate-limit-budget.ts` / `src/types/index.ts`: the `RateLimitBudget` type is imported from `@types`.
- `tests/support/stub.ts`: `asStub` casts the partial request and response doubles to `Request` and `Response`.
- `tests/support/environment.ts`: `setEnvironment` and `resetEnvironment` set and clear the per-budget limit variables.
- `src/infrastructure/adapters/logger.ts`: imported as `logger`. Its use is not visible in the portion shown.

## Notes
- The response stub's `append` joins repeated header values with `", "`, mimicking Express, which is what the stacked-budget test relies on.
- The stacked-budget test pushes the same request and response through a second limiter, as `app.use` chaining would.
- Each budget gets its own namespace and environment variable, so test order doesn't matter.
