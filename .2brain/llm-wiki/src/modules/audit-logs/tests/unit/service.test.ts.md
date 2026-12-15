---
source: src/modules/audit-logs/tests/unit/service.test.ts
source_sha256: d599de3a1d0aa7e1d5ba07568f37eebfe3b094f12e6b71f29fb8efc318df6713
context_sha256: bab48e29f9b84d85a2a6fa5d7ba176fcc78c6e47856d40f15ca3cf0326e67ffa
generated_at: 2026-12-14T11:51:59.337446+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/tests/unit/service.test.ts

## Purpose
Unit tests for `auditLogService` (`src/modules/audit-logs/service.ts`), focused on its deliberate failure asymmetry. `record` is fail-open: it swallows write errors into a log line and never throws. `search` is fail-closed: a failed read propagates to the caller. The repository and logger are mocked so failures can be forced on demand.

## Key elements
- **`jest.mock('@modules/audit-logs/repository')`**: replaces the repository with `create` and `search` as `jest.fn()`. It also supplies `AUDIT_SORT` (`{ timestamp: -1, _id: -1 }`) and real implementations of `windowScope` and `flagScope`. The real scope builders let the tests prove the service passes `since`, `until` and `flag` into the scope.
- **`jest.mock('@infrastructure/adapters/logger')`**: replaces the logger with `warn`, `error` and `info` mocks.
- **`makeEntry(overrides)`**: builds a valid `AuditEntry`. Each case overrides only the field it tests.
- **`readCounter()`**: reads `auditSinkFailuresTotal` back through prom-client (`.get()`), so the tests check that the metric reaches the registry.
- **`describe('auditLogService.record')`** checks that it:
  - passes the entry to `repository.create` unchanged;
  - returns `undefined`, so callers can't await it;
  - doesn't throw on a rejected write, and logs `warn` with `message: 'audit entry not persisted'`, the `action`, and the original `Error` under `error`;
  - increments the failure counter on a failed write, and leaves it alone on success;
  - produces no `unhandledRejection`;
  - names the failing action in the warning.
- **`describe('auditLogService.search')`** checks that it:
  - passes filters through untouched and calls `repository.search(filters, scope, AUDIT_SORT)`;
  - puts `since` in the scope as `$gt`;
  - puts `until` in the scope as `$lte`;
  - combines both bounds into one `timestamp` object;
  - turns `flag` into `{ 'metadata.<flag>': true }`;
  - rejects when the read fails, and doesn't log a warning.

## Relationships
- Tests `auditLogService` from `../../service`.
- Mocks `auditLogRepository` from `@modules/audit-logs/repository`.
- Mocks `logger` from `@infrastructure/adapters/logger` and asserts on its `warn` calls.
- Uses `auditSinkFailuresTotal` from `@modules/audit-logs/metrics` as a real counter, not a mock.
- Imports `AuditEntry` from `@infrastructure/observability/audit`, `AuditLogDocument` from `@modules/audit-logs/model`, and `AuditEntryItem` from `@types` for typing.
- Uses `asStub` from `@tests/stub` to build typed stub documents for resolved `create` values.

## Notes
- `record` is fire-and-forget, so the rejection is handled a couple of microtasks later. Tests `await Promise.resolve()` twice before asserting on the logger or counter.
- The unhandled-rejection test waits a `setImmediate` tick, then removes its `process` listener.
- Counter assertions compare against a `before` value rather than an absolute number, because the counter is real and shared across tests.
- The `windowScope` and `flagScope` in the repository mock duplicate the real builders' behavior as the test expects it. If the real ones change, this mock won't follow.
