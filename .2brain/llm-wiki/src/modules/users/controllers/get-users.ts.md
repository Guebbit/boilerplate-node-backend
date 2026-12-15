---
source: src/modules/users/controllers/get-users.ts
source_sha256: aaa18fbae3b7daf6ef1178d144676316cd224c3c9592de7e5da9069ca41cceea
context_sha256: ec2096a8312b8ff0a5982bc1fd0a317d8086a5849672947455db143d4dd5ed09
generated_at: 2026-12-14T12:16:44.405864+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/controllers/get-users.ts

## Purpose
Controller for `GET /users` and `POST /users/search`: admin-only listing and searching of users, taking its parameters from query text or a request body. It runs the search through the user service and returns list rows (`UserListItem`) with pagination metadata.

## Key elements
- `searchUsersQuerySchema` (module-private): extends the generated `SearchUsersBody` and overrides three fields with shared http schemas: `page` (`pageSchema`), `pageSize` (`pageSizeSchema`) and `active` (`optionalBooleanSchema`). These coerce string query values. Absent values stay absent, because `normalizePagination` owns the defaults.
- `getUsers` (exported): built with `createSearchController` using `entity: 'users'`, the schema above and a `runSearch` callback. `runSearch` does two things:
  1. It calls `userService.search(parsed)` to get `{ items, meta }`.
  2. It passes `items` and the caller (from `callerContextOf(request).caller`) to `userService.toUserListItems`. It returns `{ items: UserListItem[], meta: PaginatedMeta }`.

## Relationships
- `src/infrastructure/surfaces/create-search-controller.ts`: supplies the controller factory. It receives the entity name, schema and `runSearch`.
- `src/infrastructure/http/schemas.ts`: provides `pageSchema`, `pageSizeSchema` and `optionalBooleanSchema`, so all search endpoints accept the same values.
- `src/infrastructure/http/request.ts`: `callerContextOf` extracts the caller from the request.
- `src/modules/users/services/index.ts`: exports `userService`, which `runSearch` uses to run the query and build the list rows.
- `src/infrastructure/persistence/search.ts`: provides the `PaginatedMeta` type for the result.
- `src/types/index.ts`: provides the `UserListItem` type.
- `src/modules/users/routes.ts`: the route layer that exposes this controller. The file itself doesn't show how it is wired.

## Notes
- Rows are list items, not full user records. Each row's current role and the `actions` allowed for the caller's rank are read fresh in `toUserListItems`, batched for the whole page. The comment says `applyUserTransform`'s document serialization can't provide the role.
- The caller is assumed to always be set because the route sits behind `requirePermission`. This file does no permission check of its own.
- Further documentation is referenced at `docs/modules/users.md#the-list-row`.
