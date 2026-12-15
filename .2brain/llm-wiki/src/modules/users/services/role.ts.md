---
source: src/modules/users/services/role.ts
source_sha256: 4e6f2874f434c777d388b4ba334661d3b3776c8f7d691332a8cc7c0f6bab47c5
context_sha256: 7df7e7a73cf58cf430307606bfcf5fb8e4758fe9da6c14b9af5b1839375f7989
generated_at: 2026-12-14T12:24:54.491549+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/role.ts

## Purpose
Implements the "role door" for users: `assignUserRole` and `revokeUserRole`, the only way an existing account gets or loses a staff role. Each is a distinct state change with its own check and audit row, so repeating one returns a 409 instead of a second success. Authorization is judged by the `assign:Role` grant, not by `access`'s protection of staff accounts.

## Key elements
- `assignUserRole(id, role, context)` — loads the user, runs an audited grant-refusal check, compares the role against the one currently held, then writes the role and audits success. Returns:
  - 404 if the user is missing.
  - A refusal reject (via `roleRefusalReject`) if the grant is refused. Per the doc comment, this covers 403 `ROLE_MANAGEMENT_REQUIRED` and 422 for a role nobody can be given.
  - 409 `USER_ROLE_ALREADY_ASSIGNED` if the account already holds the role.
  - 200 with the saved user otherwise.
- `revokeUserRole(id, context)` — loads the user, re-checks that the caller is a system caller or holds `assign:Role` (otherwise `roleManagementRequired()`), then revokes the role and audits it. Returns 409 `USER_ROLE_NOT_ASSIGNED` when no role is held.
- `heldRoleOf` (private) — reads the account's tenant role via `accessService.rolesOf` for `DEPLOYMENT_TENANT_ID`.
- `conflict` (private) — builds a 409 reject from an error code and a locale message key.
- `writeRole` (private, `@internal`) — in one `withTransaction`, marks `updatedAt` modified, saves the user, then runs the membership write on the same session.

## Relationships
- `@modules/access` (`accessService`, `roleManagementRequired`) does the role work: `rolesOf`, `grantRefusalAudited`, `assignRole`, `revokeRole`, `auditRoleAssigned`, `auditRoleRevoked`.
- `./role-refusal` supplies `roleRefusalReject`, which turns a grant refusal into a response.
- `../repository` (`userRepository`) supplies `findById` and `save(user, session)`. `../model` supplies the `UserDocument` type.
- `@infrastructure/runtime/database` supplies `withTransaction`.
- `@infrastructure/http/response` supplies `generateReject` and `generateSuccess`.
- `@infrastructure/i18n` supplies `t` for message text.
- `@kernel/ability` supplies `holds`. `@kernel/access/tenant` supplies `DEPLOYMENT_TENANT_ID`.
- `@types` supplies `CallerContext`.
- `@api/error-codes` supplies `ERROR_CODES` and `ErrorCode`.

## Notes
- The write is not fenced by `If-Match`. Two callers naming different roles both succeed, and the last write wins.
- The loaded account's id (`user.id`) is what gets written and audited, never the text the caller sent.
- `writeRole` marks `updatedAt` modified because the role lives in the membership, which Mongoose can't see change. Without this, the user's `editRevision` wouldn't move.
- Audit rows for a successful assign or revoke are emitted only after the transaction commits. A refused grant is audited before anything is written.
- Held roles are stored lower-cased, so the already-assigned check compares `role.toLowerCase()`.
- Missing users are returned as a 404 reject, not thrown. A thrown miss can't be told apart from a database error.
- `revokeUserRole` repeats the `assign:Role` check that the route already makes, so the door can't be reached around the route.
- `writeRole` is deliberately unexported. A sibling could otherwise re-role an account without checking the caller's permission.
