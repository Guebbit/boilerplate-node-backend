---
source: src/modules/access/services/index.ts
source_sha256: 7c7c7a1a90e86a1b2f726fc906609ed6bf0d8546289ef348956c6931250f732d
context_sha256: 4757b04dde3e550bff864a3d8bc9186464305daf113468021f22cbd140de049a
generated_at: 2026-12-14T11:07:50.609308+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/services/index.ts

## Purpose
The public entry point ("one door") of the access service. It brings together three internal service files, `grants` (who may hand out which role), `memberships` (who holds which role where) and `protection` (protection of staff accounts). It also holds `role-audit`, which supplies the audit helpers. All of this is published as a single `accessService` object plus a few named exports. Its header comment points to `docs/understand/authorization.md#where-it-lives`.

## Key elements
- **`accessService`**: an object that bundles every operation of the module that reads or writes the database:
  - From `grants`: `grantRefusalAudited`.
  - From `memberships`: `assignRole`, `bootstrapAccess`, `ensureTenant`, `eraseMemberships`, `membersHolding`, `membershipIn`, `membershipsOf`, `revokeRole`, `rolesOf`, `rolesOfMany`.
  - From `protection`: `canChangeAccount`, `holdsStaffRole`, `roleProtectedRefusal`, `staffHoldersAmong`.
  - From `role-audit`: `auditRoleAssigned`, `auditRoleRevoked`.
- **Named re-exports** (constants, the error class and the pure checks):
  - From `grants`: `AccessInvariantError`, `assertCanGrant`, `grantableRoles`, and the type `GrantRefusal`.
  - From `memberships`: `DEPLOYMENT_TENANT_SLUG`.
  - From `protection`: `roleManagementRequired`, `ROLE_PROTECTED_REASON`, `TENANT_REFUSAL_REASONS`.

## Relationships
- Re-exports from and aggregates `./grants`, `./memberships`, `./protection` and `./role-audit`. This file contains no logic of its own.
- Most likely consumed through the module's own `src/modules/access/index.ts` and `module.ts`. The file itself does not show this.
- Neighbors listed in the graph that sit around this file are the `bootstrap-access.ts` script, the integration and unit tests under `src/modules/access/tests/`, `scenarios/access-model.ts`, and files in the `account` module (`src/modules/account/roles.ts`, `src/modules/account/services/two-factor-enrollment.ts`, `src/modules/account/session/auth-context.ts`, `src/modules/account/session/listing.ts`). Only the imports above are visible here, so the exact usage in those files is not shown.

## Notes
- `auditRoleChange` from `role-audit` and the grant internals are intentionally not published. Only `auditRoleAssigned` and `auditRoleRevoked` are exposed, through `accessService`.
- Convention: anything that touches the database goes through `accessService`. Constants, the error class and the pure grant and ownership checks are plain named exports, so they can be used without the service object.
