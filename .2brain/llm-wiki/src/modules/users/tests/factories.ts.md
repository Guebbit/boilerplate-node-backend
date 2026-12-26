---
source: src/modules/users/tests/factories.ts
source_sha256: 68e07747c8636d0911d8752c2309ce2a93244bf3206612a7bc7a4472a79c2bf3
context_sha256: 886046d73d631ba389aa99953728fda18922c15a320a31b3c341a411e368931d
generated_at: 2026-12-25T00:37:21.928259+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/factories.ts

## Purpose
Test-only factories for the users module that persist to the test database. They sit on top of the plain-payload `makeUser` builder in `../factories`, so there is one `makeUser` and this file only stores what it returns. It also holds the password fixtures and the erasure helpers that tests need.

## Key elements
- **Re-exports**: `makeUser`, `PLAIN_PASSWORD` and the `UserOverrides` type come from `../factories`. `userRepository` is re-exported from `../repository` so sibling tests can `jest.spyOn` the live object or do raw reads and writes.
- **Password fixtures**:
  - `REPLACEMENT_PASSWORD` is a compliant password that differs from `PLAIN_PASSWORD`, for change and reset tests.
  - `MINIMAL_PASSWORD` is the shortest password the policy accepts.
  - `PASSPHRASE_PASSWORD` is a long, all-lowercase passphrase. It shows the policy checks length only.
  - `WEAK_PASSWORD` fails the policy.
- **`createUser(overrides?, role?)`**: Creates a user through `userRepository.create(makeUser(...))` and returns the `UserDocument`.
  - A staff `role` also seeds a tenant membership in `DEPLOYMENT_TENANT_ID` through `seedMembership`.
  - Audience names (checked with `isAudienceName`) such as `customer` and `unverified` write no membership.
  - `customer` gets `verifiedAt: new Date()` unless `overrides` sets it.
- **`createAdminUser(overrides?)`**: Creates the demo `root` account with `owner@example.com` / `owneruser` as defaults. It holds two roles: tenant `admin` (through `createUser`) and platform `operator` (a tenant-less membership with `tenantId: null`).
- **`eraseAsScheduled(user)`**: Marks the user as owner-scheduled for deletion with the grace period expired (`deletedAt` 31 days ago, `purgeAt` 1 day ago). It then calls the real `eraseScheduledDeletion` with `systemCallerContext('User')`.
- **`eraseAsInactive(user)`**: Marks the user as reaper-soft-deleted and reloads it with `findByIdWithCredentials`. It then calls the real `eraseInactive` with `systemCallerContext('User')`.

## Relationships
- **`../factories`**: supplies `makeUser`, `PLAIN_PASSWORD` and `UserOverrides`.
- **`../repository`**: `userRepository` handles all persistence.
- **`../model`**: supplies the `UserDocument` type.
- **`../services/own-account`**: supplies `eraseScheduledDeletion` and `eraseInactive`, which the erase helpers call.
- **`@modules/access/tests/factories`**: supplies `seedMembership`, which writes the role memberships.
- **`@kernel/permissions`**: supplies `isAudienceName` and `systemCallerContext`.
- **`@kernel/access/tenant`**: supplies `DEPLOYMENT_TENANT_ID`.
- **`@domain-primitives/time`**: supplies `DAY_MS`.
- **Consumers**: the account module's contract and integration tests and `src/modules/account/tests/factories.ts` sit next to this file in the dependency graph, which suggests they use these helpers.

## Notes
- Passwords are plain text until the model hashes them on save. Authenticate with `PLAIN_PASSWORD`.
- Defaulted fields are left unset, so `createUser()` exercises the real schema defaults.
- The user document holds no role. Roles exist only as memberships.
- `src/modules/users/tests/unit/factories.test.ts` is named in the file as the test that checks each password fixture still plays its part when the policy changes.
- Prefer the named helpers over reaching into `userRepository` directly. A wrapper function would not intercept internal calls, so use the re-exported repository object for spies.
