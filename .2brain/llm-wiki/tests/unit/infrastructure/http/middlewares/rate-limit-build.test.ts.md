---
source: tests/unit/infrastructure/http/middlewares/rate-limit-build.test.ts
source_sha256: c84f0b63b055189a161176d843616289bbbfc38b0ddeddc641049433987da5df
context_sha256: 005933a58d4266c329592c1445fb9e635edf081fc81bdadc003933328bf5d9e8
generated_at: 2026-12-14T13:48:48.422094+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/rate-limit-build.test.ts

## Purpose
Unit tests for `buildRateLimiter` and `chargeBudget`, which turn a declared `RateLimitBudget` into a working Express rate-limit middleware. The tests drive the built middleware with hand-made request and response stubs and the in-process store (the suite blanks the `limits` Redis URL). The refusal's body and audit behavior are covered separately in `rate-limit.test.ts`.

## Key elements
- `budgetOf(limit, overrides)`: builds a `RateLimitBudget` with a unique namespace, name and environment variable (`UNIT_BUILD_LIMIT_<n>`) from a module-level `sequence` counter. It sets the env var through `setEnvironment`, so no case shares counters or limits with another. The defaults are a 60,000 ms window, `keyedBy: 'address'` and `audited: false`.
- `Outcome` and `hit(limiter, extra, statusCode)`: send one request through a limiter and return `{ passed, status, headers, request, response }`.
  - The response stub records headers (`setHeader`, `append` joining values with a comma, `getHeader`, `removeHeader`), captures the `status()` code, and collects `on`/`once` listeners.
  - `passed` resolves true when `next` is called and false when `status()` is called, i.e. when the request is refused.
  - A passed request then fires the `finish` listeners so the library settles its skip-successful accounting.
  - `extra` overrides request fields such as `ip` and `path`. The default request has ip `203.0.113.9`, method `GET` and path `/x`.
- `passes`, `waitOf`, `fits`: small helpers. `passes` returns whether a request got through. `waitOf` returns `chargeBudget(...).retryAfterSeconds`, and `fits` returns `chargeBudget(...).allowed`.
- `afterEach(resetEnvironment)`: restores the environment after each case.
- Test groups:
  - **the limit**:
    - `limit` requests pass and the next gets a 429.
    - Draft-11 `ratelimit` and `ratelimit-policy` headers are set (for example `"<ns>";q=5;w=60`), and `x-ratelimit-*` headers are not.
    - Headers never reveal a partition key or the caller's address.
    - Stacked budgets are all listed in `ratelimit-policy`.
    - A skipped request gets no headers.
    - A refusal lists its own entry once and sends `Retry-After` of at least 1.
  - **the window**: a numeric `windowMs` is used as given, and `'shared'` takes `rateLimitConfig().NODE_RATE_LIMIT_WINDOW_MS`.
  - **skipSuccessfulRequests**: successful requests are refunded and failed ones (status 401) stay spent. By default successes are spent.
  - **optional hooks**:
    - `keyGenerator` buckets requests, and the default buckets by address.
    - `requestWasSuccessful` decides what counts as success.
    - `requestPropertyName` stores the limiter info, read back with `rateLimitInfoOf`.
    - `skip` lets a request through uncounted.
  - **escalation**: uses Jest fake timers (leaving `setImmediate` and `nextTick` real). A key that hits the cap again gets a longer lockout, set by `escalation: { doublings }`. The visible part checks that the first lockout is 1 s and that the next one is longer.

## Relationships
- `src/infrastructure/http/middlewares/rate-limit.ts`: the unit under test. It provides `buildRateLimiter`, `chargeBudget` and `rateLimitInfoOf`.
- `src/types/rate-limit-budget.ts`, imported through `@types` (`src/types/index.ts`): provides the `RateLimitBudget` type that `budgetOf` produces.
- `src/infrastructure/http/config.ts`: `rateLimitConfig()` supplies `NODE_RATE_LIMIT_WINDOW_MS` for the `'shared'` window test.
- `src/infrastructure/adapters/logger.ts`: imported as `logger`. The visible part of the file doesn't use it.
- `tests/support/stub.ts` (`asStub`): casts the partial request and response objects.
- `tests/support/environment.ts` (`setEnvironment`, `resetEnvironment`): sets and resets the per-budget limit variables.

## Notes
- Each budget gets its own namespace and env var, so the in-process store never leaks counts between tests.
- The limiter library listens for `finish`/`close` on the response, which is why `hit` fires `finish` listeners for passed requests. `skipSuccessfulRequests` tests depend on this.
- `hit` ends with a `setImmediate` tick so asynchronous limiter work settles before assertions. The escalation tests keep it real for the same reason.
- Refusal detection relies on the limiter calling `response.status`. A refusal that took a different path would show up as a hang rather than `passed: false`.
