---
source: src/infrastructure/observability/audit.ts
source_sha256: 685ba52ac8da0f2af3270965e9f36d966c5878d06e79f151f11dd35e12d7f3f4
context_sha256: e3d5b1ef13ccf469de3d749923a2cb820a79a94f35835d4933de51abbbb79d71
generated_at: 2026-12-24T23:45:25.262601+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/audit.ts

## Purpose
Defines the audit trail: the "who did what to which resource, and did it work" record. It is kept separate from application logging. Entries go to a dedicated, always-on `auditLogger` with a stable, machine-readable field set. Entries can also be handed to a persistence sink so an admin endpoint can query them back.

## Key elements
- **`coreAuditActions`** – re-exported from `./audit-actions.generated`. These are the app-level actions, emitted by guards for requests refused before any domain saw them. The list comes from `shared/rules/audit-actions.yaml`. Domain actions live in each module's own `audit.ts`.
- **`AuditActionMap`** – an interface that modules augment through declaration merging. It starts with `app: CoreAuditAction`.
- **`AuditAction`** – the union of every action in the build. Removing a module removes its actions from the union.
- **`AUDIT_ACTOR_ROLES`, `AUDIT_OUTCOMES`, `AUDIT_LEVELS`** – const arrays with matching types `AuditActorRole` (`admin`/`user`/`anonymous`/`system`), `AuditOutcome` (`success`/`failure`) and `AuditLevel` (`info`/`warn`).
- **`AuditEvent`** – the caller-supplied shape:
  - Always present: `actorUserId` (`'unknown'` if unresolvable), `actorRole`, `actorScope`, `action`, `outcome`.
  - Optional: `actorRoleName`, `actorCredentialId`, `ip`, `userAgent`, `requestId`, `traceId`, `targetType`, `targetId`, `subjectId` and `metadata`.
- **`AuditEntry`** – `AuditEvent` plus `timestamp` and `level`, both added at emit time.
- **`AuditSink`** – a `(entry) => void` port for persistence. Implementations must not throw or reject.
- **`registerAuditSink(sink)`** – installs the sink. It is called once by the module that stores the audit trail.
- **`emitAuditEvent(event)`** – writes the log line, then passes the entry to the sink if one is registered. Any exception the sink throws is caught and logged as `audit.sink.failed`.
- **`extractRequestContext(context)`** – pulls `ip`, `userAgent`, `requestId` and `traceId` from a `CallerContext`. The trace id comes from `getActiveSpanContext()`.
- The file also contains a docblock for resolving the actor role from the caller context. The rest of that function is not shown here.

## Relationships
- Uses `auditLogger` and `redactCredentials` from `src/infrastructure/adapters/logger.ts`.
- Uses `getActiveSpanContext` from `src/infrastructure/observability/span-context.ts` to fill `traceId`.
- Imports the `CallerContext` and `AuthorizationScope` types from `@types`.
- `scripts/docs/generate-audit-actions.ts` is a neighbor, so it most likely relates to the generated list of core actions that this file re-exports.
- Other files in the graph, such as `src/infrastructure/observability/forbidden.ts`, `src/infrastructure/observability/security-events.ts`, `src/infrastructure/http/middlewares/origin.ts`, `src/infrastructure/http/middlewares/rate-limit.ts`, `src/kernel/middlewares/authorizations.ts` and the account and access services, are linked to this file by the dependency graph. Their exact usage is not visible in the shown content.

## Notes
- `infrastructure` cannot import `@modules/*` or `@kernel/*`. For that reason the sink is injected at boot, and the role, outcome and level lists are declared here. A model keeps these lists equal to the audit-trail contract's enums at compile time.
- Having no registered sink is a supported state (unit tests, queue workers). The log line is always written.
- The log level mirrors the outcome: failures log at `warn` and successes at `info`. The action string doubles as the log message.
- `metadata` has credentials scrubbed once, before logging and before the sink sees it. Personal fields stay raw in the stored row and are handled by the logger's own pipeline for the log line.
- `actorScope` defaults to `context.caller.scope`, which is always tenant scope. A platform-key check must override it explicitly. `requirePermissionGuard` is the one caller that does this.
- `ip` is the proxy's address unless Express `trust proxy` is configured.
- The audit field set is meant to stay stable and must not be reshaped for convenience.
- Field names are camelCase here, in Mongo and in the API. The logger's `semanticNamesFormat` renames them to OpenTelemetry names in the log line only.
