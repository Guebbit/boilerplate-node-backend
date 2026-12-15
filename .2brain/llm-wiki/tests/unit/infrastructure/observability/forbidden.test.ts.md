---
source: tests/unit/infrastructure/observability/forbidden.test.ts
source_sha256: cfaee75aad9b559601b548ce8a4581b2d6f875c9a5c68a70247caa0369bb2108
context_sha256: 4e05baae9888655c7c665472e76a13f0a59c8758ce68033c5c14ae6215c7e6ac
generated_at: 2026-12-14T13:54:45.861768+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/observability/forbidden.test.ts

## Purpose
Unit tests for `auditForbidden`, the helper that records an audit entry when a caller is refused access to something. They check what the helper emits to registered audit sinks and when it emits nothing.

## Key elements
- **`jest.spyOn(auditLogger, 'log')`**: stubbed at module load so tests don't write to disk.
- **`received` / `beforeEach`**: clears an `AuditEntry[]` and registers a sink that pushes each entry into it.
- **Test: failed row**: calls `auditForbidden` as a `manager` (`manager-1`) with `targetType: 'order'`, `targetId: 'order-9'` and metadata `{ reason: 'missing_permission', permission: 'override:Order' }`. It expects exactly one entry containing:
  - `action: coreAuditActions.SECURITY_FORBIDDEN`
  - `outcome: 'failure'`
  - `level: 'warn'`
  - `actorUserId: 'manager-1'`
  - the target fields and metadata as passed
- **Test: missing target id**: when `targetId` is omitted, the entry has no `targetId` property at all.
- **Test: no request context**: `auditForbidden(undefined, …)` produces no entries.

## Relationships
- Tests `auditForbidden` from `src/infrastructure/observability/forbidden.ts`.
- Uses `registerAuditSink`, `coreAuditActions` and the `AuditEntry` type from `src/infrastructure/observability/audit.ts`. The sink captures the emitted entries.
- Mocks `auditLogger` from `src/infrastructure/adapters/logger.ts`.
- Builds the caller context with `callerContextAs(role, userId)` from `tests/support/callers.ts`.

## Notes
- `registerAuditSink` is called in every `beforeEach` and the test never unregisters it. Whether sinks accumulate across tests depends on `audit.ts`, which isn't visible here. The tests assert `toHaveLength(1)` on a freshly cleared array.
- The "no request" case is a no-op: no entry reaches the sink.
