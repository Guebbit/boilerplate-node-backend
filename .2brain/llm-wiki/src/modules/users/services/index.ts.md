---
source: src/modules/users/services/index.ts
source_sha256: 445c399efb0857ed24dbb070c48dc9284190192dae3832cc0827932b01220f42
context_sha256: a7cc51c70552e0c8bfc2f4fab087678eaa9d1b9dd1e395e2ca87285218f0a9ea
generated_at: 2026-12-29T06:36:56.145780+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/index.ts

## Purpose
Barrel for the users module's service layer. It assembles the `userService` object, which is the public surface that controllers and sibling modules call for admin CRUD, search, and a few shared reads on the User document. It also re-exports a few helpers and types. The account flows (authenticate, register, verify, 2FA, erase) are not here. They sit behind `../friends/account.ts`.

## Key elements
- **`userService`** is the public object. It exposes:
  - Reads: `search`, `getById`, `staffContacts`, `findAuthenticatableById`.
  - Writes: `create`, `updateById`, `removeById`, `restoreById`, `activate`, `deactivate`.
  - Role management: `assignUserRole`, `revokeUserRole`.
  - Presentation helpers: `toAccount` (an alias for `presentAccount` from `../presenter`), `toUserContract`, `toUserListItems`.
- **Re-exports:**
  - `isAuthenticatable` and `isRestorable` from `../authenticatable`.
  - `personalDataSubjectOf` from `./personal-data-subject`.
  - `privacyFrontendLink` from `../config`.
  - The types `TwoFactorSecretRing` (from `./reencrypt`) and `StaffContact` (from `./read`).

## Relationships
- It composes one file per flow from the sibling files `./read`, `./activation`, `./create`, `./update`, `./role`, `./remove` and `./lookups`. It also pulls in `../presenter`.
- The users controllers (`get-user.ts`, `get-users.ts`, `delete-users.ts`) call through `userService` rather than the bare functions.
- `src/modules/users/authenticatable.ts` and `src/modules/users/config.ts` are the sources of the re-exported guards (`isAuthenticatable`, `isRestorable`) and `privacyFrontendLink`.
- Other modules reach the User document through this barrel. The graph lists `api-keys` services (`api-keys`, `notices`, `owner-changes`, `resolver`), `personal-tokens`, and the `account` and `api-keys` integration tests.

## Notes
- Controllers must use `userService`, not the individual functions.
- `updateById`, `activate`, `deactivate` and `removeById` load the user by id and check the staff-role question first. `assignUserRole` and `revokeUserRole` check the grant itself.
- `account`-only operations (credentials, sign-up, the owner's own doors, the reaper) are deliberately kept out. They live in `accountUserService` in `../friends/account.ts`, so a sibling cannot reach a step that trusts its caller.
- `toAccount` is exposed through the service because the barrel never publishes a presenter function directly.
- `privacyFrontendLink` is re-exported for `account`'s setup mail, which is a person's first contact (GDPR Art. 14(3)(b)).
