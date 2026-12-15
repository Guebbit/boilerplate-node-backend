---
source: src/infrastructure/observability/audit.ts
source_sha256: 6afeaeba534c9772522a6f3e7a04c10f51add4c1bd187d5cd020a694e5cc57b7
context_sha256: e3d5b1ef13ccf469de3d749923a2cb820a79a94f35835d4933de51abbbb79d71
generated_at: 2026-12-14T10:48:51.659027+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/audit.ts

## Purpose
Defines the audit trail emitter: the "who did what to which resource, and did it work" record. It is kept separate from application logging. Entries go to a dedicated always-on `auditLogger` with a stable, machine-readable field set. Optionally, they are also handed to a registered persistence sink so an admin endpoint can query them back.

## Key elements
- **`coreAuditActions`** (re-exported from `./audit-actions.generated`): app-level action strings in `domain.resource.verb` form. These are the actions emitted by guards for requests refused before any domain saw them. The source list is `shared/rules/audit-actions.yaml`.
- **`AuditActionMap`**: an interface augmented per module via declaration merging. The `app` key holds the core actions.
- **`AuditAction`**: the union of every action the build can emit. It is derived from `AuditActionMap`, so deleting a module removes its actions from the union.
- **`AUDIT_ACTOR_ROLES`** (`admin`, `user`, `anonymous`, `system`), **`AUDIT_OUTCOMES`** (`success`, `failure`), **`AUDIT_LEVELS`** (`info`, `warn`): const tuples with matching `AuditActorRole`, `AuditOutcome` and `AuditLevel` types. The comments say they are held equal to the audit-trail contract's enums at compile time.
- **`AuditEvent`**: the event shape. It has these fields:
  - Required: `actorUserId` (`'unknown'` if unresolvable), `actorRole`, `actorScope`, `action`, `outcome`.
  - Optional: `actorRoleName`, `actorCredentialId`, `ip`, `userAgent`, `requestId`, `traceId`, `targetType`, `targetId`, `subjectId`, `metadata`.
- **`AuditEntry`**: `AuditEvent` plus `timestamp` and `level`, both added at emit time.
- **`AuditSink`**: the port type `(entry: AuditEntry) => void`. Implementations must not throw or reject.
- **`registerAuditSink(sink)`**: installs the persistence sink.
- **`emitAuditEvent(event)`**: writes the log line, then passes the entry to the sink if one is registered. The sink call is wrapped in try/catch, and a failure logs `audit.sink.failed` as a warning.
- **`extractRequestContext(context)`**: returns `ip`, `userAgent`, `requestId` and `traceId` from a `CallerContext`. The trace id comes from `getActiveSpanContext()`.
- A non-exported `logAuditEvent` does the logging. It sets the level from the outcome (`info` for success, `warn` for failure) and scrubs credentials from `metadata` with `redactCredentials`. It then calls `auditLogger.log(level, action, event)`.
- The file continues beyond what is documented here. Its doc comment describes role resolution from the caller context, and the `buildAuditEvent` helper is referenced elsewhere.

## Relationships
- **`src/infrastructure/adapters/logger.ts`**: supplies `auditLogger` and `redactCredentials`. The logger's `semanticNamesFormat` renames camelCase fields to OpenTelemetry names in the log line only.
- **`src/infrastructure/observability/span-context.ts`**: `getActiveSpanContext()` supplies the `traceId`.
- **`scripts/docs/generate-audit-actions.ts`**: likely the generator behind the generated actions file, but this file does not state that.
- **Guards and middlewares** (`src/infrastructure/http/middlewares/origin.ts`, `src/infrastructure/http/middlewares/rate-limit.ts`, `src/infrastructure/observability/forbidden.ts`, `src/infrastructure/observability/security-events.ts`, `src/kernel/middlewares/authorizations.ts`): these are the kind of callers the docs describe, emitting core actions for refused requests. `requirePermissionGuard` is named as overriding `actorScope`.
- **Module services** (`src/modules/access/services/role-audit.ts`, `src/modules/account/services/account-deletion.ts`, `src/modules/account/services/caller.ts`, `src/modules/account/services/email-change.ts`, `src/kernel/staff-read.ts`): they emit module-owned actions and use the event fields, such as `subjectId` for staff reads.
- **Sink registration**: the module that stores the audit trail calls `registerAuditSink` in its `onRegistered`.

## Notes
- `infrastructure` is the bottom layer and cannot import `@modules/*` or `@kernel/*`. That is why the sink is a port and `AuditActionMap` is open to module augmentation.
- No registered sink is a supported state. Unit tests and queue workers run without one, and the log line is still written.
- The sink must be fire-and-forget. The sink may be called while the database is disconnected.
- `actorScope` defaults from `context.caller.scope`, which is always resolved in tenant scope. A platform-key check must override it explicitly, or its refusals are recorded as tenant ones.
- Credentials in `metadata` are scrubbed on both the log line and the stored row. Personal fields are scrubbed on the log line only, by the logger pipeline.
- `ip` reflects the proxy address unless Express `trust proxy` is configured.
- `actorRole` is recorded at the time of the action, so later role changes don't rewrite history. `system` marks background jobs (`SYSTEM_ACTOR`) and is kept apart from `admin`.
