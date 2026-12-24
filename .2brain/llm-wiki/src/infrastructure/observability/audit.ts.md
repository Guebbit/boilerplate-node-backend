---
source: src/infrastructure/observability/audit.ts
source_sha256: 685ba52ac8da0f2af3270965e9f36d966c5878d06e79f151f11dd35e12d7f3f4
context_sha256: 1a073075cf55431289c84b7053e4ff0a471ea532c58476b030368099615c96a8
generated_at: 2026-12-24T04:23:43.713580+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/audit.ts

## Purpose
Defines the audit trail: the "who did what to which resource, and did it work" record. It is kept separate from application logging. Entries go to a dedicated always-on `auditLogger` with a stable, machine-readable field set. A persistence sink can optionally be plugged in so entries can be queried back later.

## Key elements
- **`coreAuditActions`** (re-exported from `./audit-actions.generated`): app-level action constants in `domain.resource.verb` form. They cover requests refused by guards before any domain saw them. The list is sourced from `shared/rules/audit-actions.yaml`.
- **`AuditActionMap`**: an interface that each module augments through declaration merging. It starts with only `app`.
- **`AuditAction`**: the union of every action the build can emit. It shrinks when a module is removed.
- **`AUDIT_ACTOR_ROLES`, `AUDIT_OUTCOMES`, `AUDIT_LEVELS`**: const tuples (`admin|user|anonymous|system`, `success|failure`, `info|warn`) with derived types `AuditActorRole`, `AuditOutcome` and `AuditLevel`. They are written here so the emitter works without the audit-trail module. Per the comments, they are held equal to that module's contract enums.
- **`AuditEvent`**: the event shape. Fields:
  - Actor: `actorUserId`, `actorRole`, optional `actorRoleName`, optional `actorCredentialId`, and `actorScope`.
  - Action: `action` and `outcome`.
  - Request context: optional `ip`, `userAgent`, `requestId` and `traceId`.
  - Target: optional `targetType` and `targetId`.
  - Person the data is about: optional `subjectId`.
  - Extras: optional `metadata`.
- **`AuditEntry`**: an `AuditEvent` plus `timestamp` and `level`, both added at emit time.
- **`AuditSink`**: a port, `(entry) => void`. Implementations must not throw or reject.
- **`registerAuditSink(sink)`**: installs the sink. It is called once, by the module that stores the audit trail, in its `onRegistered`.
- **`emitAuditEvent(event)`**: the main entry point. It writes the log line, then passes the entry to the sink if one is registered.
- **`extractRequestContext(context)`**: pulls `ip`, `userAgent`, `requestId` and `traceId` from a `CallerContext`. The trace id comes from `getActiveSpanContext()`.
- The file continues past what is shown here, and the visible text begins a role-resolution helper. Its remaining behavior is not documented on this page.

## Relationships
- **`src/infrastructure/adapters/logger.ts`**: supplies `auditLogger`, used for the log line and for sink-failure warnings. It also supplies `redactCredentials`, which scrubs `metadata`.
- **`src/infrastructure/observability/span-context.ts`**: `getActiveSpanContext()` provides the trace id.
- **`scripts/docs/generate-audit-actions.ts`**: appears in the dependency graph. It is presumably what produces the generated actions file that `coreAuditActions` comes from, though this file does not say so.
- **Module audit code** (for example under `src/modules/notes`): these consume the exported types and emit functions. Modules extend `AuditActionMap`. `infrastructure` imports nothing from modules or `@kernel`.
- **Other neighbors** (`src/infrastructure/http/middlewares/origin.ts`, `src/infrastructure/http/middlewares/rate-limit.ts`, `src/infrastructure/observability/forbidden.ts`, `src/infrastructure/observability/security-events.ts`, `src/kernel/middlewares/authorizations.ts`, `src/kernel/registry.ts`, `src/kernel/staff-read.ts`): they appear in the dependency graph. The visible part of the file shows no direct interaction with them beyond the guards emitting the app-level actions.

## Notes
- **Log line:** `emitAuditEvent` always writes it, even when no sink is registered. That is a supported state, for example in unit tests and queue workers.
- **Log level:** `info` for `success`, `warn` for `failure`, so alerts on `warn` catch failures without knowing the action vocabulary.
- **Credential scrubbing:** it happens once, so the log line and the stored row carry the same `metadata`. Personal fields stay raw in the stored row. Only the log line has them removed, by the logger's own pipeline.
- **Sink errors:** a sink that throws anyway is caught and logged as a warning with the action name `audit.sink.failed`. It never fails the request.
- **`actorScope`:** it defaults to `context.caller.scope`, which is always tenant scope. A platform-key check must pass the resolved scope explicitly. `requirePermissionGuard` is the one caller that does.
- **`ip`:** it is only meaningful behind a proxy if Express `trust proxy` is configured.
- **Field names:** camelCase here, in Mongo and in the API. The logger's `semanticNamesFormat` renames them to OpenTelemetry names in the log line only.
- **`actorUserId`:** it is `'unknown'` when unresolvable, never omitted.
