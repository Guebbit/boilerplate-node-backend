---
source: tests/unit/infrastructure/observability/audit.test.ts
source_sha256: 85d88829dfeaa6ee0d3b85c9cf9f622fff9239747b3ea6c13a5a4af6198b1f22
context_sha256: 935e705b1a4c52e4a6f50a1be49d30fb5459ad9598379c9bdfbb2190b5dd1038
generated_at: 2026-12-14T13:54:38.993706+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/observability/audit.test.ts

## Purpose
Unit tests for the audit-event module (`@infrastructure/observability/audit`). They check how audit events are shaped, which log level they get, how they reach the logger and the registered sink, and how the actor role is derived from a caller context. `auditLogger.log` and `auditLogger.warn` are mocked, so nothing is written to disk.

## Key elements
- **`SAMPLE_ACTION` / `OTHER_SAMPLE_ACTION`**: two app-level actions (`SECURITY_FORBIDDEN`, `SECURITY_REAUTH_REQUIRED`) from `coreAuditActions`. The emitter is tested without any domain module present.
- **`coreAuditActions` suite**: checks the string values of the three actions core owns: `security.unauthorized`, `security.forbidden` and `security.rate_limit_hit`.
- **`emitAuditEvent` suite**:
  - A success outcome logs at `info`, and a failure logs at `warn`.
  - `security.unauthorized` logs at `warn`.
  - All event fields (target, trace id, metadata and so on) are passed through to the logger.
- **`recordAudit` suite**: with an `undefined` caller context (a background job), nothing reaches the sink or the logger.
- **`registerAuditSink` suite**:
  - The sink receives the emitted entry.
  - Credentials in metadata are redacted as `[REDACTED]`, including in nested objects, while `ip` stays raw.
  - The entry's `timestamp` is a `Date`, not an ISO string, and `level` comes from the outcome.
  - The log line is still written when the sink does nothing.
  - A throwing sink does not propagate. Instead, `auditLogger.warn('audit.sink.failed', { error })` is called.
- **`extractRequestContext` suite**: pulls `ip`, `userAgent` and `requestId` from the request, and returns `undefined` for missing fields. `traceId` is undefined in tests because no OTel span is active.
- **`buildAuditEvent` suites**:
  - The caller's `clientRequestId` is merged into `metadata`. When the caller sent none, no `metadata` property is added.
  - The default `actorRole` is `anonymous` for a caller with no id, `user` for an authenticated caller holding only some keys, and `admin` for a caller holding every key its scope declares.
  - A `system` actor test is also present, and the visible part of it says it must be checked before `admin`.

## Relationships
- **`src/infrastructure/observability/audit.ts`**: the module under test. It supplies `buildAuditEvent`, `emitAuditEvent`, `extractRequestContext`, `recordAudit`, `recordAuditLine`, `registerAuditSink`, `coreAuditActions` and the `AuditEvent` and `AuditEntry` types.
- **`src/infrastructure/adapters/logger.ts`**: provides `auditLogger`, whose `log` and `warn` methods are mocked in this file to assert levels and payloads.
- **`tests/support/callers.ts`**: provides the caller fixtures `callerContextAs`, `strangerCaller` and `testCallerContext`, which stand in for authenticated, anonymous, admin and system callers.

## Notes
- The sink is held in a module-level closure. The `recordAudit` and `registerAuditSink` suites reset it with `afterEach(() => registerAuditSink(() => {}))`, so one test's sink cannot receive later tests' events.
- Each suite that asserts on log calls runs `jest.clearAllMocks()` in `beforeEach`.
- The tests state that audit emission must never break the request path: a failing sink must not turn a successful operation into an error.
