---
source: src/modules/users/controllers/get-users.ts
source_sha256: 30281acae1bc1b553a6e67fd0f5a13718006646fa021609ed384b6e2b9d31f25
context_sha256: ec2096a8312b8ff0a5982bc1fd0a317d8086a5849672947455db143d4dd5ed09
generated_at: 2026-12-29T06:34:37.144642+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/controllers/get-users.ts

## Purpose
Controller for `GET /users` and `POST /users/search`, the admin listing and search of users. Parameters come from the query string or the request body. It builds a search controller that runs the user search and converts the results into list rows for the admin table.

## Key elements
- `searchUsersQuerySchema` (module-private): extends the orval-generated `SearchUsersBody` (from `@api/schemas.zod`) with the shared `pageSchema`, `pageSizeSchema` and `optionalBooleanSchema` (as `active`). All search endpoints therefore agree on what's legal. Absent values stay absent, because `normalizePagination` owns the defaults.
- `getUsers` (exported): the controller, created with `createSearchController({ entity: 'users', schema, runSearch })`. `runSearch`:
  1. Calls `userService.search(parsed)`.
  2. Passes the resulting `items` and the caller (`callerContextOf(request).caller`) to `userService.toUserListItems`.
  3. Returns `{ items: UserListItem[], meta: PaginatedMeta }`, with `meta` passed through unchanged.

## Relationships
- `@infrastructure/surfaces/create-search-controller`: provides `createSearchController`. The factory decodes the GET form's `page`/`pageSize` text. `active` reads its own schema.
- `@infrastructure/http/schemas`: supplies `pageSchema`, `pageSizeSchema` and `optionalBooleanSchema`.
- `@infrastructure/http/request`: `callerContextOf` extracts the caller from the request.
- `../services` (`userService`): `search` fetches the page, and `toUserListItems` builds the rows.
- `@infrastructure/persistence/search`: supplies the `PaginatedMeta` type for the result shape.
- `@types`: supplies the `UserListItem` type.
- `src/modules/users/routes.ts` is a graph neighbor. This file doesn't import it, and the routes presumably wire `getUsers` to the endpoints.

## Notes
- Rows are list items, not full records. The row's current role and the `actions` the caller's rank allows are read fresh by `userService.toUserListItems`. They are batched for the whole page, because `applyUserTransform`'s document serialization has no role to offer.
- The caller is always set because the route sits behind `requirePermission` (admin only).
- Further details are in `docs/modules/users.md#the-list-row`.
