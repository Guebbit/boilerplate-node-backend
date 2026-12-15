---
source: src/modules/users/controllers/post-user-restore.ts
source_sha256: 1e602a5bb158282cafe9b7aa19f1782a3cb5f6b3e827bedd8a64bc13fbaeb80a
context_sha256: c7e0631d6baedb65bd770cb50f7ebb305fb48a7b11ad2a64c44fe818b07f826c
generated_at: 2026-12-14T12:17:01.778639+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/controllers/post-user-restore.ts

## Purpose
Controller for `POST /users/:id/restore`, which lets an admin undo a soft delete of a user. It configures a shared restore-controller factory with user-specific behavior instead of implementing the HTTP handling itself.

## Key elements
- `restoreUsers`: the exported controller, built with `createRestoreController`. Its configuration is:
  - `entity: 'user'`
  - `restore`: calls `userService.restoreById(id, callerContextOf(request))`.
  - `present`: calls `userService.toUserContract(user, callerContextOf(request).caller)` to shape the response.
  - `notFoundKey: 'users.not-found'`
  - `basePath: '/users'`

## Relationships
- `src/infrastructure/surfaces/create-restore-controller.ts`: provides the `createRestoreController` factory that builds the handler from this config.
- `src/infrastructure/http/request.ts`: provides `callerContextOf`, which extracts the caller context from the request. It is used in both `restore` and `present`.
- `src/modules/users/services/index.ts`: provides `userService`, whose `restoreById` and `toUserContract` do the actual work.
- `src/modules/users/routes.ts`: the users route module, which presumably registers `restoreUsers` for the endpoint. This file doesn't show that wiring.

## Notes
- The doc comment says the endpoint returns 409 when the account is not deleted. That behavior isn't visible here, so it is presumably handled by the factory or the service.
- `userService.restoreById` owns the `ADMIN_USER_RESTORED` audit emit, so the controller doesn't emit it.
- Background on soft delete versus erasure is in `docs/modules/users.md#soft-delete-vs-erasure`.
