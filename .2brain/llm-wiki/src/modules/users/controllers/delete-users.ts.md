---
source: src/modules/users/controllers/delete-users.ts
source_sha256: 128c8bf9eb264c4602d2c0f332568bb59bcbdb7230614fe559bd050c497eab64
context_sha256: aea993680d8d76e486dc6a504692e2a61033a7448cde8b423dc2c74e8504a418
generated_at: 2026-12-14T12:16:19.618217+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/controllers/delete-users.ts

## Purpose
Defines the controller for `DELETE /users/:id` and its `/hard` form. It is an admin-only soft or hard delete of a user, selected by path id. The file only configures a shared delete-controller factory for the `user` entity.

## Key elements
- **`deleteUsers`**: the exported controller, built with `createDeleteController`. Its configuration is:
  - `entity: 'user'`.
  - `remove(id, hardDelete, request)`: calls `userService.removeById(id, hardDelete, callerContextOf(request))`.
  - `notFoundKey: 'users.not-found'`: the key used when the user doesn't exist.

## Relationships
- **`src/infrastructure/surfaces/create-delete-controller.ts`**: supplies `createDeleteController`, which builds the controller from the `entity`, `remove` and `notFoundKey` options.
- **`src/infrastructure/http/request.ts`**: supplies `callerContextOf`, which turns the request into the caller context passed to the service.
- **`src/modules/users/services/index.ts`**: supplies `userService`, whose `removeById` does the deletion.
- **`src/modules/users/routes.ts`**: a graph neighbor of this file. The file itself doesn't show how the route is wired.

## Notes
- `?hardDelete=true` deletes permanently. Without it, the delete is soft.
- Hard delete runs every registered `personalData.erase` hook in one transaction. The hooks are deliberately not listed here, so the list can't go stale. The generated neighbourhood diagram on the users docs page shows them (`docs/modules/users.md#its-neighbourhood`).
- Only `?hardDelete=true` discharges an Art. 17 erasure request. `userService.removeById` records in its audit action which kind of delete happened, so the audit trail can answer that later.
- See `docs/modules/users.md#soft-delete-vs-erasure` for background.
