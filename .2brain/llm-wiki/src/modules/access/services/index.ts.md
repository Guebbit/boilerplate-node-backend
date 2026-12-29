---
source: src/modules/access/services/index.ts
source_sha256: 6cb1fd6ad45aea0fe0603fad4cd875c8fc33691d5ec30caf0fb9ec68e70632e6
context_sha256: e7ff4c2c7f2df90dc63f81d470133a605fcf3257e38bfeb7952a129443f7a659
generated_at: 2026-12-29T06:15:31.549462+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/services/index.ts

## Purpose
Barrel and public entry point for the access service. It combines three internal files into one door: `grants` (who may hand out which role), `memberships` (who holds which role where) and `protection` (protecting staff accounts). It publishes a single `accessService` object for every operation that reads or writes the database. Constants, the error class and the pure grant and ownership checks are exported by name.

## Key elements
- `accessService`: an object that groups all database-touching operations:
  - From `grants`: `grantRefusalAudited`.
  - From `memberships`: `assignRole`, `revokeRole`, `bootstrapAccess`, `ensureTenant`, `eraseMemberships`, `membersHolding`, `membershipIn`, `membershipsOf`, `rolesOf`, `rolesOfMany`.
  - From `protection`: `canChangeAccount`, `holdsStaffRole`, `roleProtectedRefusal`, `staffHoldersAmong`.
  - From `role-audit`: `auditRoleAssigned`, `auditRoleRevoked`.
- Named re-exports from `grants`: `AccessInvariantError`, `assertCanGrant`, `grantableRoles`, and the type `GrantRefusal`.
- Named re-export from `memberships`: `DEPLOYMENT_TENANT_SLUG`.
- Named re-exports from `protection`: `roleManagementRequired`, `ROLE_PROTECTED_REASON`.

## Relationships
- Imports and re-exports from `./grants`, `./memberships`, `./protection` and `./role-audit`. It contains no logic of its own.
- The module-level entry points `src/modules/access/index.ts` and `module.ts` sit above it and are its likely consumers.
- Other consumers in the graph include `scripts/bootstrap-access.ts`, the account module (`roles.ts`, `services/email-change-undo.ts`, `services/two-factor-enrollment.ts`, `session/auth-context.ts`, `session/listing.ts`) and the access integration and unit tests (`access.test.ts`, `grantable-roles.test.ts`, `protection.test.ts`).

## Notes
- `auditRoleChange` from `role-audit` and the grant internals are intentionally not published. Only `auditRoleAssigned` and `auditRoleRevoked` are exposed.
- The pure checks (`assertCanGrant`, `grantableRoles`, `roleManagementRequired`) and the constants are named exports rather than members of `accessService`. The service object holds only operations that read or write the database.
- The file's doc comment points to `docs/understand/authorization.md#where-it-lives`.
