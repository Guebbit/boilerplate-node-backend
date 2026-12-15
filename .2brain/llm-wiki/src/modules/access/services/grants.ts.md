---
source: src/modules/access/services/grants.ts
generated_at: 2026-12-14T11:07:37.988893+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/services/grants.ts

## Purpose
Defines the rules for who may hand out (or take away) which role in the `access` module. Every rule is enforced as a refusal that throws or is returned, not left as documentation. A grant is refused when the role is not declared, or when the granter lacks `assign:Role`.

## Key elements
- `ASSIGN_RULE` (`'assign:Role'`): the one permission that lets someone grant a staff role or change an account that already holds one.
- `AccessInvariantError`: extends `ConflictError`, so the infrastructure error interpreter maps it to 409 by `instanceof`.
- `GrantRefusal`: `{ kind: 'not_granter' | 'unknown_role', message }`. `not_granter` maps to 403 and `unknown_role` to 422 on the `role` field. The message is internal only and is never sent to a client.
- `checkGrant` (private): the non-throwing core. It lowercases the role name and returns either `{ lowered }` or `{ refusal }`. Checks run in this order:
  1. The granter must hold `ASSIGN_RULE`. This is checked first, so a non-granter learns nothing about which role names exist.
  2. `findRole` must return a role whose `scope` matches the requested scope.
  3. The role must not have `assignable === false`. Audience roles such as `customer`, `unverified` and `guest` are never granted.
- `validateGrant(scope, roleName, granter)`: throws `AccessInvariantError` on refusal and otherwise returns the lowered role name.
- `grantableRoles(scope, granter)`: returns the preset role names in that scope that `checkGrant` would accept, in preset declaration order. Clients build role pickers from it. It has no authority of its own, because the write path re-checks.
- `assertCanGrant`: calls `validateGrant` and discards the result. It is a dry-run check made before other state is committed.
- `grantRefusalAudited(scope, roleName, granter, context, userId?)`: returns the `GrantRefusal` or `undefined`. On refusal it first writes a failure audit row (`ROLE_ASSIGNED`) through `auditRoleChange`. The tenant id is `DEPLOYMENT_TENANT_ID` for tenant scope and `null` otherwise.
- `assertCanRevoke(context)`: allows the system actor or a holder of `assign:Role` (via `holds`). Otherwise it throws `AccessInvariantError`.

## Relationships
- `@kernel/permissions`: supplies `findRole`, `PRESET_ROLES` and the `PermissionRuleId` type.
- `@kernel/ability`: `holds` is used by `assertCanRevoke`.
- `@kernel/access/tenant`: `DEPLOYMENT_TENANT_ID` is used in the audit call.
- `@infrastructure/http/errors`: provides the `ConflictError` base class.
- `../audit` and `./role-audit`: `accessAuditActions` and `auditRoleChange` record refused grant attempts.
- `@types` (`AuthorizationScope`, `CallerContext`): the scope and caller types used in the signatures.
- Per the doc comments, a `saveWithRole` caller in the users module calls `assertCanGrant` and the audited refusal check before saving. `assignRole` is referenced as the write path, but it is not defined in this file.
- Other neighbors (`memberships.ts`, the tests and factories, `account-view.ts`, `role-refusal.ts`, `services/index.ts`) are related through the graph. This file's content does not show how they use it.

## Notes
- `granter` is a required argument on purpose. An omitted argument would have to mean "no check", and a protection that fails open is no protection. Seeders bypass this by writing through `factories.ts`.
- There is no role editor. Roles come only from presets in `shared/rules/authorization-roles.generated.yaml`. A cross-cutting test, not this file, proves that every preset key is a declared permission.
- Role names are matched case-insensitively (lowercased), but the audit row records the lowercased name.
- The `unknown_role` message tells the developer to declare the role in a module's `authorization-roles.yaml` or in `shared/rules/authorization-roles.root.yaml`, then run `npm run regenerate`.
