---
source: src/modules/access/services/grants.ts
source_sha256: 0331a580cc648cf8ffb84e48fd525ea7a5ef8787972accf55cb5e7da52c748d7
context_sha256: f041ea93111874f8e6ef693dc74be966d46f2ac13c187d00edf66a212222f200
generated_at: 2026-12-24T23:51:04.519690+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/services/grants.ts

## Purpose
Defines who may hand out (or take away) which role. A grant is refused if the role name isn't declared in the right scope, if the role is never assignable, or if the granter lacks `assign:Role`. Each rule is enforced in code and throws or returns a refusal. It isn't left as a note in a docblock.

## Key elements
- `ASSIGN_RULE` (`'assign:Role'`): the one permission that lets a holder hand out a staff role or change an account that already holds one.
- `AccessInvariantError`: extends `ConflictError` and sets its own name. The infrastructure error interpreter maps any `ConflictError` to 409 by `instanceof`.
- `GrantRefusal`: `{ kind: 'not_granter' | 'unknown_role', message }`. `not_granter` is meant to become a 403 and `unknown_role` a 422 on the `role` field. The message is internal only and never sent to a client.
- `checkGrant` (private): the non-throwing core, which returns `{ lowered }` or `{ refusal }`. It checks in this order:
  1. The granter must hold `assign:Role`.
  2. `findRole(lowered)` must exist and its `scope` must match the requested scope.
  3. The role's `assignable` must not be `false`.
- `validateGrant(scope, roleName, granter)`: calls `checkGrant`, throws `AccessInvariantError` on refusal, and otherwise returns the lowercased role name.
- `grantableRoles(scope, granter)`: lists the `PRESET_ROLES` of that scope that `checkGrant` would accept, in declaration order. Clients use it to build a role picker. It has no authority of its own, because the write path re-checks.
- `assertCanGrant`: a dry-run wrapper around `validateGrant` that returns nothing. A caller uses it to validate before committing other state.
- `grantRefusalAudited(scope, roleName, granter, context, userId?)`: returns the refusal, or `undefined` if the grant would be accepted. On refusal it first writes a failed role-assigned audit row through `auditRoleChange`. Account create and update run it before opening their transaction.
- `assertCanRevoke(context)`: allows the system actor or a caller who `holds(caller, 'assign', 'Role')`. Otherwise it throws `AccessInvariantError`.

## Relationships
- `@kernel/permissions`: supplies `findRole`, `PRESET_ROLES` and the `PermissionRuleId` type.
- `@kernel/ability`: `holds` is used by `assertCanRevoke`.
- `@kernel/access/tenant`: `DEPLOYMENT_TENANT_ID` is the tenant id recorded in the audit row for tenant-scoped refusals.
- `infrastructure/http/errors`: provides the `ConflictError` base class.
- `../audit` and `./role-audit`: `accessAuditActions` supplies the role-assigned action, and `auditRoleChange` writes the failed-grant audit entry.
- `@types` (`auth-context`, `index`): provide `AuthorizationScope` and `CallerContext`.
- The docblocks mention `assignRole`, but it is not defined in this file. They describe the checks here as running before the caller commits other state.

## Notes
- The permission is checked before the role name. A granter without `assign:Role` therefore learns nothing about which role names exist.
- `granter` is a required argument on purpose. An omitted argument would have to mean "no check", and a protection that fails open on that is no protection. Seeders write through `factories.ts` instead.
- Role names are lowercased before lookup. `customer`, `unverified` and `guest` are audiences, which are computed and never granted, so they are refused.
- There is no role editor. Roles come only from the generated preset YAML. The file relies on `tests/cross-cutting/authorization-keys.test.ts` to prove that preset keys are declared, rather than re-checking them on each grant.
- `grantRefusalAudited` audits a refusal with `scope === 'tenant'` mapped to `DEPLOYMENT_TENANT_ID`, and uses `null` for other scopes.
