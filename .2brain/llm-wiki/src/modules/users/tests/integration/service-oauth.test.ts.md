---
source: src/modules/users/tests/integration/service-oauth.test.ts
source_sha256: 3683ce90eff069693d77deb672d599950c4807b3cf101db6ff463c1a866315bc
context_sha256: 34b280af39efe2638d8bbe4a0f41f0ec1a3207efc7e1d42406f0120e5d12bfe1
generated_at: 2026-12-14T12:29:22.911132+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/service-oauth.test.ts

## Purpose
Integration tests for `accountUserService.findByOAuthIdentity`, the first lookup the account OAuth callback service (`src/modules/account/services/oauth.ts`) runs on every callback. The tests check that the lookup applies the same filtering as `findForLogin`. An account that was deactivated or soft-deleted after linking a provider must not resolve, because matching on `oauthAccounts` alone would let it into a session.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `linkIdentity(userId)`: helper that calls `userRepository.linkOAuthAccount` with a fixed identity (`provider: 'google'`, `providerId: 'subject-1'`, `connectedAt: new Date()`). This is the same shape a real callback writes.
- Test cases in the `accountUserService.findByOAuthIdentity` describe block:
  - Finds an active account by provider and providerId.
  - Resolves falsy for a deactivated account (`active: false`) with a linked identity.
  - Resolves falsy for a soft-deleted account (`deletedAt` set) with a linked identity.
  - Resolves falsy for an identity that no user holds.

## Relationships
- `../../friends/account` (`src/modules/users/friends/account.ts`): provides `accountUserService`, the unit under test.
- `@modules/users/tests/factories` (`src/modules/users/tests/factories.ts`): provides `createUser` for seeding users and `userRepository`, whose `linkOAuthAccount` is used to link identities.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`): provides `setupTestDb`, which sets up the DB used by these tests.
- `src/modules/users/repository.ts` is not imported here. It is reached through `userRepository`, which the factories module exposes.

## Notes
- The inactive and deleted cases deliberately link the identity first, so a falsy result shows that the account filter is what excludes the user. A missing link would not explain it.
- The tests assert `toBeFalsy()` rather than `null` or `undefined`, so either empty value passes.
