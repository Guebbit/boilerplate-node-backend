---
source: src/modules/users/tests/factories.ts
source_sha256: ef0164c923b13185fcb90d33c02c2ab33b5d552ed1f848a3798a6c101247a6d9
context_sha256: ff941820eb4785f552e66ac79e496797f334b94e2d8597aada7fe82519ad83ac
generated_at: 2026-12-29T06:37:49.544404+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/factories.ts

## Purpose
Test-database user factories for the users module. This file persists what the single plain-payload `makeUser` (in `../factories`) returns. It also supplies the password fixtures and helpers that put accounts into states tests need, such as an open undo window or an erased account. Fields that have schema defaults are left unset, so `createUser()` exercises the real defaults.

## Key elements
- **Re-exports**: `makeUser`, `PLAIN_PASSWORD` and `UserOverrides` come from `../factories`. `userRepository` is the live repository object, re-exported so tests can `jest.spyOn` it or do raw reads and writes.
- **Password fixtures**:
  - `REPLACEMENT_PASSWORD` is a compliant password that differs from `PLAIN_PASSWORD`. A test that changes or resets a password needs a different value, or the change passes as a no-op.
  - `MINIMAL_PASSWORD` is the shortest password the policy accepts.
  - `PASSPHRASE_PASSWORD` is a long all-lowercase passphrase. It is valid because the policy asks for length alone.
  - `WEAK_PASSWORD` fails the policy.
- **`createUser(overrides?, role?)`**: Inserts a user through `userRepository.create(makeUser(...))` and returns the document.
  - A staff `role` also seeds a tenant membership with `seedMembership(user.id, DEPLOYMENT_TENANT_ID, 'tenant', role)`.
  - Audience names (checked with `isAudienceName`) write no membership.
  - `'customer'` sets `verifiedAt` to now unless `overrides` names it.
  - `'unverified'` gets no `verifiedAt` default. It is an audience name, so it also writes no membership.
- **`createAdminUser(overrides?)`**: Creates the demo `root` account (`owner@example.com` / `owneruser` by default). It has the `admin` tenant role and a tenant-less `operator` membership with scope `'platform'`.
- **`openUndoWindow(userId, {previousEmail?, until?, requestedAt?})`**: Sets `emailUndoUntil` and `emailChangeRequestedAt`, and sets `previousEmail` if one is given. `until` defaults to a day ahead and `requestedAt` to now. With `previousEmail` the email change counts as confirmed. Without it, the change is still waiting.
- **`eraseAsScheduled(user)`**: Backdates `deletedAt`, `deletedBy: 'owner'` and `purgeAt`, then calls the real `eraseScheduledDeletion` with `systemCallerContext('User')`.
- **`eraseAsInactive(user)`**: Marks the account `deletedBy: 'reaper'` and reloads it with `findByIdWithCredentials`. It then calls the real `eraseInactive`. If the reload returns nothing, it falls back to the passed `user`.

## Relationships
- Builds on `../factories` (the plain `makeUser` builder) and the `../repository` and `../model` types. It calls `eraseScheduledDeletion` and `eraseInactive` from `../services/own-account`.
- Uses `seedMembership` from `@modules/access/tests/factories` to write memberships.
- Uses `isAudienceName` and `systemCallerContext` from `@kernel/permissions`, `DEPLOYMENT_TENANT_ID` from `@kernel/access/tenant`, and `DAY_MS` from `@domain-primitives/time`.
- Its neighbors include the account module's `tests/factories.ts`, `tests/contract/support.ts` and the account contract tests (account-view, api, code-delivery, lifecycle, login-paths, oauth, reauth, session-view, two-factor). These are the graph neighbors that depend on it. The file content does not show what they import.

## Notes
- Passwords stay plain text until the model hashes them on save. Authenticate with `PLAIN_PASSWORD`.
- The module header says `unit/factories.test.ts` proves each password fixture still plays its part when the policy changes.
- The user document holds no role. Roles exist only as memberships.
- Prefer the named helpers to wrapping `userRepository`. A wrapper copies the call, not the binding, so it cannot intercept the module's internal calls.
- Both erase helpers run the real erasure doors, cascade included. They are for testing what an erasure leaves behind.
