---
source: src/modules/access/services/protection.ts
source_sha256: 32ebdb0e6192c86ec2193c8af129ce5a2bca9b5386cb027d6ceb4860cf9e42a2
context_sha256: bf3be3893dfd3acdb778aec05439dcbfecf75dfc8e8343d1f6804529d6b8166a
generated_at: 2026-12-19T06:16:27.878482+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/services/protection.ts

## Purpose
Enforces "protection of people": an account that holds a staff role may only be changed by a holder of `assign:Role`. It provides the checks and the refusal envelope services use before modifying another account. The module header also mentions flagging a money step on one's own order in the audit trail, but no code for that is in this file.

## Key elements
- `ROLE_PROTECTED_REASON` (`'role_protected'`): the `metadata.reason` value written on the `security.forbidden` audit row for this refusal.
- `holdsStaffRole(userId)`: true if the user has any membership rows (site or installation). It reads membership rows fresh instead of using a session, because it is asked about the account's owner, who is not the one making the request.
- `staffHoldersAmong(userIds)`: the batched version of `holdsStaffRole`. It runs two queries, one for the deployment tenant and one for the platform, and returns a `Set` of the ids that hold a staff role.
- `canChangeAccount(context, accountId)`: decides whether the caller may change the account.
  - It returns `true` without a lookup for the system actor or for a holder of `assign:Role`.
  - Otherwise it looks up whether the target holds a staff role and passes that to `mayChangeAccount`.
  - The caller's own account is judged like any other.
- `roleManagementRequired()`: builds the `403 ROLE_MANAGEMENT_REQUIRED` response with the i18n message `generic.error-role-management-required`.
- `roleProtectedRefusal(context, accountId)`: wraps `canChangeAccount`. It resolves to `undefined` if the change is allowed. Otherwise it calls `auditForbidden` (target type `user`, with `reason: 'role_protected'` and `tenantRule: true`) and resolves to the 403 envelope.

## Relationships
- `src/modules/access/domain/index.ts` (which exposes `mayChangeAccount`) and `src/modules/access/domain/protection.ts`: `mayChangeAccount` holds the actual decision rule. This file supplies its inputs: `holdsAssignRole` and `holdsStaffRole`.
- `src/modules/access/services/memberships.ts`: `membershipsOf` and `rolesOfMany` provide the membership data.
- `src/kernel/ability.ts`: `holds(caller, 'assign', 'Role')` checks the permission.
- `src/kernel/access/tenant.ts`: `DEPLOYMENT_TENANT_ID` scopes the tenant-role query in `staffHoldersAmong`.
- `src/infrastructure/observability/forbidden.ts`: `auditForbidden` records the refusal.
- `src/infrastructure/http/response.ts`: `generateReject` and `ResponseReject` build the 403.
- `src/infrastructure/i18n/index.ts`: `t` translates the error message. `src/infrastructure/i18n/context.ts` is a neighbor of the i18n layer.
- `src/types/index.ts` and `src/types/auth-context.ts`: provide the `CallerContext` type.
- `src/modules/users/services/role.ts`, `src/modules/users/services/role-refusal.ts` and `src/modules/access/services/index.ts` sit in the neighbor graph. This file does not import them, so any dependency is on their side.

## Notes
- The check runs after the route's own permission check. For example, a moderator who may erase accounts can erase customers but not the administrator.
- The caller is deliberately required, not optional, so the protection cannot fail open. Paths with no request behind them, such as self-erasure, do not call it.
- The `tenantRule: true` marker is what the platform operator's incident view (audit-logs) uses to leave these rows out. It does not key on `reason`.
- A staff member without `assign:Role` cannot change their own account. An API key cannot change the account of the person who minted it.
