---
source: src/modules/access/services/grants.ts
generated_at: 2026-12-19T06:16:01.055271+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/services/grants.ts

## Purpose
Defines the rules for who may hand out which role. A grant is refused if the role isn't declared (or isn't assignable in the given scope), or if the granter lacks the `assign:Role` permission. Each rule is enforced as a thrown or returned refusal rather than documented as a convention. The file also exposes the same check in several shapes (throwing, non-throwing, audited, list-building) so callers can ask before they commit other state.

## Key elements
- `ASSIGN_RULE` — the constant `'assign:Role'`, the permission that lets someone hand out or revoke staff roles.
- `AccessInvariantError` — extends `ConflictError`. The infrastructure layer maps it to 409 by `instanceof`.
- `GrantRefusal` — `{ kind: 'not_granter' | 'unknown_role', message }`. `not_granter` maps to a 403 and `unknown_role` to a 422 on the `role` field. The message is internal and is never sent to a client.
- `checkGrant` (private) — the non-throwing core. It checks in this order:
  1. The granter must hold `assign:Role`. This is checked first so a non-granter learns nothing about which role names exist.
  2. The lowercased role must exist via `findRole` and match the scope.
  3. The role must not be `assignable === false`.
  
  It returns `{ lowered }` or `{ refusal }`.
- `validateGrant(scope, roleName, granter)` — the throwing form. It returns the lowered role name or throws `AccessInvariantError`.
- `grantableRoles(scope, granter)` — the names of the `PRESET_ROLES` in that scope that would pass `checkGrant`. Clients use it to build role pickers. It has no authority of its own, because the write path re-checks.
- `assertCanGrant` — a dry-run of `validateGrant` that returns nothing. It lets callers validate before committing other state.
- `grantRefusalAudited(scope, roleName, granter, context, userId?)` — returns the `GrantRefusal`, or `undefined` if the grant would be accepted. On refusal it first writes a failed `ROLE_ASSIGNED` audit row through `auditRoleChange`. For `tenant` scope the audit uses `DEPLOYMENT_TENANT_ID`, and for other scopes it uses `null`.
- `assertCanRevoke(context)` — allows the system actor or a caller who `holds(…, 'assign', 'Role')`. Otherwise it throws `AccessInvariantError`.

## Relationships
- `src/kernel/permissions.ts` supplies `findRole`, `PRESET_ROLES` and the `PermissionRuleId` type.
- `src/kernel/ability.ts` supplies `holds`, used by `assertCanRevoke`.
- `src/kernel/access/tenant.ts` supplies `DEPLOYMENT_TENANT_ID`, used in the audit row for tenant scope.
- `src/infrastructure/http/errors.ts` supplies `ConflictError`, the base class of `AccessInvariantError`.
- `src/modules/access/audit.ts` supplies `accessAuditActions`, and `src/modules/access/services/role-audit.ts` supplies `auditRoleChange`. Both are used to record refused grants.
- `src/types/auth-context.ts` and `src/types/index.ts` are the likely source of the `AuthorizationScope` and `CallerContext` types, which are imported from `@types`.
- The file's comments name `users/services/update.ts` (`saveWithRole`) as the caller that validates a role change before saving the rest of the document. That file is not in the neighbor list.
- The neighbor list also includes `src/modules/access/services/index.ts`, `src/modules/access/services/memberships.ts`, `src/modules/access/tests/factories.ts`, the tests (`src/modules/access/tests/integration/access.test.ts`, `src/modules/access/tests/unit/grantable-roles.test.ts`), `src/modules/users/services/role-refusal.ts` and `src/modules/account/session/account-view.ts`. The file content only shows the `role-audit.ts` import. The comments also point seeders to `factories.ts`, which bypasses these checks.

## Notes
- The `granter` argument is required on purpose. An omitted one would have to mean "no check", which would fail open. Seeders that have nobody to escalate from write through `factories.ts` instead.
- There is no role editor. Role permissions come only from the presets in `shared/rules/authorization-roles.generated.yaml`. The file does not re-check that preset keys are declared, because `tests/cross-cutting/authorization-keys.test.ts` proves it once.
- `customer`, `unverified` and `guest` are audiences that are computed, never granted.
- Role names are lowercased before lookup.
- The error message for an unknown role tells the developer to declare the role in an `authorization-roles.yaml` file and run `npm run regenerate`.
