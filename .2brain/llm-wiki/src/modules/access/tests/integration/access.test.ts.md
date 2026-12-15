---
source: src/modules/access/tests/integration/access.test.ts
source_sha256: 0ad69d7bc9e518d44254656805efca7cca6f91d3d4ef39d20ccce8bc4b9f6f97
context_sha256: 89bb661353d787a386b401e5903803ae5d95d551b4e5cb0b7039546dc69188c4
generated_at: 2026-12-14T11:08:47.115889+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/tests/integration/access.test.ts

## Purpose
Module-level integration test for the access module's storage layer. It runs against the in-memory Mongo wired by `setupTestDb` and exercises the module's own writers (`services/`, `repository.ts`) and the invariants they enforce: multi-tenant membership, role assignment and revocation rules, and bootstrapping. It complements the cross-cutting authorization-conformance suite, which checks that the two backends decide the same way. This file checks that the data those decisions read from can be written, edited and refused correctly.

## Key elements
- **Setup**: `setupTestDb()` provisions the DB. `jest.mock` replaces `@infrastructure/observability/audit` with `auditPortMock()` from `@tests/ports`. `afterEach(() => jest.restoreAllMocks())` resets spies.
- **`the preset roles`**: confirms `permissionsOfRole('support')` resolves from the shared YAML with no database involved.
- **`membership across tenants`**:
  - One person can hold different roles in two tenants.
  - There is one role per person per place, so reassigning replaces the row instead of adding one.
  - The `tenant` and `platform` scopes are kept separate for the same person.
- **`the invariants`**:
  - `assignRole` refuses an undeclared role (`archivist`) with `AccessInvariantError`.
  - `assignRole` refuses a granter who lacks `assign:Role` (error matches `/privilege-escalation/`). An empty granter key set is also refused (`/does not hold assign:Role/`) and writes no membership.
  - A holder of `assign:Role` can grant an assignable tenant role.
  - `revokeRole` removes even the last admin of a site.
  - `revokeRole` by a `moderator` or an anonymous caller throws `AccessInvariantError`. The moderator case also emits an audit event with `ROLE_REVOKED`, `outcome: 'failure'` and `targetId`.
  - A rejected repository `deleteById` propagates to the caller instead of vanishing as an unhandled rejection.
- **`bootstrapAccess`**: creates the deployment tenant (`DEPLOYMENT_TENANT_SLUG`) with no memberships. It is idempotent and keeps the first-inserted id and name.
- **`a role lives in exactly one place`**: an account with no membership resolves to `null` for both `tenant` and `platform`. `assignRole` refuses the audience names `customer`, `unverified` and `guest` (`it.each`). More tests follow in this describe block.

## Relationships
- **`src/modules/access/services/index.ts`** and **`src/modules/access/services/grants.ts`**: supply `accessService`, `AccessInvariantError`, `assertCanGrant` and `DEPLOYMENT_TENANT_SLUG`, which are the code under test.
- **`src/modules/access/repository.ts`**: `membershipRepository` is spied on (its `deleteById` method) to simulate a DB failure.
- **`src/modules/access/tests/factories.ts`**: `seedMembership` writes membership rows directly, and `membershipModel` is also imported from there.
- **`src/modules/access/audit.ts`**: `accessAuditActions` supplies `ROLE_REVOKED` for asserting the audit event.
- **`src/infrastructure/observability/audit.ts`**: replaced by the port mock. `observePort` is applied to its `emitAuditEvent` export to capture emitted events.
- **`src/kernel/permissions.ts`**: `permissionsOfRole` supplies the granter key sets.
- **`src/kernel/access/tenant.ts`**: `DEPLOYMENT_TENANT_ID` is imported.
- **`src/infrastructure/runtime/database.ts`**: `withTransaction` is imported.
- **`tests/support/setup-test-db.ts`, `tests/support/ports.ts` and `tests/support/callers.ts`**: provide DB setup, audit mock and observer helpers, and `testCallerContext` / `callerContextAs(role)` caller contexts.

## Notes
- The header comment points to `tests/integration/access.test.ts` as the system-level companion. That file covers seeding the full demo model and the cross-module invariant that a role lives only in this collection. The `bootstrapAccess` test deliberately leaves demo accounts to it.
- Roles are a pure lookup in `shared/rules/authorization-roles.generated.yaml`. The file's comments say per-tenant role editing and `deleteRole` no longer exist.
- The audit module is replaced with `jest.mock` rather than spied on, for reasons documented in `tests/support/ports.ts`.
- Revoking the last admin is deliberately permitted. The test is named "leaving it with none".
- Several imports (`assertCanGrant`, `DEPLOYMENT_TENANT_ID`, `withTransaction`, `membershipModel`) are not used in the visible part of the file. They may be used further down.
