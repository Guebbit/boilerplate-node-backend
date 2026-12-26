---
source: src/modules/users/services/read.ts
source_sha256: 4c0451f1c788d877dd8943cb989c03e5f9f13e1164b5889dfe8833a7f5ea0032
context_sha256: bc856d42276071e8e71eb4bd140b580eaec1de610e4796f3169d01fb4dda3885
generated_at: 2026-12-25T00:36:23.643522+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/read.ts

## Purpose
Read-side service for users: admin search, single-document lookups, and helpers that turn loaded user documents or list rows into the contract shapes (`User`, `UserListItem`) with the caller's permitted actions attached.

## Key elements
- `search(filters)`: Admin-panel user search. Delegates to `userRepository.search(filters, UNSCOPED)`. It returns `{ items: UserWire[], meta: PaginatedMeta }`. `active` is an ordinary searchable filter, independent of `deletedAt`. There is no tenant filter.
- `getById(id?)`: Returns the `UserDocument`, or `undefined` when the id is missing or no user is found.
- `StaffContact` (interface): `{ id, email, locale }`, one staff member a notice can reach.
- `staffContacts(ids)`: Returns `[]` for empty input. Otherwise it calls `userRepository.findStaffContacts(ids)` and maps the results to `StaffContact`. A missing locale falls back to `getDefaultLocale()`. The repository call narrows to live, enabled staff with an authenticator app armed, and other accounts are silently dropped.
- `toUserContract(user, caller)`: Builds the contract `User` for one loaded document. It resolves the current roles with `accessService.rolesOf(id, DEPLOYMENT_TENANT_ID)`, computes actions with `userActionsFor`, and passes everything to `presentUser`.
- `toUserListItems(rows, caller)`: Batch version for a page of `UserWire` rows. It makes one `rolesOfMany` query and one `staffHoldersAmong` query, with no per-row lookups. Each row goes through `presentUserListItem` with actions from `userActionsFor`.
- `findByEmail(email)`: Calls `userRepository.findOneWithCredentials({ email })`. It resolves to the document, or `null` when no account has that address.

## Relationships
- `src/modules/users/repository.ts` (`userRepository`): the data source for `search`, `getById`, `staffContacts` and `findByEmail`.
- `src/infrastructure/persistence/create-repository.ts` (`UNSCOPED`) and `src/infrastructure/persistence/search.ts` (`PaginatedMeta`): `search` passes the scope marker and uses the result type.
- `src/modules/access/index.ts` (`accessService`): supplies roles and staff-holder information. `src/kernel/access/tenant.ts` supplies `DEPLOYMENT_TENANT_ID` for those role lookups.
- `src/modules/users/presenter.ts` (`presentUser`, `presentUserListItem`): shapes the output.
- `src/modules/users/services/actions.ts` (`userActionsFor`): computes the per-row actions for the caller.
- `src/modules/users/model.ts`: provides the `UserDocument` and `UserWire` types.
- `src/infrastructure/i18n/index.ts`: `getDefaultLocale` supplies the locale fallback in `staffContacts`.
- `@types` (`Caller`, `SearchUsersRequest`, `User`, `UserListItem`): the contract types used throughout.
- `src/modules/users/services/index.ts` sits next to this file in the services folder. It is a graph neighbor, but the content shown does not show how the two connect.

## Notes
- The user document holds no role of its own. Roles always come fresh from the membership store, using the deployment tenant id.
- `findByEmail` deliberately includes credentials. Its callers (reset-request and setup-request) push a token onto the document, and `select: false` would otherwise leave that field undefined.
- `toUserListItems` returns the smaller `UserListItem`, not the full `User`. The full record comes from the audited detail read.
- Tenancy is not handled here. The users model has no tenant field, and a tenant is a database of its own.
