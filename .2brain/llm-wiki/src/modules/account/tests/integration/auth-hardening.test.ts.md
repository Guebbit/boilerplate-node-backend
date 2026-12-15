---
source: src/modules/account/tests/integration/auth-hardening.test.ts
source_sha256: 47b37e3ad166cb5a4d8ab6211a1971a6e96cc3f02e454d4ef947645ca303172d
context_sha256: 364aa8148c35457df50c818f8529905febb03acfff9e1c9dde67f85bcd54387e
generated_at: 2026-12-14T11:28:52.208630+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/auth-hardening.test.ts

## Purpose
Integration tests for the hardening properties that belong to `src/modules/account/rate-limits.ts`: the credential-endpoint rate limiter (`credentialLimiters`) and the antibot challenge gate (`loginChallengeGate`). The global error handler is deliberately tested elsewhere, in the root-level `tests/integration/auth-hardening.test.ts`, because every module's uncaught throw passes through it.

## Key elements
- `setupTestDb()` is called at the top of the file to prepare the test database.
- `limitersWithBudget(identityLimit, addressLimit = identityLimit)` reloads the rate-limits module with small `NODE_AUTH_RATE_LIMIT_MAX` and `NODE_AUTH_RATE_LIMIT_ADDRESS_MAX` values. It returns only `credentialLimiters`. The two budgets are separate so a test about one bucket can leave the other with room.
- `appWithBudget(identityLimit)` builds an express `/login` app from a single reload. The app runs `credentialLimiters`, then `loginChallengeGate`, then a handler that returns 401. Both come from one reload because the gate reads the property name the identity limiter was configured with.
- `describe('credential endpoints are rate limited separately')` covers:
  - a 429 once the budget is spent;
  - successful requests (200) not spending the budget;
  - separate identity budgets for different emails at one address;
  - the limiter being mounted on the real `POST /account/login`, checked via the `ratelimit` (draft-7) response header.
- `describe('loginChallengeGate — rung 3 on the block budget too')` checks that failures spread over many accounts from one block arm the gate. With `NODE_AUTH_RATE_LIMIT_BLOCK_MAX=4`, the third attempt returns 403 `ANTIBOT_VERIFICATION_FAILED`.
- `describe('loginChallengeGate — rung 3 only once the identity budget is mostly spent')` checks that:
  - the gate never engages when `NODE_ANTIBOT_PROVIDER` is unset;
  - the first attempt passes through when the provider is `turnstile`;
  - the gate challenges (403 `ANTIBOT_VERIFICATION_FAILED`) once failures reach half the identity budget. With a limit of 4, that happens on the third attempt.

## Relationships
- `src/modules/account/rate-limits.ts` is the module under test. It is imported dynamically (`import('@modules/account/rate-limits')`) after each env reload. The tests use its `credentialLimiters` and `loginChallengeGate` exports.
- `tests/support/rate-limit-harness.ts` supplies `withReloadedRateLimits`. It reloads the module with env overrides and passes the fresh module to a selector.
- `tests/support/environment.ts` supplies `setEnvironment`, which the gate tests use to set or unset `NODE_ANTIBOT_PROVIDER`.
- `tests/support/setup-test-db.ts` supplies `setupTestDb`.
- `tests/support/http.ts` supplies `api()`, used for the real `/account/login` request.
- `src/modules/users/tests/factories.ts` supplies `createUser` and `PLAIN_PASSWORD`, used to seed a real user for the mounted-route test.
- `tests/support/api.ts` is a graph neighbor, but this file doesn't import it directly.

## Notes
- Most cases use a small standalone express app with a stub handler instead of the real `postLogin` controller. The stub returns 401 to stand in for a failed check, so no database round trip is added per attempt.
- Failed attempts (4xx) count against the budget. Successful ones do not (`skipSuccessfulRequests`), so shared addresses aren't locked out by correct sign-ins.
- The challenge gate only engages when an antibot provider is selected. It arms when the identity budget is at least half spent, or when the per-block budget is exhausted.
- Tests that must isolate one bucket give the others large budgets, for example `limitersWithBudget(3, 50)` and `NODE_AUTH_RATE_LIMIT_MAX: '100'`.
