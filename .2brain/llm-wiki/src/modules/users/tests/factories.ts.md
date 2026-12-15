---
source: src/modules/users/tests/factories.ts
source_sha256: 68e07747c8636d0911d8752c2309ce2a93244bf3206612a7bc7a4472a79c2bf3
context_sha256: 017e322286169e5d2b129582cb1c61048b83d7db22f260332eb75e595b4433e3
generated_at: 2026-12-14T12:26:10.951342+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/factories.ts

## Purpose
Test-database user factories built on the plain-payload `makeUser` from `../factories`. This file only persists what that single `makeUser` returns, so there is one source of truth for user payloads. It also holds the password fixtures and helpers that erase accounts through the real deletion paths. Passwords are plain text until the model hashes them on save, so tests authenticate with `PLAIN_PASSWORD`. Defaulted fields are left unset so the real schema defaults are exercised.

## Key elements
- **Re-exports**:
  - `makeUser`, `PLAIN_PASSWORD` and `UserOverrides` come from `../factories`.
  - `userRepository` is the live repository object. Use it for `jest.spyOn` or raw reads and writes, because a wrapper function would not intercept the module's internal calls.
- **Password fixtures**:
  - `REPLACEMENT_PASSWORD` is a compliant password that differs from `PLAIN_PASSWORD`. It is distinct so that a "password changed" test cannot pass on a no-op.
  - `MINIMAL_PASSWORD` is the shortest password the policy accepts.
  - `PASSPHRASE_PASSWORD` is a long, all-lowercase passphrase, valid because the policy asks for length alone.
  - `WEAK_PASSWORD` fails the policy, for rejection tests.
- **`createUser(overrides?, role?)`**: Inserts a user through `userRepository.create(makeUser(...))` and returns the `UserDocument`.
  - A staff `role` also creates a tenant membership via `seedMembership(user.id, DEPLOYMENT_TENANT_ID, 'tenant', role)`.
  - Audience names (`customer`, `unverified`), detected with `isAudienceName`, write no membership.
  - `customer` sets `verifiedAt` to now unless `overrides` supplies it.
  - With no `role`, no membership is written and the address is left as `overrides` has it.
- **`createAdminUser(overrides?)`**: Creates the demo `root` account, `owner@example.com` / `owneruser` by default.
  - It holds two memberships: `admin` in the tenant (through `createUser`) and `operator` on the platform (tenant-less, `tenantId: null`, scope `'platform'`).
  - The two roles match what the seeded `root` holds.
- **`eraseAsScheduled(user)`**: Marks the user as owner-scheduled for deletion with the grace period elapsed (`deletedAt` 31 days ago, `deletedBy: 'owner'`, `purgeAt` 1 day ago). It then calls the real `eraseScheduledDeletion` with `systemCallerContext('User')`, cascade included, and returns that result.
- **`eraseAsInactive(user)`**: Marks the user as reaper-soft-deleted (`deletedBy: 'reaper'`). It reloads the user with `findByIdWithCredentials` and calls the real `eraseInactive`, cascade included.

## Relationships
- Depends on `../factories` for `makeUser`, `PLAIN_PASSWORD` and `UserOverrides`, and on `../repository` for `userRepository`. It uses the `UserDocument` type from `../model`.
- Uses `eraseScheduledDeletion` and `eraseInactive` from `../services/own-account`.
- Uses `isAudienceName` and `systemCallerContext` from `@kernel/permissions`.
- Uses `DEPLOYMENT_TENANT_ID` from `@kernel/access/tenant`, and `DAY_MS` from `@domain-primitives/time`.
- Uses `seedMembership` from `@modules/access/tests/factories` to write role memberships.
- It is consumed by the account contract tests (api, code-delivery, lifecycle, login-paths, oauth, reauth, session-view, two-factor, plus `support.ts`) and the integration tests (`auth-events`, `auth-hardening`).

## Notes
- A user document holds no role of its own. Staff roles exist only as memberships created after the user is inserted.
- The password fixtures follow the current password policy (minimum length, length alone for passphrases). The module header says `src/modules/users/tests/unit/factories.test.ts` is what proves each fixture still plays its part when the policy changes.
- `eraseAsScheduled` and `eraseAsInactive` mark the account as deleted and then call the real erasure code, so tests see the actual cascade rather than a stub.
