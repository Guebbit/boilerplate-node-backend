---
source: src/modules/users/controllers/get-user.ts
source_sha256: 0b7025f4ed09d1655e1bea944d0076c472cc9e719c129a7527fb13c486084b67
context_sha256: 9da3226a4b24e79e76e2bd46ac4a434162ca184061cb12bfad9b03ba2f5068c9
generated_at: 2026-12-14T12:16:32.658524+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/controllers/get-user.ts

## Purpose
Controller for `GET /users/:id`. It returns a single user by path id and is admin only. It builds the controller from the shared item-controller factory. It also records a staff-read audit entry whenever a user is found.

## Key elements
- `getUserItem`: the exported controller, created with `createItemController`. Its config is:
  - `entity: 'user'`
  - `notFoundKey: 'users.not-found'`
  - `fetch(id, request)`, which does the work below.
- `fetch` flow:
  1. Calls `userService.getById(id)`.
  2. If there is no user, returns `undefined`, which the factory handles using `notFoundKey`.
  3. Otherwise calls `recordStaffRead` with these fields:
     - `key: 'read:User'`
     - `action: usersAuditActions.ADMIN_USER_VIEWED`
     - `targetType: 'user'`
     - `targetId: id`
     - `subjectId: id`
  4. Returns `userService.toUserContract(user, callerContextOf(request).caller)`.

## Relationships
- `src/infrastructure/surfaces/create-item-controller.ts`: provides `createItemController`, which wraps the `fetch` function and the entity and not-found settings.
- `src/modules/users/services/index.ts`: provides `userService`, which supplies `getById` and `toUserContract`.
- `src/kernel/staff-read.ts`: provides `recordStaffRead`, which logs the admin read.
- `src/modules/users/audit.ts`: provides `usersAuditActions`, which is the source of the audit action name passed to `recordStaffRead`.
- `src/infrastructure/http/request.ts`: provides `callerContextOf`, which extracts the caller from the request.
- `src/modules/users/routes.ts`: a graph neighbor. This file doesn't import or reference it, so the route wiring is not visible here.

## Notes
- The audit entry is recorded only when the user exists. Not-found reads are not recorded.
- `toUserContract` reads the caller's current role fresh from the membership store, because the user document holds no role of its own. The file's comment says this costs one extra indexed lookup per read.
- The admin-only restriction is not enforced in this file. It is presumably applied elsewhere, such as in the route or factory.
- See `docs/modules/users.md#the-pipeline` for the pipeline context.
