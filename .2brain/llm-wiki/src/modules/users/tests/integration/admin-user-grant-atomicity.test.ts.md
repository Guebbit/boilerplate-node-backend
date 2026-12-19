---
source: src/modules/users/tests/integration/admin-user-grant-atomicity.test.ts
source_sha256: 6c021032dcf17f19d5d718a6870cb42ae2053ab0339e80a620bc5d57ed18aa7f
context_sha256: 78e8a3f50741ba9d8e783ed73dfe8ec9944ae634dfa6dcfd8d16802ba24fe911
generated_at: 2026-12-19T06:24:42.231288+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/admin-user-grant-atomicity.test.ts

## Purpose
Integration tests showing that an admin user create or a role-assignment call, together with its role grant, behaves as one transaction. The grant is checked, and any refusal audited, before any write. If the role write fails, the whole operation rolls back and no half-made account is left. Each case forces the membership (role) write to fail, then checks what was stored.

## Key elements
- **`jest.mock('@infrastructure/observability/audit', ...)`**: keeps the real module but swaps `emitAuditEvent` for a plain `jest.fn()`. It also replaces `recordAudit` with a version that builds the event with `buildAuditEvent` and passes it to `emitAuditEvent`, and does nothing when there is no context. This gives `observePort` the plain mock it needs.
- **`setupTestDb()` / `afterEach(jest.restoreAllMocks)`**: set up the test database and undo all spies after each test.
- **`failMembershipWrites()`**: spies on `membershipModel.findOneAndUpdate` so its `.exec()` rejects with `'mongo is down'`.
- **`describe('userService.create')`**:
  - A `moderator` creating an `admin` gets `{ success: false, status: 403 }`. `userRepository.create` is never called, and a failure-outcome `ROLE_ASSIGNED` audit event is emitted with `metadata.role: 'admin'`.
  - If the role write fails and `userRepository.deleteOne` is also made to reject, `create` still rejects and no user with that email is found. The test shows the result does not depend on a compensating delete.
- **`describe('the role door')`**: when `userService.assignUserRole` fails on its role write, it rejects with `'mongo is down'`. The user's `updatedAt` is unchanged, so neither the stamp nor the role was committed.

## Relationships
- `src/modules/users/services/index.ts` (`userService`): the unit under test (`create`, `assignUserRole`).
- `src/modules/users/tests/factories.ts` (`createUser`, `userRepository`): seeds users, spies on `create` and `deleteOne`, and reads back stored state. `src/modules/users/repository.ts` is the underlying repository.
- `src/modules/access/tests/factories.ts` (`accessAuditActions`, `membershipModel`): provides the audit action constant and the membership model whose write is forced to fail. `access` owns that write.
- `src/infrastructure/observability/audit.ts` and `src/modules/access/audit.ts`: the audit emission path that is mocked and then asserted on.
- `tests/support/*`: `setup-test-db.ts` (`setupTestDb`, database lifecycle), `callers.ts` (`callerContextAs`, builds a caller context for a role), `stub.ts` (`asStub`, typed stub casting), and `ports.ts` (`observePort`, observes the audit port).

## Notes
- `observePort` requires a plain `jest.fn()` behind the audit namespace, which is why the module is mocked by hand.
- The failure injected is a rejected promise from `.exec()`, which is how an infrastructure failure would appear.
