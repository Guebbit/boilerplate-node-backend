---
source: src/modules/access/services/protection.ts
source_sha256: 0f633e1845e76c56d099c5b710840d76ff143b3c00ae9c1332de577cdb791396
context_sha256: db51e2c22c88854ed9983d3d80ab3d46b21d0d8bb5638393ea226f3be4b92cf4
generated_at: 2026-12-14T11:08:16.806466+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/services/protection.ts

## Purpose

Implements "the protection of people": an account that holds a staff role may only be changed by a holder of `assign:Role`. It provides the check, the 403 envelope returned on refusal, and an audit record of blocked attempts. Money steps on one's own order are mentioned in the module doc as flagged in the audit trail, but no such code is in this file.

## Key elements

- `ROLE_PROTECTED_REASON` (`'role_protected'`): the `metadata.reason` written on a `security.forbidden` row when the refusal is because the account holds a staff role.
- `TENANT_REFUSAL_REASONS`: the reasons written by the tenant's own rules, which the platform operator's incident view leaves out. It currently contains only `ROLE_PROTECTED_REASON`.
- `holdsStaffRole(userId)`: true if the person has any membership rows (site or installation). It reads fresh from the database rather than a session, because it is asked about the owner of an account, not the requester.
- `staffHoldersAmong(userIds)`: the batched version of `holdsStaffRole`. It uses two queries (tenant roles under `DEPLOYMENT_TENANT_ID`, platform roles with a `null` tenant) and returns a `Set` of ids that hold a staff role.
- `canChangeAccount(context, accountId)`: decides whether the caller may change the account. It returns `true` without a lookup for the system actor or a holder of `assign:Role`. Otherwise it looks up whether the target holds a staff role and passes the result to the domain rule `mayChangeAccount`.
- `roleManagementRequired()`: builds the `403` `ROLE_MANAGEMENT_REQUIRED` reject envelope with a translated message (`generic.error-role-management-required`).
- `roleProtectedRefusal(context, accountId)`: returns `undefined` to carry on, or the 403 envelope. Before returning the envelope it calls `auditForbidden` with `targetType: 'user'`, the `targetId`, and the `role_protected` reason.

## Relationships

- `src/modules/access/domain/index.ts` (and `src/modules/access/domain/protection.ts`): supplies the pure rule `mayChangeAccount`, which this file feeds with `{ holdsAssignRole }` and `{ holdsStaffRole }`.
- `src/modules/access/services/memberships.ts`: `membershipsOf` and `rolesOfMany` provide the membership reads.
- `src/kernel/ability.ts`: `holds` checks whether the caller holds `assign:Role`.
- `src/kernel/access/tenant.ts`: provides `DEPLOYMENT_TENANT_ID` for the tenant-role query.
- `src/infrastructure/http/response.ts`: `generateReject` and `ResponseReject` build the 403 envelope.
- `src/infrastructure/i18n/index.ts`: `t` translates the error message.
- `src/infrastructure/observability/forbidden.ts`: `auditForbidden` records the failed forbidden-attempt row.
- `src/types/index.ts` (and `src/types/auth-context.ts`): `CallerContext`, the caller type that `canChangeAccount` and `roleProtectedRefusal` require.
- The neighbor list also includes `src/modules/users/services/role.ts`, `src/modules/users/services/role-refusal.ts`, `src/modules/audit-logs/service.ts`, `src/modules/access/services/index.ts`, and `src/infrastructure/i18n/context.ts`. These are likely consumers or related code, but their usage is not visible in this file.

## Notes

- The caller is deliberately required, not optional, so the protection cannot fail open. Paths with no request behind them (self-erasure) do not call this check.
- The check is meant to be asked after the route's own permission key. A moderator who may erase accounts can erase customers but not an administrator.
- The caller's own account is judged like any other. Staff without `assign:Role` cannot change their own account, and a key cannot change its minter's.
- `canChangeAccount` skips the DB lookup when the caller already passes for the worst case (a staff target).
- The audit call is not awaited, so `roleProtectedRefusal` does not wait for it before returning the envelope.
