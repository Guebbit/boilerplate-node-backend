---
source: src/modules/access/services/memberships.ts
source_sha256: 9c7329fc2536aaba3450db116ba38e057b4472312328553ef1982f7c0dfdbd8a
context_sha256: 67d15d8f37ae2705bf438b70435fa8308d9c4024bc43ebd64f46c6156198c4bf
generated_at: 2026-12-14T11:07:59.421086+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/services/memberships.ts

## Purpose
The membership half of the access model: tenants, who holds which role in which place (tenant or platform scope), and the writes that change it. A role lives only in the membership row; the user document holds none. This file wraps the repositories with grant/revoke rules and audit recording.

## Key elements
- `ensureTenant(slug, name, id?)` – upserts a tenant by lowercased slug. Only `bootstrapAccess` passes an `id`.
- `membershipsOf(userId)` – all memberships a user holds.
- `membershipIn(userId, tenantId, scope)` – one membership or `null`.
- `assignRole(userId, tenantId, scope, roleName, granter, context?, session?)` – validates via `validateGrant`, then upserts the lowercased role. `granter` is required (no "skip check" value). With a `context`, a failure is audited as a failed `ROLE_ASSIGNED`. A success is audited only when no `session` is passed.
- `revokeRole(userId, tenantId, scope, context, session?)` – checks `assertCanRevoke(context)`, looks up the membership, deletes it, and audits. A missing membership is a silent no-op. Failures are audited as a failed `ROLE_REVOKED`. A refusal before the lookup carries no `role` in the audit row.
- `eraseMemberships(userId, session)` – deletes all of a user's memberships inside the erasure transaction. It is the `personalData.erase` hook of the module's `roles` section.
- `rolesOf(userId, tenantId)` – returns `{ tenant, platform }` role names, with `null` where there is no membership and no fallback.
- `rolesOfMany(userIds, tenantId, scope='tenant')` – one query returning a `Map<userId, role>`, for list pages. It short-circuits on an empty input.
- `DEPLOYMENT_TENANT_SLUG` – `'default'`.
- `bootstrapAccess(name)` – idempotently ensures the default tenant with the fixed `DEPLOYMENT_TENANT_ID`.
- `membersHolding(tenantId, sets)` – ids of tenant members whose preset role lists any of the given permission sets, plus every unrestricted role. Unassignable roles are skipped. An empty `sets` means admins only.

## Relationships
- `../repository` – `membershipRepository` and `tenantRepository` do all persistence.
- `../model` – supplies the `MembershipDocument` and `TenantDocument` types.
- `./grants` – `validateGrant` and `assertCanRevoke` enforce the rules.
- `./role-audit` – `auditRoleAssigned`, `auditRoleRevoked` and `auditRoleChange` record the outcomes.
- `../audit` – `accessAuditActions` supplies the action names for failure audits.
- `@kernel/permissions` – `PRESET_ROLES` and `isUnrestrictedRole` drive `membersHolding`.
- `@kernel/access/tenant` – `DEPLOYMENT_TENANT_ID` is used by `bootstrapAccess`.
- `@types` – `AuthorizationScope` and `CallerContext`.

## Notes
- `assignRole` and `revokeRole` run their checks inside a `Promise.resolve().then(...)` chain, so errors (`AccessInvariantError`) surface as rejections, never synchronous throws.
- When a `session` is passed, these functions audit only failures. The caller must record success after commit with `auditRoleAssigned` or `auditRoleRevoked`.
- Revoking, or erasing a user, is allowed even when it removes a place's last administrator.
- Seeders and test fixtures that have no granter should use the module's `factories.ts` instead of `assignRole`.
