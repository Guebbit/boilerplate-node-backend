---
source: src/modules/users/controllers/update-user.ts
source_sha256: 5667381b96b4329cb0fb5d8f281d272f88697182700ee5f58aac44a8c8ba9129
context_sha256: 794c903c96f56593f8668e67df1ef5e15139df328a2d8f3532f0b552942cd702
generated_at: 2026-12-14T12:17:45.246422+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/controllers/update-user.ts

## Purpose
Defines the HTTP controllers for `PUT /users/:id` (replace) and `PATCH /users/:id` (merge). Both are produced by the shared `createUpdateController` factory and sit on top of `userService.updateById`. Activation changes (`active`) are deliberately excluded and are handled by `POST /users/:id/activate` and `/deactivate`.

## Key elements
- **`replaceUser`** and **`updateUser`**: exports destructured from `createUpdateController(...)` (`replace` and `update` respectively). They are the PUT and PATCH handlers.
- **Controller config**:
  - `versioned: true`, `entity: 'user'`, `notFoundKey: 'users.not-found'`.
  - `replaceSchema` is `ReplaceUserByIdBody` and `patchSchema` is `UpdateUserByIdBody`. Both are extended so `locale` is wrapped in `wellFormedLocale(...)`.
  - `keptWhenOmitted: ['imageUrl']`: a PUT that omits the avatar keeps the current one, because clients cannot send it back.
  - `update(id, changes, request)`: calls `userService.updateById` with `{ ...changes, ...image }` and the caller context, inside `writeWithUploadedImage`.
  - `present(user, request)`: returns `userService.toUserContract(user, caller)`.

## Relationships
- `@infrastructure/surfaces/create-update-controller`: provides the factory that builds both handlers.
- `@infrastructure/http/request`: `callerContextOf(request)` supplies the caller context for the service call and for presenting the response.
- `@infrastructure/http/uploads`: `writeWithUploadedImage` handles an uploaded image and passes the resulting image fields to the write.
- `@infrastructure/http/schemas`: `wellFormedLocale` refines the `locale` field of both body schemas.
- `../services` (`userService`): `updateById` does the merge and writes the audit record. `toUserContract` shapes the response.
- `src/modules/users/routes.ts`: this is where the handlers are mounted. This page doesn't show that wiring.

## Notes
- The service performs the field merge and the audit itself, so the controller adds no merge or audit logic.
- The base body schemas (`ReplaceUserByIdBody`, `UpdateUserByIdBody`) are imported from `@api/schemas.zod`.
- Further pipeline details are in `docs/modules/users.md#the-pipeline`.
