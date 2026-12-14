---
source: tests/unit/infrastructure/observability/forbidden.test.ts
source_sha256: cfaee75aad9b559601b548ce8a4581b2d6f875c9a5c68a70247caa0369bb2108
context_sha256: 4e05baae9888655c7c665472e76a13f0a59c8758ce68033c5c14ae6215c7e6ac
generated_at: 2026-12-14T09:11:12.961575+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/observability/forbidden.test.ts

## Purpose
Unit tests for `auditForbidden`, which records a `security.forbidden` audit entry when a request is refused. The tests register an in-memory audit sink and assert on the entries it receives, so nothing is written to disk.

## Key elements
- `jest.spyOn(auditLogger, 'log')`: mocked at module level so no log output goes to disk.
- `received` / `beforeEach`: clears an `AuditEntry[]` and registers a sink that pushes each entry into it.
- Test 1: a call with a manager caller, `targetType: 'order'`, `targetId: 'order-9'` and a metadata reason produces one entry. The entry has action `coreAuditActions.SECURITY_FORBIDDEN`, outcome `failure`, level `warn`, `actorUserId: 'manager-1'`, the target fields, and the metadata passed through.
- Test 2: when `targetId` is omitted, the entry has no `targetId` property at all.
- Test 3: calling `auditForbidden(undefined, ...)` is a no-op and the sink receives nothing.

## Relationships
- `src/infrastructure/observability/forbidden.ts`: the unit under test (`auditForbidden`).
- `src/infrastructure/observability/audit.ts`: provides `registerAuditSink`, `coreAuditActions` and the `AuditEntry` type. These are used to capture and check entries.
- `src/infrastructure/adapters/logger.ts`: exports `auditLogger`, whose `log` method is stubbed so tests do not write to disk.
- `tests/support/callers.ts`: `callerContextAs(role, userId)` builds the caller context passed to `auditForbidden`.

## Notes
- `beforeEach` calls `registerAuditSink` each time, but the file does not show whether sinks accumulate or replace one another. `received` is reset on every test regardless.
- The "no request" case passes `undefined` as the context, which is the file's stand-in for a path with no request behind it.
