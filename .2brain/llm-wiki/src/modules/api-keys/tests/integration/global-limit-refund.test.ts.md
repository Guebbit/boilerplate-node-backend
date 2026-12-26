---
source: src/modules/api-keys/tests/integration/global-limit-refund.test.ts
source_sha256: d15ac9c97837dfb62f387367f124cecb5e06c603ad5a21baa8647f00ae902008
context_sha256: 2c8e041b7972bacb7cb3e2495d008e03090de2bfbaa0977d4735b578f9633a56
generated_at: 2026-12-25T00:18:13.459203+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/tests/integration/global-limit-refund.test.ts

## Purpose
Integration test verifying that the global rate limiter ("browsing brake") refunds a request that carries a resolved api-key. Partners sharing one exit IP are then bound by their own per-key budget rather than one shared global budget. Most cases run against a trivial handler, because the property belongs to the limiter and not to `getAuth`.

## Key elements
- `withSmallBudgets()`: loads a fresh copy of the rate-limit module via `withReloadedRateLimits` with `NODE_RATE_LIMIT_MAX=2` and `NODE_API_KEY_RATE_LIMIT_MAX=3`. It returns `{ rateLimiter, apiKeyLimiter }`.
- `resolveKey(apiKeyLimiter)`: a stand-in middleware for `getAuth`'s credential branch. A header `x-test-key` starting with `sk_valid_` sets `request.credentialId` and `request.credentialKind = 'api_key'`, then calls `apiKeyLimiter`. Any other value or no header passes straight through.
- Test cases in `describe('the global brake and a resolved api-key')`:
  - A valid key gets past the global limit (2) up to its own limit (3). The 4th request is the key's 429.
  - A fake `sk_` key is capped like a request with no header, because both spend the shared anonymous per-address budget.
  - Two valid keys behind one address each get their own budget (3 each, then 429).
  - The real `getAuth` with a suspended user's key (`active: false`) returns 401 twice and then 429. No credential is set on the request, so nothing is refunded and the address brake applies. The control case, with users re-activated and a different address, gets 200 three times.

## Relationships
- `src/infrastructure/http/middlewares/rate-limit.ts`: the module under test. It is dynamically imported for `rateLimiter` and `apiKeyLimiter`.
- `src/kernel/middlewares/authorizations.ts`: `getAuth` is mounted for real in the last case only.
- `src/modules/api-keys/module.ts`: the module's `onRegistered?.()` hook is called at load time to install the credential resolver that the real `getAuth` needs.
- `src/modules/users/tests/factories.ts`: supplies `userRepository`, used to toggle users' `active` flag to simulate a banned key minter.
- `src/modules/users/repository.ts`: the users repository behind that `userRepository`.
- `tests/support/rate-limit-harness.ts`: supplies `appAnswering`, `statusOf` and `withReloadedRateLimits`.
- `tests/support/credentials.ts`: `credentialHolding(['read:User'])` produces a real bearer secret.
- `tests/support/setup-test-db.ts`: `setupTestDb()` prepares the database.

## Notes
- Each test reloads the limiter module, so counters are fresh per case. All requests use the `X-Forwarded-For` header to control the client address.
- The last case uses a different address (`203.0.113.8`) for the control, so the exhausted budget of `203.0.113.7` does not interfere.
