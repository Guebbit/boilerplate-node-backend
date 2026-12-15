---
source: src/modules/users/controllers/post-user-activation.ts
source_sha256: 97d11c8eeace4934bb87bdb58e501b5215bebad0471f0fe492eb282e318979aa
context_sha256: b0071aa47edbbf46173ed542af34c55d35e166a8730794ca457ebeed093ec3d5
generated_at: 2026-12-14T12:16:56.520974+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/controllers/post-user-activation.ts

## Purpose
Express controllers for `POST /users/:id/activate` and `POST /users/:id/deactivate`, which let staff switch an account on or off. The controllers are thin. `userService` owns the 404, the 403 for a staff account, the 409 for a repeat, and the audit row.

## Key elements
- `switchHandler(name, move)` is a private factory shared by both endpoints. It builds a named handler that does the following:
  1. Reads the id with `requireId`, using the `users.not-found` error key. It stops if the id is missing.
  2. Builds the caller context with `callerContextOf`.
  3. Calls the service move and returns early if `refused(response, result)` reports a refusal.
  4. Converts `result.data` with `userService.toUserContract`.
  5. Sets the resource tag with `answerAsResource(response, user, '/users/<id>')`.
  6. Sends a 200 through `successResponse`.
  7. Routes any error through `catchAs(response, name)`.
- `postActivate` is the `POST /users/:id/activate` handler, with operationId `activateUserById`. It calls `userService.activate`.
- `postDeactivate` is the `POST /users/:id/deactivate` handler, with operationId `deactivateUserById`. It calls `userService.deactivate`.

## Relationships
- `src/infrastructure/http/controller.ts` supplies `namedHandler` (wraps the handler under its operationId), `catchAs` (error handling and logging) and `refused` (detects a refused service result and answers it).
- `src/infrastructure/http/ids.ts` supplies `requireId`, which extracts and validates the `:id` param.
- `src/infrastructure/http/request.ts` supplies `callerContextOf`, which builds the caller context passed to the service.
- `src/infrastructure/http/response.ts` supplies `successResponse`, which sends the 200 body.
- `src/infrastructure/http/preconditions.ts` supplies `answerAsResource`, which attaches the user's tag and resource location to the response.
- `src/modules/users/services/index.ts` supplies `userService`: `activate`, `deactivate` and `toUserContract`.
- `src/modules/users/routes.ts` is a graph neighbor of this file. Presumably it mounts `postActivate` and `postDeactivate` on the two routes.

## Notes
- The `name` argument is the operationId. It names the handler and also appears in the error log.
- The handler returns `Promise.resolve()` when the id is invalid. `requireId` has already written the response in that case.
- Both endpoints return the full user contract with status 200, not an empty body.
- More detail is in `docs/modules/users.md#activating-and-deactivating`.
