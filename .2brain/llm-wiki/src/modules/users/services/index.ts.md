---
source: src/modules/users/services/index.ts
source_sha256: 445c399efb0857ed24dbb070c48dc9284190192dae3832cc0827932b01220f42
context_sha256: ad1d3ea6fbf19c63808eae032d9cc4521e3201d565365aa294c8552bfb5e89a4
generated_at: 2026-12-25T00:35:36.813973+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/index.ts

## Purpose
Barrel and public surface of the users module's service layer. It gathers the per-flow service files (read, create, update, role, activation, remove, lookups) into a single `userService` object. Controllers and sibling modules call the service through this object, not the bare functions. It covers admin CRUD and search on the User document, plus the few reads a sibling module really uses. Authenticate, register, verify, 2FA-protect and erase belong to `account` and sit behind `src/modules/users/friends/account.ts`.

## Key elements
- **`userService`**: the exported object with these members:
  - Reads: `search`, `getById`, `staffContacts`, `findAuthenticatableById`.
  - Writes: `create`, `updateById`, `removeById`, `restoreById`.
  - Activation: `activate`, `deactivate`.
  - Roles: `assignUserRole`, `revokeUserRole`.
  - Presenters: `toAccount` (an alias for `presentAccount` from `../presenter`), `toUserContract`, `toUserListItems`.
- **Re-exports**:
  - `isAuthenticatable`, `isRestorable` from `../authenticatable`.
  - `personalDataSubjectOf` from `./personal-data-subject`.
  - `privacyFrontendLink` from `../config`.
- **Type re-exports**: `TwoFactorSecretRing` (from `./reencrypt`) and `StaffContact` (from `./read`).

## Relationships
- **Controllers** (`delete-users`, `get-user`, `get-users`, `post-user-activation`) call through `userService`.
- **`../authenticatable` and `../config`** are the sources of the re-exported guards and `privacyFrontendLink`.
- **`api-keys` services** (`api-keys`, `notices`, `owner-changes`, `resolver`) and **`personal-tokens`** depend on this barrel for sibling-safe reads and presenters.
- **Integration tests** in `account` (erasure-ledger, persisted-locale) and `api-keys` (api-keys, outcomes) also depend on it.

## Notes
- `updateById`, `activate`, `deactivate` and `removeById` load by id and check the staff-role question first. `assignUserRole` and `revokeUserRole` are the role door and check the grant itself.
- Steps that trust their caller are deliberately kept out of this object. They live in `accountUserService` in `src/modules/users/friends/account.ts`, so a sibling cannot reach them.
- `toAccount` exists because the barrel never publishes a presenter function directly. Siblings that need to shape an account for a response go through the service.
- `privacyFrontendLink` is exported for `account`'s setup mail, which is a person's first contact (GDPR Art. 14(3)(b)).
- The file's doc comment points to `docs/modules/users.md#its-neighbourhood` for more on how the module sits among its neighbours.
