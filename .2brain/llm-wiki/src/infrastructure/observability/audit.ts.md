---
source: src/infrastructure/observability/audit.ts
source_sha256: 6afeaeba534c9772522a6f3e7a04c10f51add4c1bd187d5cd020a694e5cc57b7
context_sha256: 1a073075cf55431289c84b7053e4ff0a471ea532c58476b030368099615c96a8
generated_at: 2026-12-14T07:57:28.604294+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/audit.ts

## Purpose
Defines the audit trail emitter: the "who did what to which resource, and did it work" record. It is deliberately separate from application logging. Entries go to a dedicated always-on `auditLogger` with a stable, machine-readable field set, and can optionally be persisted through a registered sink.

## Key elements
- **`coreAuditActions`** (re-exported from `./audit-actions.generated`): the app-level action constants, in `domain.resource.verb` dot-notation. These are only the actions emitted by guards for requests refused before any domain saw them. Domain actions live in each module's own `audit.ts`. The list comes from `shared/rules/audit-actions.yaml`.
- **`AuditActionMap`**: an interface that modules augment via declaration merging. It starts with `app: CoreAuditAction`.
- **`AuditAction`**: the union of every action in the build, derived from `AuditActionMap`. Removing a module removes its actions from the union.
- **`AUDIT_ACTOR_ROLES`, `AUDIT_OUTCOMES`, `AUDIT_LEVELS`** (with the types `AuditActorRole`, `AuditOutcome`, `AuditLevel`): the closed value lists.
  - Roles: `admin`, `user`, `anonymous`, `system`.
  - Outcomes: `success`, `failure`.
  - Levels: `info`, `warn`.
  - The comments say the audit-trail module's contract enums are held equal to these at compile time.
- **`AuditEvent`**: the caller-supplied shape, in camelCase. Its fields:
  - Actor: `actorUserId` (`'unknown'` when unresolvable), `actorRole`, optional `actorRoleName`, optional `actorCredentialId` (public api-key prefix only), and `actorScope`.
  - Action: `action` and `outcome`.
  - Request: optional `ip`, `userAgent`, `requestId` and `traceId`.
  - Target: optional `targetType` and `targetId`.
  - Subject and extras: optional `subjectId` (the person the data is about, set on staff reads) and `metadata`.
- **`AuditEntry`**: an `AuditEvent` plus `timestamp` and `level`, both added at emit time.
- **`AuditSink`**: a port type, `(entry: AuditEntry) => void`. `app.ts` supplies the implementation at boot.
- **`registerAuditSink(sink)`**: installs the persistence sink. The module that stores the audit trail calls it once, in its `onRegistered`.
- **`emitAuditEvent(event)`**: the main entry point. It writes the log line, then passes the entry to the sink if one is registered. A sink that throws is caught and logged as `audit.sink.failed`.
- **`extractRequestContext(context)`**: picks `ip`, `userAgent`, `requestId` and the OTel `traceId` (from `getActiveSpanContext()`) off a `CallerContext`.
- The file continues past what is documented here. It contains at least a role-resolution helper, whose docblock says `unrestricted` and `system` are carried on `context.caller` and computed in `src/kernel/permissions.ts`'s `callerInScope`.

## Relationships
- **`@infrastructure/adapters/logger`**: supplies `auditLogger`, where entries are written, and `redactCredentials`, which scrubs `metadata`.
- **`@infrastructure/observability/span-context`**: `getActiveSpanContext()` provides the trace id.
- **`scripts/docs/generate-audit-actions.ts`**: presumably the generator behind the generated action constants that this file re-exports.
- **Other neighbors**: the middlewares and `forbidden.ts`/`security-events.ts` (guards and refusals), the kernel files, and the notes services. These are the likely emitters and consumers. The visible part of the file does not show how they call into it.

## Notes
- **Log line and stored row**: `emitAuditEvent` always writes the log line, even when no sink is registered. An unregistered sink is a supported state (unit tests, queue workers).
- **Sink contract**: sinks MUST NOT throw or reject and must be fire-and-forget. `emitAuditEvent` also wraps the sink call in a try/catch in case one breaks the contract.
- **Redaction**: credentials in `metadata` are scrubbed once, so the log line and the stored row carry identical metadata. Personal fields stay raw in the row, and only the log line gets them handled by the logger's pipeline.
- **Level**: it is derived from the outcome. `success` logs at `info` and anything else at `warn`, so alerts on `warn` catch failures without knowing the action vocabulary.
- **`actorScope`**: it defaults to `context.caller.scope`, but `context.caller` is always resolved in tenant scope. Platform-key checks must pass the resolved scope explicitly, and `requirePermissionGuard` is the one caller that does.
- **Layering**: `infrastructure` cannot import `@modules/*` or `@kernel/*`. That is why the sink is a port, the action map is augmented by modules, and the role and outcome lists are written here.
- **`ip` reliability**: `ip` is the proxy address unless Express `trust proxy` is configured.
- **Field names**: fields are camelCase in Mongo and the API. The logger's `semanticNamesFormat` renames them to OTel names in the log line only.
