---
source: src/modules/api-keys/tests/integration/activity.test.ts
source_sha256: 57cae4af081ea4a29039e6b8c682df7ffca5ec4dbd29a85786399af9e8cf3d1f
context_sha256: 99c06bdc25cb75496771c72a97c09c5fde95ea690c02d67ee09210d7d1e4653e
generated_at: 2026-12-25T00:17:42.786761+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/tests/integration/activity.test.ts

## Purpose
Integration tests for what happens when an API key is used to authenticate. They pin down two rules. Using a key stamps the key's own `lastUsedAt`, throttled to at most once a minute. It never counts as activity for the key's creator, so the inactivity reaper still treats the creator's account on its own schedule.

## Key elements
- `setupTestDb()` sets up the test database for the suite.
- `apiKeysModule.onRegistered?.()` installs the credential resolver, as a real boot does once the module is enabled.
- `keyStampOf(id)` reads the key's `lastUsedAt` straight from `apiKeyModel` using `findById().lean()`.
- `mintedKey()` creates a verified admin user with `createUser`. It builds a `TenantCallerContext` from the admin role's permissions in `DEPLOYMENT_TENANT_ID`, then calls `mint` to create a `ci` key. The key has `read:WebhookSubscription` permission and expires in 7 days. It returns `{ user, keyId, secret }`.
- Test "is not its creator's activity":
  - It freezes the clock, mints a key and advances 3 days.
  - It resolves the key with `resolveCredential('api_key', secret)` and waits with `eventually` until the key's stamp exists.
  - It then asserts that `userRepository.findInactiveUnwarned(created + DAY_MS)` still includes the creator.
- Test "stamps its own last use at most once a minute":
  - It spies on `apiKeyRepository.touchLastUsed`.
  - Two resolutions at the same instant produce one write, and the stamp equals the start time.
  - After `advanceDate(61_000)`, a further resolution produces a second write with the stamp at `start + 61_000`.
- `afterEach` calls `jest.restoreAllMocks()` and `jest.useRealTimers()`.

## Relationships
- `@kernel/authentication` (`resolveCredential`) is the entry point under test.
- `@modules/api-keys/module` provides `onRegistered`, which registers the resolver.
- `@modules/api-keys/services/api-keys` (`mint`) creates the keys.
- `@modules/api-keys/model` and `@modules/api-keys/repository` are used to read the stamp and to spy on `touchLastUsed`.
- `@modules/users/tests/factories` provides `createUser` and `userRepository`. The repository's `findInactiveUnwarned` checks the creator's inactivity.
- `@kernel/permissions` (`permissionsOfRole`), `@kernel/access/tenant` (`DEPLOYMENT_TENANT_ID`) and the `TenantCallerContext` type from `@types` build the caller context.
- `@domain-primitives/time` supplies `DAY_MS`.
- The `@tests` helpers supply `freezeDate` and `advanceDate` (clock), `eventually` (polling) and `setupTestDb`.

## Notes
- The key's stamp is written fire-and-forget. The tests poll with `eventually` instead of awaiting it. In the first test, the stamp landing is used as evidence that any stamp on the creator would have landed too.
- Time is controlled with a frozen clock and `advanceDate`, not real waits.
