---
source: src/modules/users/tests/integration/hierarchy.test.ts
source_sha256: 822c55c7bfb626b0611c98bde299508dff3cc207850b01d9063c3a94438fc5a3
context_sha256: ff7e1fc8767dfcf751bfb2e7974b7d4fc79ff8f248536f0a4a19c07217acd0f6
generated_at: 2026-12-19T06:25:05.720195+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/hierarchy.test.ts

## Purpose
Integration tests for who may change whom through `userService`. They cover the extra refusals an admin write owes after the route's own permission check. One is protection of accounts that hold a staff role, where only a holder of `assign:Role` may change them, the caller's own account included. The other is the same permission for the role-assignment endpoints. The tests call the service directly so each case names the caller's role and the role the target holds. The route-level matrix lives in a separate account-protection suite.

## Key elements
- **Module setup**: `setupTestDb()` provides the database. `jest.mock` replaces the audit port with `auditPortMock()` from `@tests/ports`.
- **Helpers**:
  - `accountHolding(role, name)` creates a user with a distinct email and username holding a tenant role.
  - `stored`, `activeOf` and `usernameOf` read the persisted user.
  - `heldRole` reads the tenant role via `accessService.rolesOf` for `DEPLOYMENT_TENANT_ID`.
  - `refusalCode` asserts `success === false` and returns the first error code.
  - `someoneElse(role)` builds a caller context for an account that is not the target.
- **`activate and deactivate`**:
  - A moderator can deactivate and an admin can activate.
  - Repeats return 409 with `USER_ALREADY_ACTIVE` or `USER_ALREADY_INACTIVE`.
  - A missing account returns 404.
  - A caller without role management gets `ROLE_MANAGEMENT_REQUIRED` for a protected account, which is left unchanged.
- **`the protection of staff accounts`**:
  - A table-driven `it.each` of caller role × held role runs against `updateById`, expecting either `allowed` or `ROLE_MANAGEMENT_REQUIRED`.
  - A refused update leaves the account untouched and emits an audit event: `security.forbidden`, outcome `failure`, reason `role_protected`, `tenantRule: true`.
  - The caller's own account is judged like any other: an admin can edit theirs and support cannot.
  - A platform `operator` membership counts as a protected role, and only an admin gets through.
  - A role in either scope (tenant or platform) protects the account.
  - The protection covers soft delete, hard delete and restore.
  - A moderator can still erase a customer.
- **`the role door`**:
  - `assignUserRole` and `revokeUserRole` are refused for callers without role management, and nothing is written.
  - An admin can grant and revoke.
  - Assigning a different role replaces the held one.
  - Repeats return 409 (`USER_ROLE_ALREADY_ASSIGNED` or `USER_ROLE_NOT_ASSIGNED`) with no audit event.
  - The visible part of the file ends partway through a revoke-refusal test.

## Relationships
- Exercises `userService` from `@modules/users/services` and reads persisted state through `userRepository`. `createUser` and `userRepository` come from `@modules/users/tests/factories`.
- Uses `accessService` from `@modules/access` to read held roles, and `seedMembership` and `membershipModel` from `@modules/access/tests/factories` to seed a platform `operator` membership.
- Uses `DEPLOYMENT_TENANT_ID` from `@kernel/access/tenant`.
- Uses `ResponseReject` from `@infrastructure/http/response` to read error codes from refusals.
- Mocks `@infrastructure/observability/audit` and observes `emitAuditEvent` through `observePort`.
- Uses `setupTestDb`, `observePort` and `callerContextAs` from `tests/support` (`setup-test-db.ts`, `ports.ts`, `callers.ts`).

## Notes
- The audit module is replaced wholesale with a port mock rather than spied on. See `tests/support/ports.ts`.
- `auditSpy.mockClear()` is called after setup in the 409 test, so only the service calls under test are counted.
- The "own account" and "operator" tests use `Promise.all`. Each call targets a distinct account or caller, or only reads state.
- Role names in test data are plain strings. `'Support'` is passed in the repeat-assign test and still counts as already assigned.
