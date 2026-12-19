---
source: src/modules/users/services/index.ts
source_sha256: ba27ca80924ad1cb82a9bab012d6d0e8f94bd2a581d61324bfb670fbb7d6a051
context_sha256: 399c064550be0743f8545db2c5314d0a093d5ded8faa7450665d6d10db1b5f64
generated_at: 2026-12-19T06:24:09.609335+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/index.ts

## Purpose
Barrel for the users module's service layer. It assembles the `userService` object, which is the public surface the controllers and sibling modules call. It covers admin CRUD and search on the User document, plus a few reads that siblings use. Credential, sign-up, verification, 2FA and erasure flows belong to `account` and are reached through `accountUserService` in `src/modules/users/friends/account.ts`, not here.

## Key elements
- `userService`: the exported object. Its members are:
  - Reads: `search`, `getById`, `staffContacts`.
  - Writes: `create`, `updateById`, `removeById`, `restoreById`.
  - Activation: `activate`, `deactivate`.
  - Roles: `assignUserRole`, `revokeUserRole`.
  - Lookups: `findAuthenticatableById`, `touchApiKeyUse`.
  - Presentation helpers: `toAccount` (an alias of `presentAccount` from `../presenter`), `toUserContract`, `toUserListItems`.
- Re-exports:
  - `isAuthenticatable` and `isRestorable` from `../authenticatable`.
  - `personalDataSubjectOf` from `./personal-data-subject`.
  - `privacyFrontendLink` from `../config`.
  - Types `TwoFactorSecretRing` (from `./reencrypt`) and `StaffContact` (from `./read`).
- Implementations live one flow per file: `read`, `activation`, `create`, `update`, `role`, `remove`, `lookups`, `credentials`.

## Relationships
- Controllers (`delete-users`, `get-user`, `get-users`, `post-user-activation`, `post-user-restore`, `post-user-role`, `post-user`) call through `userService` rather than the bare functions.
- `../authenticatable` and `../config` supply the re-exported guards and the privacy link.
- `account` is a sibling module. The `account` integration tests (`erasure-ledger`, `persisted-locale`) are neighbors in the graph. Its privileged operations sit in `accountUserService`, not in this barrel.
- `api-keys` (`src/modules/api-keys/services/api-keys.ts`, `src/modules/api-keys/services/resolver.ts`) and its integration tests are neighbors in the graph. `touchApiKeyUse` and `findAuthenticatableById` are the kind of service members they would use, but the file doesn't show the callers.

## Notes
- `updateById`, `activate`, `deactivate` and `removeById` load the user by id and check the staff-role question first. `assignUserRole` and `revokeUserRole` are the role door and check the grant itself.
- Steps that trust their caller are kept out of this surface on purpose, so a sibling module cannot reach them.
- The barrel never exports a presenter function directly. Siblings that need to shape an account for a response go through `userService.toAccount`.
- `privacyFrontendLink` is exported for `account`'s setup mail, which is a person's first contact (GDPR Art. 14(3)(b)).
- Further background is in `docs/modules/users.md#its-neighbourhood`.
