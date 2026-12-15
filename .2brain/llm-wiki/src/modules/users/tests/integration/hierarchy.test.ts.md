---
source: src/modules/users/tests/integration/hierarchy.test.ts
source_sha256: a26f5533efed3e1b1e7d221cdce6334ae224752026193f25b4be37a405720468
context_sha256: ff7e1fc8767dfcf751bfb2e7974b7d4fc79ff8f248536f0a4a19c07217acd0f6
generated_at: 2026-12-14T12:27:36.884157+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/hierarchy.test.ts

## Purpose
Integration tests for who may change whom through `userService`. They cover the refusals an admin write owes after the route's own permission check. These are the protection of accounts holding a staff role (only a holder of `assign:Role` may change one, including the caller's own account) and the same check on the role-assignment door. The tests call the service directly, not the route, so each case names the caller's role and the role the target holds. The route-level matrix lives in the cross-cutting account-protection suite.

## Key elements
- **Mocked audit port**: `jest.mock` swaps `@infrastructure/observability/audit` for `auditPortMock()` from `@tests/ports`. `observePort(auditPort.emitAuditEvent)` then gives a spy to assert on.
- **Helpers**:
  - `accountHolding(role, name)` creates a user with a distinct email and username holding a tenant role.
  - `stored`, `activeOf` and `usernameOf` read the persisted account through `userRepository`.
  - `heldRole` reads the tenant role through `accessService.rolesOf`.
  - `refusalCode` asserts `success === false` and returns the first error code of the `ResponseReject`.
  - `someoneElse(role)` builds a caller context for a role acting on an account that isn't theirs.
- **`activate and deactivate`**:
  - A moderator can deactivate and an admin can activate.
  - A repeat returns 409 with `USER_ALREADY_ACTIVE` or `USER_ALREADY_INACTIVE`.
  - A missing account returns 404.
  - A caller without role management cannot deactivate an admin, and the account stays active (`ROLE_MANAGEMENT_REQUIRED`).
- **`the protection of staff accounts`**:
  - An `it.each` matrix of caller role × held role for `updateById`, expecting either `allowed` or `ROLE_MANAGEMENT_REQUIRED`.
  - A refused update leaves the account untouched and emits an audit event: `security.forbidden`, outcome `failure`, `targetType: 'user'`, and `metadata.reason: 'role_protected'`.
  - The caller's own account is judged like any other. An admin can edit theirs and a support caller cannot.
  - A platform `operator` membership (seeded with `seedMembership`) protects an account. Only an admin may edit it.
  - A role held in either scope (tenant or platform) protects the account.
  - The protection applies to `removeById` (soft and hard) and `restoreById`.
  - A moderator can still erase a plain customer.
- **`the role door`**: `assignUserRole` and `revokeUserRole`.
  - A caller without role management is refused and nothing is written.
  - An admin can grant and revoke a role.
  - Assigning a different role replaces the held one (last write wins).
  - Repeating a move returns 409 (`USER_ROLE_ALREADY_ASSIGNED` or `USER_ROLE_NOT_ASSIGNED`), with no write and no audit event.
  - Revoking without role management is refused.

## Relationships
- Exercises `userService` (`@modules/users/services`) and reads state via `userRepository` (`@modules/users/repository`, re-exported through the users test factories).
- Uses `accessService` (`@modules/access`) to check which tenant role an account holds, and `DEPLOYMENT_TENANT_ID` (`@kernel/access/tenant`) as the tenant scope.
- Uses `createUser` (`@modules/users/tests/factories`) and `membershipModel` / `seedMembership` (`@modules/access/tests/factories`) to build fixtures.
- Uses `setupTestDb`, `observePort` / `auditPortMock` and `callerContextAs` from `tests/support/*` for the database, port doubles and caller contexts.
- Imports the `ResponseReject` type from `@infrastructure/http/response` to read error codes.
- Mocks `@infrastructure/observability/audit` so audit emissions can be asserted.

## Notes
- The audit port is replaced with a mock rather than spied on (see `tests/support/ports.ts`).
- The "repeat" test calls `auditSpy.mockClear()` after setup, so it only counts audit calls made by the two moves under test.
- The matrix creates the target with `accountHolding(ownerRole, 'owner')` and uses the caller id `'someone-else'`, so no case is a self-edit unless it says so.
- `ROLE_MANAGEMENT_REQUIRED` is the code for every protection refusal. The role-assignment test passes `'Support'` (mixed case) and still gets `USER_ROLE_ALREADY_ASSIGNED`.
