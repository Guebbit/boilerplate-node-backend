---
source: src/modules/users/tests/integration/update-audit.test.ts
source_sha256: c02282e6d2b3b9393370c4ec4b369b6af2cb3773252018c3fb6fd5dede3dee1e
context_sha256: 3626a462a0ec8b879144e69339dbebffcfba27a7981c8cf11d90df0cb29ee456
generated_at: 2026-12-14T12:30:26.065812+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/update-audit.test.ts

## Purpose
Integration test for the audit row that `userService.updateById` writes when an admin edits a user (`ADMIN_USER_UPDATED`). It pins a privacy rule. Preferences such as `locale` are recorded by value. Anything that identifies the person (username, phone, email) is recorded by field name only. The audit collection is never scrubbed on erasure, so personal data must never be copied into it.

## Key elements
- `jest.mock('@infrastructure/observability/audit', ...)`: replaces the audit port with `auditPortMock()` from `@tests/ports`. It is a full replacement, not a spy.
- `setupTestDb()`: sets up the test database for the suite.
- `afterEach(() => jest.restoreAllMocks())`: restores mocks after each test.
- `metadataOf(spy, action)`: helper that returns the `metadata` of the first `emitAuditEvent` call whose `action` matches.
- Test "records the locale by value and the personal fields by name":
  - It creates a user (username `before`, default locale `en`), then has an admin update `username`, `locale: 'it'` and `phone`.
  - It expects the metadata to equal `{ changes: { locale: { from: 'en', to: 'it' } }, changedFields: ['username', 'phone'] }`.
- Test "writes nothing for a value sent unchanged, or a phone cleared that was never set":
  - It sends the same username plus `phone: null`.
  - It expects the metadata to equal `{}`.

## Relationships
- `src/infrastructure/observability/audit.ts`: the module being mocked. `emitAuditEvent` is observed through `observePort`.
- `src/modules/users/audit.ts`: supplies `usersAuditActions`, whose `ADMIN_USER_UPDATED` entry is the action the tests look for.
- `src/modules/users/services/index.ts`: supplies `userService`, whose `updateById` is the code under test.
- `src/modules/users/tests/factories.ts`: `createUser` seeds the user to edit.
- `tests/support/callers.ts`: `callerContextAs('admin')` builds the admin caller context.
- `tests/support/ports.ts`: provides `auditPortMock` and `observePort`.
- `tests/support/setup-test-db.ts`: provides `setupTestDb`.

## Notes
- The `locale` default of `en` is assumed from the expected `from` value. The test does not set it explicitly.
- In the first test, `changedFields` lists `username` and `phone` but not `locale`. Locale appears only under `changes`.
- In the second test, unchanged values and a null-to-null phone clear produce an empty metadata object. The audit event is still found by `metadataOf`, so the test checks the metadata content, not that no event was emitted.
