---
source: src/infrastructure/observability/audit.ts
source_sha256: 685ba52ac8da0f2af3270965e9f36d966c5878d06e79f151f11dd35e12d7f3f4
context_sha256: d42c116a1e4db07c60073e8ea3401322292d656b0f6eab48e92838639fb444e4
generated_at: 2026-12-29T06:09:29.593390+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/audit.ts

## Purpose
Defines the audit trail emitter: the "who did what to which resource, and did it work" record. It is kept separate from application logging. Entries go to a dedicated always-on `auditLogger` with a stable, machine-readable field set. The file also defines the vocabulary (actions, roles, outcomes, levels) and a persistence port. `infrastructure` sits at the bottom of the dependency graph, so it can't import modules or the kernel.

## Key elements
- `coreAuditActions` (re-exported from `./audit-actions.generated`): app-level actions, in `domain.resource.verb` form. They are emitted by guards for requests refused before any domain saw them. The list comes from `shared/rules/audit-actions.yaml`.
- `AuditActionMap`: an interface that each module extends through declaration merging. It starts with `app: CoreAuditAction`.
- `AuditAction`: the union of every action value in `AuditActionMap`. Deleting a module removes its actions from the union.
- `AUDIT_ACTOR_ROLES` (`admin`, `user`, `anonymous`, `system`), `AUDIT_OUTCOMES` (`success`, `failure`) and `AUDIT_LEVELS` (`info`, `warn`): const tuples with derived types `AuditActorRole`, `AuditOutcome` and `AuditLevel`. The audit-trail contract's enums are held equal to them.
- `AuditEvent`: the entry shape. It has:
  - actor fields: `actorUserId`, `actorRole`, `actorRoleName?`, `actorCredentialId?`, `actorScope`;
  - the `action` and its `outcome`;
  - request fields: `ip`, `userAgent`, `requestId`, `traceId`;
  - target fields: `targetType`, `targetId`, `subjectId`;
  - `metadata`.
- `AuditEntry`: an `AuditEvent` plus `timestamp` and `level`, both added at emit time.
- `AuditSink`: a fire-and-forget persistence port, `(entry) => void`.
- `registerAuditSink(sink)`: installs the sink. The module that stores the audit trail calls it in `onRegistered`.
- `emitAuditEvent(event)`: the main entry point. It logs the line, then passes an `AuditEntry` to the sink if one is registered.
- `extractRequestContext(context)`: builds `ip`, `userAgent`, `requestId` and `traceId` from a `CallerContext`. The trace id comes from `getActiveSpanContext()`.
- The file also contains a documented actor-role resolver from the caller context. It is cut off in the visible content, so its name and signature aren't shown.

## Relationships
- `@infrastructure/adapters/logger` supplies `auditLogger` and `redactCredentials`.
- `span-context.ts` supplies `getActiveSpanContext()` for the trace id.
- `audit-actions.generated` is the source of `coreAuditActions`. `scripts/docs/generate-audit-actions.ts` is the likely generator, though the file doesn't say so.
- `registerAuditSink` is called by the module that stores the audit trail, which is not among the listed neighbors.
- The `CallerContext` and `AuthorizationScope` types come from `@types`. Per the docblock, `requirePermissionGuard` overrides `actorScope` for platform-key checks.
- The `registry.ts`, `authorizations.ts`, `staff-read.ts`, `role-audit.ts`, `account-deletion.ts` and `email-change-undo.ts` neighbors are not referenced in the visible content.

## Notes
- `emitAuditEvent` writes the log line first and never depends on the sink. With no sink registered (unit tests, queue workers), it still logs.
- Sinks MUST NOT throw or reject. `emitAuditEvent` also wraps the sink call in try/catch and logs `audit.sink.failed` as a safety net.
- Credentials in `metadata` are scrubbed once, so the log line and the stored row match. Personal fields stay raw in the stored row and are handled by the logger pipeline for the line.
- The log level follows the outcome: `success` is `info` and anything else is `warn`.
- `ip` reflects the proxy address unless Express `trust proxy` is configured.
- `actorScope` defaults from `context.caller.scope`, which is always tenant scope. Platform checks must pass it explicitly.
- The field names are camelCase. The logger's `semanticNamesFormat` renames them to OpenTelemetry names in the log line only.
- Don't reshape the field set for convenience. It is a stable compliance artefact.
