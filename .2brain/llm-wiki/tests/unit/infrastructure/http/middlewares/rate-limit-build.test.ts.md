---
source: tests/unit/infrastructure/http/middlewares/rate-limit-build.test.ts
source_sha256: 49d7ec5ea104dfed9cb5209a215fcfebc0e72d0948b8791915081f79de8d0377
context_sha256: 005933a58d4266c329592c1445fb9e635edf081fc81bdadc003933328bf5d9e8
generated_at: 2026-12-24T23:42:00.159756+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/rate-limit-build.test.ts

## Purpose
Unit tests for `buildRateLimiter` and `chargeBudget`, which turn a declared `RateLimitBudget` into a working Express rate-limit middleware. The tests drive the built middleware with hand-made `Request`/`Response` stubs and the in-process store (the suite blanks the `limits` Redis URL). The refusal's body and audit behavior are covered separately in `rate-limit.test.ts`.

## Key elements
- **`budgetOf(limit, overrides)`**: Builds a `RateLimitBudget` with a unique namespace, name and environment variable per call (via a module-level `sequence` counter). It sets the env var through `setEnvironment`, so no test shares another's counter or limit. Defaults: `windowMs: 60_000`, `keyedBy: 'address'`, `audited: false`.
- **`hit(limiter, extra, statusCode)`**: Sends one request through a limiter and returns an `Outcome` (`passed`, `status`, `headers`, `request`, `response`).
  - The response stub records headers and implements `setHeader`, `append`, `getHeader` and `removeHeader`.
  - It captures `on`/`once` listeners, and `finish` listeners are fired after a passed request so skip-successful accounting settles.
  - Calling `status()` marks the request as refused.
- **`passes`, `waitOf`, `fits`**: Small helpers that return only whether a request passed, a charge's `retryAfterSeconds`, or a charge's `allowed`. The last two call `chargeBudget`.
- **`afterEach`**: Calls `resetEnvironment()`.
- **Test groups**:
  - *The limit*: the 429 after `limit` hits. Draft-11 `RateLimit` and `RateLimit-Policy` headers, with no `X-RateLimit-*`. No caller identity in headers. Stacked budgets are comma-joined. Skipped requests add no headers. A refusal lists its budget once and sends `Retry-After` of at least 1.
  - *The window*: a numeric `windowMs` is used as given. `'shared'` takes `NODE_RATE_LIMIT_WINDOW_MS` from `rateLimitConfig()`.
  - *skipSuccessfulRequests*: successes are refunded and failures (status 401) stay spent.
  - *Optional hooks*: `keyGenerator`, default address bucketing, `requestWasSuccessful`, `requestPropertyName` (read back with `rateLimitInfoOf`), and `skip`.
  - *Escalation*: with fake timers, the lockout doubles for a key that hits the cap again.
  - *`chargeBudget`*: this group begins at the end of the visible content, so its cases aren't covered here.

## Relationships
- **`src/infrastructure/http/middlewares/rate-limit.ts`**: The module under test. It supplies `buildRateLimiter`, `chargeBudget` and `rateLimitInfoOf`.
- **`src/infrastructure/http/config.ts`**: `rateLimitConfig().NODE_RATE_LIMIT_WINDOW_MS` provides the expected value for the `'shared'` window test.
- **`src/types/rate-limit-budget.ts`** (imported via `@types`, which resolves to `src/types/index.ts`): Supplies the `RateLimitBudget` type that `budgetOf` produces.
- **`tests/support/stub.ts`**: `asStub` casts the partial request and response objects.
- **`tests/support/environment.ts`**: `setEnvironment` and `resetEnvironment` set and clear the per-budget limit variables.
- **`src/infrastructure/adapters/logger.ts`**: Imported (`logger`) but not used in the visible portion.

## Notes
- The response stub's `status` is wrapped inside `hit` so that calling it resolves the promise as "refused". A refusal that never called `status()` would leave `hit` waiting.
- The escalation test fakes timers but leaves `setImmediate` and `nextTick` real, and restores real timers in a `finally`.
- Each budget gets its own env var and namespace, so cases can run in any order without sharing counters.
