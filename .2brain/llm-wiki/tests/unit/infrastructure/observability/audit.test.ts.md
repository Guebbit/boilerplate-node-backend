---
source: tests/unit/infrastructure/observability/audit.test.ts
source_sha256: 85d88829dfeaa6ee0d3b85c9cf9f622fff9239747b3ea6c13a5a4af6198b1f22
context_sha256: 935e705b1a4c52e4a6f50a1be49d30fb5459ad9598379c9bdfbb2190b5dd1038
generated_at: 2026-12-14T09:11:03.827281+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/observability/audit.test.ts

## Purpose
Unit tests for the audit-event emitter in `@infrastructure/observability/audit`. They cover how events are built, logged and handed to a pluggable persistence sink. They also cover how the actor role and request context are derived. The tests use only app-tier actions, so no domain module needs to be present.

## Key elements
- **Setup:** `auditLogger.log` and `auditLogger.warn` are replaced with `jest.spyOn(...).mockImplementation(...)`, so nothing is written to disk. `SAMPLE_ACTION` (`SECURITY_FORBIDDEN`) and `OTHER_SAMPLE_ACTION` (`SECURITY_REAUTH_REQUIRED`) are the stand-in actions used throughout.
- **`coreAuditActions`:** checks that `SECURITY_UNAUTHORIZED`, `SECURITY_FORBIDDEN` and `SECURITY_RATE_LIMIT_HIT` map to `security.*` strings.
- **`emitAuditEvent`:**
  - Logs at `info` for a success outcome and at `warn` for a failure outcome, including `security.unauthorized`.
  - Passes the action and all event fields through to `auditLogger.log`.
- **`recordAudit`:** with an `undefined` caller context (a background job), it emits nothing to the sink or the logger.
- **`registerAuditSink`:**
  - The registered sink receives the `AuditEntry`.
  - Metadata is scrubbed, so `token` and `password` (including nested ones) become `[REDACTED]`. Other keys and the `ip` stay raw.
  - The entry's `timestamp` is a `Date`, and its `level` is derived from the outcome.
  - A no-op sink still lets the log line be written.
  - A throwing sink does not escape. It is reported through `auditLogger.warn('audit.sink.failed', { error })`.
- **`extractRequestContext`:** returns `ip`, `userAgent` and `requestId`, and returns `undefined` for missing fields. `traceId` is `undefined` when no OTel span is active.
- **`buildAuditEvent`:**
  - Adds the caller's `clientRequestId` to `metadata`, merged with any existing metadata. When the caller sent none, `metadata` is omitted entirely.
  - The default `actorRole` is `anonymous` for a caller with no id and `user` for an authenticated caller holding only some keys. It is `admin` for a caller holding every key its scope declares, and the tests also check a `system` actor (`callerContextAs('system', 'system')`). Further cases may follow in the file.

## Relationships
- **`src/infrastructure/observability/audit.ts`:** the module under test. It supplies `buildAuditEvent`, `emitAuditEvent`, `extractRequestContext`, `recordAudit`, `recordAuditLine`, `registerAuditSink`, `coreAuditActions` and the `AuditEvent` and `AuditEntry` types.
- **`src/infrastructure/adapters/logger.ts`:** supplies `auditLogger`. Its `log` and `warn` methods are spied on and mocked to assert levels, payloads and sink-failure warnings.
- **`tests/support/callers.ts`:** supplies `callerContextAs`, `strangerCaller` and `testCallerContext`, the caller fixtures used to build anonymous, user, admin and system contexts.

## Notes
- The sink lives in a module-level closure. The `recordAudit` and `registerAuditSink` suites reset it with `afterEach(() => registerAuditSink(() => {}))`, so one test's sink does not receive the next test's events.
- `timestamp` must be a `Date` rather than an ISO string, so the TTL index and `timestamp: -1` sort work on a real BSON date.
- The `system` actor is unrestricted like `admin`, so the role resolver has to check for `system` first. Otherwise a background job's action would be logged as an admin's.
- The `registerAuditSink` suite's `beforeEach` calls `jest.clearAllMocks()` so call counts start fresh.
