---
source: src/modules/users/services/role.ts
source_sha256: e5633312230cd5a9670e1be023ac9ba69ac6ab320bb5f59b0291a6b0772744b1
context_sha256: 2cc014d050ef47fc25878f6b3eb0811f37497417b2269aece35930391bca92ed
generated_at: 2026-12-25T00:36:54.041032+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/role.ts

## Purpose
Defines the "role door" for users: `assignUserRole` and `revokeUserRole`, the only way an existing account gets or loses a staff role. Each call is a state change with its own check and audit row, so a repeat returns 409 instead of a second success. Authorization is judged by the `assign:Role` grant, not by `access`'s protection of staff accounts. Concurrent callers naming different roles both succeed and the last write wins, because there is no `If-Match` fence.

## Key elements
- `assignUserRole(id, role, context)` loads the user and returns 404 if it is missing. It then asks `accessService.grantRefusalAudited` whether the caller may grant the role. A refusal is audited as a failed `access.role.assigned` and mapped through `roleRefusalReject`. It returns 409 `USER_ROLE_ALREADY_ASSIGNED` if the account already holds the role. Otherwise it writes the role, audits success, and returns 200 with the saved user.
  - Other outcomes (from the doc comment): 403 `ROLE_MANAGEMENT_REQUIRED` for a caller without `assign:Role`, and 422 for a role nobody can be given.
- `revokeUserRole(id, context)` loads the user and returns 404 if it is missing. It re-checks `assign:Role` (unless `context.caller.system`) and returns `roleManagementRequired()` on failure. It returns 409 `USER_ROLE_NOT_ASSIGNED` if the account holds no role. Otherwise it revokes the role, audits `auditRoleRevoked` with the previously held role, and returns 200 with the saved user.
- `writeRole(user, membership)` is internal and unexported. In one `withTransaction` it marks `updatedAt` modified, saves the user, and publishes `user.role_changed` via `announceWithin`. It also runs the supplied membership write in the same session. After the commit it calls `nudgeOutbox()`.
- `heldRoleOf(user)` reads the account's tenant role from `accessService.rolesOf` for `DEPLOYMENT_TENANT_ID`. It returns `null` if there is none.
- `conflict(code, messageKey)` builds a 409 reject with a translated message.

## Relationships
- **`@modules/access` / `access/services`**: `accessService` supplies `rolesOf`, `grantRefusalAudited`, `assignRole`, `revokeRole`, `auditRoleAssigned` and `auditRoleRevoked`. `roleManagementRequired` also comes from here.
- **`./role-refusal`**: `roleRefusalReject` turns a grant refusal into a response.
- **`../repository`, `../model`, `../events`**: `userRepository` provides `findById` and `save`. `UserDocument` is the document type. `USER_ROLE_CHANGED` is the outbox event name.
- **`@kernel/ability`**: `holds` is used for the `assign:Role` check on revoke.
- **`@kernel/access/tenant`**: `DEPLOYMENT_TENANT_ID` is the tenant used for all role reads and writes.
- **`@kernel/outbox`**: `announceWithin` and `nudgeOutbox` handle the transactional event.
- **`@infrastructure/runtime/database`**: `withTransaction` provides the transaction.
- **`@infrastructure/http/response`**: `generateReject` and `generateSuccess` build the responses.
- **`@infrastructure/i18n`**: `t` translates the message keys.

## Notes
- The membership holds the role, which Mongoose cannot see change. `writeRole` therefore calls `markModified('updatedAt')` so the user's `editRevision` still moves.
- The audit rows for a successful assign or revoke are written only after the transaction commits. The refused-grant audit happens before any write.
- Role comparison on assign is case-insensitive, because held roles are stored lower-cased.
- A missing user is returned as a 404 reject, not thrown, because a thrown miss is indistinguishable from a database error.
- The revoke check duplicates one the route already makes (and audits), so the door can't be reached around it.
- The id that is written and audited comes from the loaded account, not from the text the caller sent.
- `writeRole` is deliberately unpublished. A sibling module that used it could re-role an account without checking the caller's permission.
