---
source: tests/unit/kernel/staff-read.test.ts
source_sha256: bb8d5f201770262ed046345873c08e2274e6bc4cce7a45cf9d31d4fbb7ba3ad0
context_sha256: 319bd70c0bece8c9aef3e2c1025c104f6e84b9e37699eaed4155a6c7abc44334
generated_at: 2026-12-24T04:37:43.690680+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/staff-read.test.ts

## Purpose
Unit tests for `recordStaffRead`, which writes an audit entry when staff read someone else's record. A session reading its own record is not an event. An API key or personal token reading the record of the person whose id it carries is an event, because neither credential is that person looking at their own data.

## Key elements
- `recordAudit`: a `jest.fn()` that stands in for the audit sink. The cases assert how many times it was called.
- `jest.mock('@infrastructure/observability/audit', ...)`: spreads the real module (so `coreAuditActions` stays real) and replaces only `recordAudit` with a forwarder to the mock.
- `admin`: an admin caller from `asAdmin('admin-1')`. It holds the staff door `readAll:Note`.
- `read(kind, subjectId)`: a helper that calls `recordStaffRead` with a stubbed Express `Request`. The request has `caller: callerInScope(admin, 'tenant')`, the given `credentialKind` and empty `headers`. The options are key `readAll:Note`, action `coreAuditActions.SECURITY_FORBIDDEN`, `targetType` `'note'` and `targetId` `'n1'`.
- `beforeEach`: clears the mock between cases.
- Test cases:
  - A `session` reading `someone-else` is recorded once.
  - A `session` reading `admin-1` (its own record) is not recorded.
  - `api_key` and `personal_token` reading `admin-1` are each recorded once (`it.each`).

## Relationships
- Tests `recordStaffRead` from `src/kernel/staff-read.ts`.
- `src/kernel/permissions.ts`: `callerInScope` builds the caller attached to the stub request.
- `src/infrastructure/observability/audit.ts`: `recordAudit` is mocked. `coreAuditActions` supplies the action.
- `src/types/index.ts`: supplies the `CredentialKind` type. `src/types/auth-context.ts` is a graph neighbor, but the file doesn't import it directly.
- `tests/support/callers.ts`: `asAdmin` builds the admin caller.
- `tests/support/stub.ts`: `asStub` casts the partial request object to `Request`.

## Notes
- The audit action is arbitrary. The comment in the file says the cases check whether an entry was recorded, not which action it carried.
- The file has a `// requires-module: notes` header comment.
