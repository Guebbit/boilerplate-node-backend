---
source: src/modules/users/tests/integration/admin-user-grant-atomicity.test.ts
generated_at: 2026-12-14T12:26:25.065629+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/admin-user-grant-atomicity.test.ts

## Purpose
Integration test verifying that an admin account create, or a role assignment through the "role door" (`userService.assignUserRole`), is a single transaction. The role grant is checked first, and a refusal is audited before any write. If the role write fails, the whole write rolls back, so no half-made account is left. Each case forces the `access` module's membership write to fail, then inspects what is stored.

## Key elements
- **`jest.mock('@infrastructure/observability/audit', ...)`**: keeps the real module but replaces `emitAuditEvent` with a plain `jest.fn()`. It also overrides `recordAudit` so it calls `emitAuditEvent(buildAuditEvent(context, fields))`, and does nothing when there is no context. This gives `observePort` a plain mock to wrap.
- **`setupTestDb()` / `afterEach(jest.restoreAllMocks)`**: set up the test DB and undo spies between cases.
- **`failMembershipWrites()`**: spies on `membershipModel.findOneAndUpdate` so its `exec()` rejects with `Error('mongo is down')`.
- **`describe('userService.create')`**:
  - A `moderator` creating an `admin` gets `{ success: false, status: 403 }`. `userRepository.create` is never called. An audit event is emitted with `ROLE_ASSIGNED`, outcome `failure`, and `metadata.role: 'admin'`.
  - When the role write fails and `userRepository.deleteOne` is also made to reject, `create` still rejects and no row exists for that email. This shows rollback does not rely on a compensating delete.
- **`describe('the role door')`**: when `assignUserRole` fails on the membership write, it rejects with `'mongo is down'`. The user's `updatedAt` is unchanged, so neither the stamp nor the role was committed.

## Relationships
- `src/modules/users/services/index.ts`: supplies `userService`, the code under test (`create`, `assignUserRole`).
- `src/modules/users/repository.ts` (via `../factories`' `userRepository`): spied on (`create`, `deleteOne`) and queried (`findOne`, `findById`) to check stored state.
- `src/modules/users/tests/factories.ts`: provides `createUser` and `userRepository`.
- `src/modules/access/tests/factories.ts`: provides `membershipModel` (the write that is forced to fail) and `accessAuditActions`.
- `src/modules/access/audit.ts`: owns the audit actions, such as `ROLE_ASSIGNED`, that the test asserts on.
- `src/infrastructure/observability/audit.ts`: partially mocked, with `emitAuditEvent` replaced by a `jest.fn()` that the test observes and `recordAudit` overridden to route through it.
- `tests/support/setup-test-db.ts`, `callers.ts` (`callerContextAs`), `ports.ts` (`observePort`) and `stub.ts` (`asStub`): shared test helpers.

## Notes
- `observePort` needs a plain `jest.fn()` behind the namespace export, which is why the audit module is mocked this way.
- Spies are restored after every test, so the failure injection does not leak between cases.
- `users` owns the writes under test, but the forced failure targets `access`'s `membershipModel`, because `users` depends on `access`.
