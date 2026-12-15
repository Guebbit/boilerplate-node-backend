---
source: src/modules/account/tests/integration/identity-rate-limit.test.ts
source_sha256: 43682ef961bab4be0e20298139c9786f2cdf151b83bae3209375bab4b29d17d4
context_sha256: f2d48b27605462bb67527d2587c12939c8ee344542a273d7d79dc189017edef7
generated_at: 2026-12-14T11:31:05.411934+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/identity-rate-limit.test.ts

## Purpose
Integration tests for the account module's anti-automation rate limiters (`credentialLimiters`, `signedInCredentialLimiters`, `signupLimiters`, `resetRequestLimiters`). They check that, besides the per-address budget, each limiter keys on an identity (account or submitted email) and on an address block (IPv4 /24, IPv6 /48). The limiters are tested against trivial stub handlers, not `postSignup` or `postResetRequest`, because the behavior belongs to the limiters.

## Key elements
- `withAccountRateLimits(overrides, pick)`: wraps `withReloadedRateLimits` for `@modules/account/rate-limits`. It reloads the module under overridden `NODE_*_RATE_LIMIT_*` env values and returns the limiters chosen by `pick`.
- `asAccount`: a stand-in for `isAuth`. It sets `request.authContext` from the `x-test-account` header.
- `redirectingApp(failed, limiters)`: builds an Express app whose GET `/route` sets `request.credentialAttemptFailed` and answers 302.
- `smallAddressLimiters()`: credential limiters with the address budget at 2 and the other budgets raised.
- Test groups:
  - `signedInCredentialLimiters on an authenticated route`: one budget per account, however many /24 blocks the guesses come from. Another account is unaffected.
  - `credentialLimiters on a public route`:
    - A signed-in caller spends the budget of the account they name (the email in the body), not their own.
    - Requests with no email, or a blank one, are not counted against an identity, so neighbours in one /24 are unaffected.
    - Unauthenticated attempts are still keyed on the named email.
  - `credentialLimiters and a failure that redirects`: a 302 spends the address budget only when the handler flags the failure, and is refunded otherwise.
  - `signupLimiters`: the identity budget is spent even on successful (201) signups. The address budget spans different emails from the same caller.
  - `resetRequestLimiters`: the identity budget is spent on the constant 200 response.
  - `address-block keying`: different IPv4 addresses in the same /24 share one block budget. The visible part of the file ends partway through this group.

## Relationships
- `src/modules/account/rate-limits.ts`: the module under test. It is loaded dynamically through `withReloadedRateLimits`.
- `tests/support/rate-limit-harness.ts`: supplies `appAnswering`, `statusOf` and `withReloadedRateLimits`.
- `tests/support/stub.ts` (`asStub`) is used to build the fake `AuthContext`. `src/types/auth-context.ts` and `src/types/index.ts` provide the `AuthContext` type through `@types`.
- `tests/support/http.ts`, `tests/support/setup-test-db.ts` and `src/modules/users/tests/factories.ts` (`createUser`, `PLAIN_PASSWORD`) are imported. The visible portion does not use `api`, `setupTestDb`, `createUser` or `PLAIN_PASSWORD`. `tests/support/api.ts` is a graph neighbor with no visible use here.

## Notes
- Each test sets its own env overrides: it raises the budgets it isn't testing to 50 and lowers the one under test to 1 or 2.
- `X-Forwarded-For` simulates client addresses, for example `203.0.113.x` for the same /24 and `198.51.100.5` for another.
- The `appAnswering(status, flag, ...handlers)` calls pass a fixed status such as 401, 201 or 200. A comment in the file says every status >= 400 spends a `skipSuccessfulRequests` budget.
- The header comment points to `docs/understand/security-auth.md` for the design.
