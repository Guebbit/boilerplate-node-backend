---
source: tests/unit/infrastructure/observability/audit.test.ts
source_sha256: fb9c0d9b0ee04a861461c020652f7a84808943e81e8a8b1c68ca1bc571806528
context_sha256: 935e705b1a4c52e4a6f50a1be49d30fb5459ad9598379c9bdfbb2190b5dd1038
generated_at: 2026-12-24T23:42:33.763057+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/observability/audit.test.ts

## Purpose
Unit tests for the audit-event emitter in `@infrastructure/observability/audit`. They check that audit events are logged at the right level, handed to a registered persistence sink, scrubbed of credentials, and built with the correct actor role. They also check that a failing sink can never break the request being served.

## Key elements
- **`SAMPLE_ACTION` / `OTHER_SAMPLE_ACTION`**: two app-tier actions (`coreAuditActions.SECURITY_FORBIDDEN` and `SECURITY_REAUTH_REQUIRED`). They let the emitter run with no module present. Which action is used doesn't matter to the assertions.
- **Module-level spies**: `auditLogger.log` and `auditLogger.warn` are mocked, so nothing is written to disk.
- **`emitAuditEvent`**:
  - Logs at `info` for a `success` outcome and `warn` for a `failure` outcome.
  - Passes all event fields through to the logger.
- **`recordAudit`**: with `undefined` caller context (a background job), it emits nothing. Neither the sink nor the logger is called.
- **`registerAuditSink`**:
  - Hands the emitted `AuditEntry` to the sink.
  - Redacts credential keys in metadata (`token`, nested `password` become `[REDACTED]`) while leaving other keys and the raw `ip` untouched.
  - Stamps `timestamp` as a `Date` (so the BSON date, TTL index and `timestamp: -1` sort work) and sets `level` from the outcome.
  - Still writes the log line when the sink does nothing.
  - Swallows a throwing sink, then logs `audit.sink.failed` through `auditLogger.warn` with the original `Error` under `error`.
- **`extractRequestContext`**: pulls `ip`, `userAgent` and `requestId`. `traceId` is `undefined` without an active OTel span.
- **`buildAuditEvent`**:
  - Adds the caller's `clientRequestId` to `metadata` alongside the call site's metadata, and adds no `metadata` property when the caller sent none.
  - Defaults `actorRole` to `anonymous` (no id), `user` (authenticated with only some keys), `admin` (holds every key its scope declares) or `system` (the system actor).
- **`recordAuditLine`**: writes only the log line and never calls the sink. The test uses `security.unauthorized` with route, method and reason metadata.

## Relationships
- **`src/infrastructure/observability/audit.ts`**: the module under test. It supplies `buildAuditEvent`, `emitAuditEvent`, `extractRequestContext`, `recordAudit`, `recordAuditLine`, `registerAuditSink`, `coreAuditActions` and the `AuditEvent` / `AuditEntry` types.
- **`src/infrastructure/adapters/logger.ts`**: provides `auditLogger`. Its `log` and `warn` methods are spied on and mocked to check levels, payloads and the sink-failure warning.
- **`tests/support/callers.ts`**: provides the caller fixtures `callerContextAs`, `strangerCaller` and `testCallerContext`. They supply caller contexts for the role-resolution, request-context and metadata cases.

## Notes
- The sink lives in a module closure. Each `describe` that registers a sink uses `afterEach(() => registerAuditSink(() => {}))` to put an inert sink back. Without that reset, a sink would receive the next test's events.
- Role resolution must check `system` before `admin`, because both are unrestricted. The `admin` case guards an earlier bug where admin actions were logged as `user`.
- Sink failures are reported through `auditLogger.warn`, not swallowed silently. They are never rethrown to the caller.
