---
source: src/modules/access/tests/unit/grantable-roles.test.ts
source_sha256: 16e651683d78b79c36f36cb67867dd3fe23e537a843540889d22e0d584df7d47
context_sha256: e8f27f85b1751606b0b719293e7cba27fbb295136c4517b80f489468d525df1c
generated_at: 2026-12-14T11:08:53.467644+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/tests/unit/grantable-roles.test.ts

## Purpose
Unit tests for `grantableRoles`, which lists the tenant roles a caller may hand out. The tests check that the list follows the same rule `validateGrant` uses on the write path. The expectations are laid out as a table, so a role change in `shared/rules/authorization-roles.generated.yaml` that alters who may grant what appears as a row to review.

## Key elements
- `everyTenantRole`: names of all `PRESET_ROLES` with `scope === 'tenant'`, in declaration order.
- `assignableTenantRoles`: the tenant roles whose `assignable` is not `false`. This excludes `system`, the actor background work runs as.
- `refuses(call)`: runs a synchronous call and returns `true` if it throws. This lets one `expect` cover both outcomes of a table row.
- Tests in `describe('grantableRoles')`:
  - **Per-caller table:** `admin` gets all assignable tenant roles. `moderator` and `support` get `[]`.
  - **No keys:** a caller holding no permission keys gets `[]`.
  - **System actor:** `system` is never offered, even to `admin`. `assertCanGrant('tenant', 'system', ...)` throws `/never assigned/`.
  - **Platform roles:** `operator` is not offered in tenant scope.
  - **Write-path agreement:** for each of `admin` and `moderator` across every tenant role, `assertCanGrant` refuses exactly when `grantableRoles` does not offer the role.

## Relationships
- `src/kernel/permissions.ts`: supplies `PRESET_ROLES`, used to derive the role lists, and `permissionsOfRole`, used to build each caller's permission set.
- `src/modules/access/services/grants.ts`: presumably where `grantableRoles` and `assertCanGrant` are implemented. The test imports them from the services barrel, not from this file directly.
- `src/modules/access/services/index.ts`: the import path for `grantableRoles` and `assertCanGrant`.

## Notes
- `../../repository` is mocked with empty `membershipRepository` and `tenantRepository` objects. The tests therefore run without a database, and the functions under test must not touch the repositories.
- The comment on the first table says that the rule is "hold `assign:Role`", and that `customer` and `unverified` are computed audiences rather than grantable roles.
- The write-path agreement test covers only `admin` and `moderator`. `support` appears only in the first table.
