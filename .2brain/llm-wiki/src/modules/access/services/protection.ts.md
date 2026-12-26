---
source: src/modules/access/services/protection.ts
source_sha256: 37ec685f480ca1b2594d841b090977b433cb257e983e88bef2704a3b7e8f6fad
context_sha256: bf3be3893dfd3acdb778aec05439dcbfecf75dfc8e8343d1f6804529d6b8166a
generated_at: 2026-12-24T23:51:18.449525+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/services/protection.ts

## Purpose
Implements the "protection of people" rule. An account that holds a staff role can be changed only by a holder of `assign:Role`. This file also builds the refusal (a `403 ROLE_MANAGEMENT_REQUIRED` envelope) and records it in the audit trail when a caller is denied.

## Key elements
- `ROLE_PROTECTED_REASON` (`'role_protected'`): the `metadata.reason` value written on the `security.forbidden` audit row.
- `holdsStaffRole(userId)`: true if the user has any membership rows. It reads fresh from `membershipsOf` rather than from a session, because the person asked about is the account's owner, not the requester.
- `staffHoldersAmong(userIds)`: the batched version. It makes two `rolesOfMany` queries (tenant, using `DEPLOYMENT_TENANT_ID`, and platform) and returns a `Set` of the ids that hold a staff role.
- `canChangeAccount(context, accountId)`: decides whether the caller may change the account.
  - It returns `true` without a lookup if the caller is the system actor or holds `assign:Role`.
  - Otherwise it calls `holdsStaffRole(accountId)` and passes the result to the domain's `mayChangeAccount`.
  - The caller's own account is judged like any other.
- `roleManagementRequired()`: builds the `403` reject with `ERROR_CODES.ROLE_MANAGEMENT_REQUIRED` and the translated message `generic.error-role-management-required`.
- `roleProtectedRefusal(context, accountId)`: returns `undefined` if the change is allowed. If it is denied, it calls `auditForbidden` and returns `roleManagementRequired()`.

## Relationships
- **`../domain` (`mayChangeAccount`)**: the pure policy decision. This file supplies the caller's `holdsAssignRole` fact and the target's `holdsStaffRole` fact.
- **`./memberships`**: `membershipsOf` and `rolesOfMany` are the data source for staff-role checks.
- **`@kernel/ability`**: `holds(...)` checks whether the caller holds `assign:Role`.
- **`@kernel/access/tenant`**: `DEPLOYMENT_TENANT_ID` scopes the tenant-level role lookup.
- **`@infrastructure/observability/forbidden`**: `auditForbidden` records the refusal.
- **`@infrastructure/http/response`**: `generateReject` and `ResponseReject` build the 403 envelope.
- **`@infrastructure/i18n`**: `t` translates the error message.
- **`@types` (`CallerContext`)**: the type of the caller argument.
- **`@api/error-codes`**: supplies `ROLE_MANAGEMENT_REQUIRED`.

## Notes
- `canChangeAccount` is meant to be asked after the route's own permission check. A moderator who may erase accounts can erase customers but not the administrator.
- The caller is deliberately required, not optional, because a missing caller would have to answer yes or no, and a default "yes" would make the protection fail open. Paths with no request behind them, such as self-erasure, do not call it.
- A key or a personal token is judged as its owner, and no token holds `assign:Role`.
- The audit row sets `tenantRule: true` in its metadata. The platform operator's incident view (audit-logs) keys on this marker, not on `reason`, to leave such rows out.
- `staffHoldersAmong` is meant for the inactivity reaper and users list pages.
