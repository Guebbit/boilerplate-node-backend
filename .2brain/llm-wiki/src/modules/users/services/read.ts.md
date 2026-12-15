---
source: src/modules/users/services/read.ts
source_sha256: 4c0451f1c788d877dd8943cb989c03e5f9f13e1164b5889dfe8833a7f5ea0032
context_sha256: 8d7dc64623fad381eb0dbb4c949491fe4c81d3946deb6184ad70e72e81ec9ba2
generated_at: 2026-12-14T12:23:47.686952+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/read.ts

## Purpose
Read-side service for the users module. It covers admin search, single-document lookups, staff-contact resolution, and the functions that turn loaded user documents into the contract shapes (`User`, `UserListItem`) with per-caller `actions`.

## Key elements
- **`search(filters)`**: Runs `userRepository.search` with `UNSCOPED`. It returns `{ items: UserWire[], meta: PaginatedMeta }`. `active` is an ordinary searchable column here, independent of `deletedAt`. No tenant filter is applied.
- **`getById(id?)`**: Returns the `UserDocument`. It returns `undefined` if no id is given or nothing is found.
- **`StaffContact`**: Interface with `{ id, email, locale }`.
- **`staffContacts(ids)`**: Returns `[]` for empty input. Otherwise it calls `userRepository.findStaffContacts(ids)` and maps each result to a `StaffContact`. The locale falls back to `getDefaultLocale()`. The doc comment says the repository narrows candidates to live, enabled accounts with an authenticator app armed, and leaves out everyone else.
- **`toUserContract(user, caller)`**: Fetches the user's current roles via `accessService.rolesOf(id, DEPLOYMENT_TENANT_ID)`. It then builds the `User` with `presentUser`, passing the tenant role and the `actions` from `userActionsFor`.
- **`toUserListItems(rows, caller)`**: Batch version for a page of `UserWire` rows. It uses `rolesOfMany` and `staffHoldersAmong`, so it makes no per-row lookups. Each row becomes a `UserListItem` via `presentUserListItem`.
- **`findByEmail(email)`**: Calls `userRepository.findOneWithCredentials({ email })`. The result is a document, or `null`/`undefined` when no account matches.

## Relationships
- **`../repository`**: `userRepository` handles `search`, `findById`, `findStaffContacts` and `findOneWithCredentials`.
- **`@infrastructure/persistence/create-repository`**: Provides the `UNSCOPED` scope marker.
- **`@infrastructure/persistence/search`**: Provides the `PaginatedMeta` type.
- **`@modules/access`**: `accessService` supplies roles (`rolesOf`, `rolesOfMany`) and staff-holder checks (`staffHoldersAmong`).
- **`@kernel/access/tenant`**: Provides `DEPLOYMENT_TENANT_ID`, used for role lookups.
- **`@infrastructure/i18n`**: Provides `getDefaultLocale`, the fallback locale for staff contacts.
- **`../presenter`**: Provides `presentUser` and `presentUserListItem`.
- **`./actions`**: `userActionsFor` computes the `actions` for a user relative to the caller.
- **`../model`**: Provides the `UserDocument` and `UserWire` types.
- **`@types`**: Provides `Caller`, `SearchUsersRequest`, `User` and `UserListItem`.

## Notes
- The users model has no tenant field, and a tenant is a separate database. That is why `search` has no tenant filter.
- A user document holds no role of its own. Roles are always resolved fresh from the membership store.
- `findByEmail` includes credentials on purpose. Its callers (reset-request and setup-request) push a token onto the document straight away, and a `select: false` credentials field would leave that undefined.
- The list rows are a smaller shape than `User`. Full detail comes from the audited detail read.
