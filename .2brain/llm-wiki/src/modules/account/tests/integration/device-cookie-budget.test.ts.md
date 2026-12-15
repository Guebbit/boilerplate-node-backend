---
source: src/modules/account/tests/integration/device-cookie-budget.test.ts
source_sha256: f90450d703fa17820004c2d5e8a48ff35df4a59e01ca004fd9a36cc1a842b9cc
context_sha256: 680b3f9874d0f14e9fa5cb8370ed2552fc2459575f06a4ff7cdd9fa7a073b308
generated_at: 2026-12-14T11:29:53.456716+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/device-cookie-budget.test.ts

## Purpose
Integration tests for the per-account login rate limit and the familiar-device cookie (`__Host-device`). A browser that has signed in to an account before skips the budget an attacker has used up, so the budget can't be used to lock the owner out. A forged cookie gets its own small budget. The limiter tests use trivial handlers, because the behaviour belongs to the limiter. One test goes through the real `/account/login` route to check when the cookie is issued. The module header also mentions a longer lockout after a repeated lockout, but no test in the visible content covers it.

## Key elements
- `withAccountRateLimits(overrides, pick)`: calls `withReloadedRateLimits` with `@modules/account/rate-limits` loaded under the given env overrides, then returns whatever `pick` selects.
- `SMALL_ACCOUNT_BUDGET`: env overrides that set the per-account cap (`NODE_AUTH_RATE_LIMIT_MAX`) to 2 and set the address, block and device caps to 500.
- `guess(app, email, cookie?)`: sends a wrong-password `POST /route` with `{ email }`, adding a `Cookie` header if one is given.
- `deviceCookieAfterLogin(email)`: logs in through `/account/login`, reads the `__Host-device` Set-Cookie header, and returns it as a `name=value` string for a `Cookie` header. It throws if the cookie is missing.
- Test groups:
  - **"the device cookie, as issued"**: a successful login sets an HttpOnly `__Host-device` cookie, and a failed login doesn't set it.
  - **"the per-account credential budget"**:
    - A stranger gets 401, 401, then 429.
    - The owner's browser (with the cookie) still gets 401 after the budget is exhausted.
    - One account's cookie doesn't help against another account (`victim@example.com`).
    - A signed-in owner's `authContext` doesn't excuse their guesses at another account.
    - A forged cookie gets its own device budget (cap 2), while a request with no cookie isn't in that budget.

## Relationships
- `@modules/account/rate-limits` is the module under test. It's loaded dynamically, and the tests use its `credentialLimiters` export.
- `@tests/rate-limit-harness` supplies `appAnswering`, `statusOf` and `withReloadedRateLimits`.
- `@tests/http` supplies `api()`, used for the real login calls.
- `@tests/setup-test-db` provides the database via `setupTestDb()`.
- `@modules/users/tests/factories` supplies `createUser` and `PLAIN_PASSWORD`.
- `@tests/cookies` supplies `setCookie`, which reads a response's Set-Cookie header.
- `@tests/stub` supplies `asStub`, used to fake an `AuthContext`.
- `AuthContext` comes from `@types`.

## Notes
- The limiter's env-driven caps are read when the module loads, so each test reloads the limiters with its own overrides.
- The "owner's browser" and "cross-account" tests need a real user and a real login to get a valid cookie, so they run against the test DB.
- In the forged-cookie test, the account cap is raised to 500 so that a 429 can only come from the device budget.
