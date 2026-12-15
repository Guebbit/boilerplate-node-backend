---
source: src/modules/api-keys/tests/integration/activity.test.ts
source_sha256: 04c57f32da0a18ccdc643e1a24502a69947f9b6445c3ca8bcafa2e3f95a7900a
context_sha256: 99c06bdc25cb75496771c72a97c09c5fde95ea690c02d67ee09210d7d1e4653e
generated_at: 2026-12-14T11:47:15.636935+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/tests/integration/activity.test.ts

## Purpose
Integration test verifying that using an API key counts as activity for the account that minted it. The inactivity reaper reads `lastApiKeyUseAt`, so a key-only account must not look idle. The test also checks that both stamps are throttled: the key's `lastUsedAt` to one minute, and the minter's `lastApiKeyUseAt` to one day.

## Key elements
- `setupTestDb()` and `apiKeysModule.onRegistered?.()`: set up the test database, then install the credential resolver the way a real boot does.
- `stampOf(id)`: reads the user's `lastApiKeyUseAt` through `userRepository.findById`.
- `keyStampOf(id)`: reads the key's `lastUsedAt` straight from `apiKeyModel` (`.lean()`).
- `mintedKey()`: creates a verified admin user with `createUser`, builds a tenant-scoped `TenantCallerContext` using `permissionsOfRole('admin')` and `DEPLOYMENT_TENANT_ID`, and calls `mint` for a key named `ci`. The key has `read:WebhookSubscription` and expires in 7 days. It returns `{ user, keyId, secret }`.
- Test `stamps its minter as active`: asserts the minter's stamp is initially undefined. After `resolveCredential(secret)` returns an `ok` result, it uses `eventually` to wait for the stamp to appear as a `Date`.
- Test `writes each stamp at most once inside its throttle...`: freezes time, then spies on `apiKeyRepository.touchLastUsed` and `userRepository.touchApiKeyUse`. It checks the write counts at three points:
  - Two resolves at the same instant give `[1, 1]`.
  - After 61 s, the key is stamped again and the minter is not, giving `[2, 1]`.
  - After a further `DAY_MS`, both are stamped again, giving `[3, 2]`.

## Relationships
- Calls `resolveCredential` (`@kernel/authentication`), which is the code under test. The module's `onRegistered` hook registers it.
- Uses `mint` (`services/api-keys`), `apiKeyModel` (`model`) and `apiKeyRepository` (`repository`) from the api-keys module.
- Uses `createUser` and `userRepository` from `users/tests/factories`. The `touchApiKeyUse` spy targets that repository.
- Uses `DEPLOYMENT_TENANT_ID` (`kernel/access/tenant`), `permissionsOfRole` (`kernel/permissions`), `DAY_MS` (`domain-primitives/time`) and the `TenantCallerContext` type (`@types`).
- Uses `freezeDate` and `advanceDate` (`tests/support/clock`), `eventually` (`tests/support/eventually`) and `setupTestDb` (`tests/support/setup-test-db`).

## Notes
- The stamps are fire-and-forget. The tests poll with `eventually` instead of asserting right after `resolveCredential`.
- In the throttle test, `stampsLandedAt` waits for both detached writes of each resolve to land. This stops a late write from leaking into the next step or the spy counts.
- `afterEach` calls `jest.restoreAllMocks()` and `jest.useRealTimers()` to undo the spies and the frozen clock.
