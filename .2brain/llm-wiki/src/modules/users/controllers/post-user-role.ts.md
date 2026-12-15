---
source: src/modules/users/controllers/post-user-role.ts
source_sha256: 98fb712e34903fb6148638a68a34a00bc29516eda42cc67aa88c67e2c807d194
context_sha256: 9ed2fa4f2234be1fb2e735fddb33a4098ce8e1d69f646d723294e4693c13282b
generated_at: 2026-12-14T12:17:15.729138+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/controllers/post-user-role.ts

## Purpose
Express controllers for `POST /users/:id/assign-role` and `POST /users/:id/revoke-role`. The controllers validate input, hand off to `userService`, and write the response. Per the module doc, `userService` owns the 404, 403, 422 (a role name nobody can be given), 409 (repeat) and the audit row.

## Key elements
- **`postAssignRole`**: handler named `assignUserRole`. It reads the user id with `requireId` (not-found key `users.not-found`) and parses the body with `parseBody(AssignUserRoleBody, ...)`. It then calls `userService.assignUserRole(id, body.role, callerContext)`. The doc comment says the new role replaces the one the account holds.
- **`postRevokeRole`**: handler named `revokeUserRole`. It reads the id the same way, takes no body, and calls `userService.revokeUserRole(id, callerContext)`. It takes the account's staff role away.
- **`answer` (private)**: shared response step for both handlers.
  - If `refused(response, result)` reports the service refused, it stops, because the refusal has already been written.
  - Otherwise it runs `userService.toUserContract(result.data, caller)` to build the user with the flags this caller sees.
  - It then calls `answerAsResource(response, user, '/users/<id>')` and `successResponse(response, user, 200)`.
  - Rejections go to `catchAs(response, name)`.

## Relationships
- `src/infrastructure/http/controller.ts` supplies `namedHandler`, `parseBody`, `refused` and `catchAs`.
- `src/infrastructure/http/ids.ts` supplies `requireId`.
- `src/infrastructure/http/request.ts` supplies `callerContextOf`, which yields the caller context passed to the service and used for the contract.
- `src/infrastructure/http/preconditions.ts` supplies `answerAsResource`, which attaches the user's real tag and its resource location.
- `src/infrastructure/http/response.ts` supplies `successResponse`.
- `src/modules/users/services/index.ts` supplies `userService`.
- `src/modules/users/role-routes.ts` is the route wiring neighbor. Its code isn't shown here, so this page doesn't describe how it binds these handlers.
- `tests/contract/etag-on-every-answer-core.test.ts` is listed as a related neighbor, and the code sets the ETag/resource headers on success. `tests/broker/support/held-smtp.ts` is also a neighbor, but no interaction is visible in this file.

## Notes
- Both handlers return `Promise.resolve()` early when `requireId` or `parseBody` fails, because those helpers write the error response themselves.
- A successful call returns the updated user with status 200, not an empty body.
- The `done` parameter of `answer` is typed as `ReturnType<typeof userService.revokeUserRole>`, and `assignUserRole` results are passed to it as well.
