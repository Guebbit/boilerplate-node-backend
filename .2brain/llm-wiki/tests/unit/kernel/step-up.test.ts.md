---
source: tests/unit/kernel/step-up.test.ts
source_sha256: b77fee0e59a86d6beb2166c366177940d6825818ab1bbff179d68e74c52428a7
context_sha256: b202410d0cdebb2e59210173d3d5c497b9fb32745960cbacb551f602c037b504
generated_at: 2026-12-14T09:17:06.970712+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/step-up.test.ts

## Purpose
Unit tests for step-up authentication on the "empty tier". No rule in `shared/authorization-keys.generated.yaml` declares `stepUp` here, so `requirePermission` never challenges, and `requireFreshAuth` refuses callers that cannot step up. Cases that need a rule demanding step-up (a stale session being challenged, the challenge being audited) are deferred until a fork declares one.

## Key elements
- `emitAuditEvent` / `logAuditLine`: `jest.fn()` spies. The first stands in for the stored-row audit emitter, the second for the log-only emitter, which writes a line with no stored row.
- `jest.mock('@infrastructure/observability/audit', ...)`: keeps the real module but overrides `emitAuditEvent`. It also reroutes `recordAudit` to `emitAuditEvent(buildAuditEvent(...))` and `recordAuditLine` to `logAuditLine(buildAuditEvent(...))`. Both return early when there is no context.
- `makeRequest(context)`: builds a stubbed `Request` with `authContext`, a tenant-scoped `caller`, path `/notes/n1`, method `DELETE`, and empty headers.
- `makeResponse`: an alias of `makeResponseStub`.
- `auditedReason()`: returns `metadata.reason` from the first `emitAuditEvent` call, or `undefined`.
- Test cases:
  - A key that does not demand step-up: `requirePermission('update', 'Note')` calls `next` once for a session with `authTime: 0`.
  - `requireFreshAuth('critical')` with no session on the request:
    - An API-key caller (`credentialId: 'key-1'`) gets 403 with `FORBIDDEN`. The audit reason is `credential_cannot_step_up`, and `next` is not called.
    - A request with no caller gets 401. No audit row is emitted, one log-only line is written, and `next` is not called.

## Relationships
- `src/kernel/middlewares/authorizations.ts`: provides `requirePermission` and `requireFreshAuth`, the code under test.
- `src/kernel/permissions.ts`: `callerInScope(context, 'tenant')` builds the `caller` on the request stubs.
- `src/types/auth-context.ts` / `src/types/index.ts`: supply the `AuthContext` type, imported from `@types`.
- `tests/support/callers.ts`: `asAdmin('u1')` provides an admin auth context.
- `tests/support/express.ts`: `makeResponseStub` provides the response stub.
- `tests/support/stub.ts`: `asStub` casts partial objects to `Request` and `NextFunction`.

## Notes
- The audit mock reroutes `recordAudit` and `recordAuditLine` because they close over their own module's real emitters, so overriding only `emitAuditEvent` would not capture the step-up path's calls.
- The `beforeEach` clears only `emitAuditEvent`. `logAuditLine` is never cleared, so its call count accumulates across tests unless Jest config resets mocks.
- The file declares `// requires-module: notes`.
