---
source: src/modules/users/services/index.ts
generated_at: 2026-12-14T12:22:56.915680+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/index.ts

## Purpose
Barrel and public surface of the users module's service layer. It gathers the per-flow service functions (read, create, update, role, activation, remove, lookups, credentials) into a single `userService` object. The object covers the User document's admin CRUD and search, plus the few reads that sibling modules use. Flows such as authenticate, register, verify, 2FA and erase belong to `account` and are reached through a separate `accountUserService` in the users module's `friends/account.ts`.

## Key elements
- `userService`: the object controllers call through. It contains:
  - `search`, `getById`, `staffContacts`
  - `create`, `updateById`
  - `assignUserRole`, `revokeUserRole`
  - `activate`, `deactivate`
  - `removeById`, `restoreById`
  - `findAuthenticatableById`, `touchApiKeyUse`
  - `toAccount` (an alias of `presentAccount` from `../presenter`)
  - `toUserContract`, `toUserListItems`
- Re-exports:
  - `isAuthenticatable` and `isRestorable` from `../authenticatable`
  - `personalDataSubjectOf` from `./personal-data-subject`
  - `privacyFrontendLink` from `../config`. A comment says this is the privacy-notice link, because `account`'s setup mail is a person's first contact (GDPR Art. 14(3)(b)).
- Type re-exports: `TwoFactorSecretRing` (from `./reencrypt`) and `StaffContact` (from `./read`).

## Relationships
- **Controllers**: `delete-users`, `get-user`, `get-users`, `post-user-activation`, `post-user-restore`, `post-user-role` and `post-user` are the intended callers of `userService`.
- **`../authenticatable` and `../config`**: the source of the re-exported `isAuthenticatable`/`isRestorable` and `privacyFrontendLink`.
- **`api-keys` services** (`api-keys.ts`, `resolver.ts`): sibling-module neighbors. The file lists `findAuthenticatableById` and `touchApiKeyUse` among the reads siblings really use, and `touchApiKeyUse` is named for API-key use.
- **`account` module**: its integration tests (erasure ledger, persisted locale) and the API-key integration tests are also graph neighbors. The file says `account` reaches the User document through `accountUserService` (in the users module's `friends/account.ts`), not through this barrel.

## Notes
- Per the doc comments, `updateById`, `activate`, `deactivate` and `removeById` load by id and ask the staff-role question first. `assignUserRole` and `revokeUserRole` are the role door and ask the grant itself.
- Steps that trust their caller are deliberately kept out of this surface, so a sibling cannot reach them.
- Presenter functions are not published by the barrel. Siblings that need to shape an account for a response go through `userService.toAccount`.
- The module comment says HTTP, sessions, emails, rate limits and anti-automation stay in `account`. The service files only enforce what the document itself requires.
- Convention: one file per flow, not one big file. See `docs/modules/users.md#its-neighbourhood`.
