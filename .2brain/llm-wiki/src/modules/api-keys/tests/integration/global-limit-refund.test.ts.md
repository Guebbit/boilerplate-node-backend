---
source: src/modules/api-keys/tests/integration/global-limit-refund.test.ts
source_sha256: 06574dccece6ecd587fb736f4438a6c648a34a876ae9a06c685bb77129b113aa
context_sha256: 2c8e041b7972bacb7cb3e2495d008e03090de2bfbaa0977d4735b578f9633a56
generated_at: 2026-12-14T11:47:42.996796+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/tests/integration/global-limit-refund.test.ts

## Purpose
Integration test verifying that the global rate limiter ("browsing brake") refunds requests carrying a resolved api-key. Partners sharing one exit address are then bound by their own per-key budget rather than one shared global budget. Most cases use a trivial stand-in handler, because the property belongs to the limiter and not to `getAuth`. The last case mounts the real `getAuth`.

## Key elements
- `setupTestDb()` — sets up the test database for the suite.
- `apiKeysModule.onRegistered?.()` — called at module load to install the credential resolver, as a real boot does. The real-`getAuth` case needs it.
- `withSmallBudgets()` — uses `withReloadedRateLimits` to freshly import the rate-limit module with `NODE_RATE_LIMIT_MAX=2` and `NODE_API_KEY_RATE_LIMIT_MAX=3`. Returns `{ rateLimiter, apiKeyLimiter }`.
- `resolveKey(apiKeyLimiter)` — stand-in middleware. If the `x-test-key` header starts with `sk_valid_`, it sets `request.credentialId` and runs the key limiter. Otherwise it calls `next()` without setting anything.
- Test cases in `describe('the global brake and a resolved api-key')`:
  - **Valid key**: passes the global limit of 2 and gets 3 successes. The 4th request is refused by the key's own limit (429).
  - **Fake `sk_` key**: is treated like a request with no header. Two requests pass, the third gets 429, and a later headerless request from the same address also gets 429 because the shared anonymous budget is spent.
  - **Two keys, one address**: each key gets its own budget of 3, and both are refused (429) on the 4th request.
  - **Banned minter's real key**: uses the real `getAuth` with a credential from `credentialHolding(['read:User'])`. With users set `active: false`, the first two requests get 401 and the third gets 429 from the address brake, so the refusals are not refunded. As a control, once users are reactivated, a different address gets 200 three times, past the budget of 2.

## Relationships
- `src/infrastructure/http/middlewares/rate-limit.ts` — the unit under test. It is dynamically imported to get `rateLimiter` and `apiKeyLimiter`.
- `tests/support/rate-limit-harness.ts` — supplies `appAnswering` (builds the app with the given middlewares), `statusOf`, and `withReloadedRateLimits`.
- `tests/support/setup-test-db.ts` — provides `setupTestDb`.
- `tests/support/credentials.ts` — `credentialHolding` mints a real secret with the given permissions.
- `src/kernel/middlewares/authorizations.ts` — `getAuth` is mounted in the banned-key case.
- `src/modules/api-keys/module.ts` — `onRegistered` installs the credential resolver.
- `src/modules/users/tests/factories.ts` / `src/modules/users/repository.ts` — `userRepository` (imported via the factories file) toggles users' `active` flag with `updateMany`.

## Notes
- Each case reloads the rate-limit module, so the limiter counters start fresh. Cases use `X-Forwarded-For` to simulate client addresses.
- The "ban" case relies on a suspended key leaving no resolved credential on the request, so nothing is refunded.
- Imports use path aliases (`@tests/...`, `@kernel/...`, `@modules/...`, `@infrastructure/...`).
