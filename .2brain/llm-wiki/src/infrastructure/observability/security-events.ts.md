---
source: src/infrastructure/observability/security-events.ts
source_sha256: a8983b294e34f045c2f2d643300e5b315dbf41d43f4a00353f187e52ee98d980
context_sha256: cfb4aec9e50be7012d7917ad554aaeaee56b90bcaa0adea94b7c60fe5d09a717
generated_at: 2026-12-24T23:45:37.906045+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/security-events.ts

## Purpose
Pairs each `security.*` audit action that names an attack with a Prometheus counter. The audit entry is the evidence, and the counter is what an alert rate rule can watch. Both are emitted together, so the log and the metric always agree on how many events there were.

## Key elements
- `securityEventsTotal`: a `prom-client` Counter labelled `event`. The label is the audit action string, bounded by `SecurityEventAction`, never request data. It is registered on `metricsRegistry`.
- `staleCredentialsTotal`: a Counter for refused credentials a customer plausibly still holds. These are expired or revoked sessions and keys, and keys of a banned owner. It is a counter and a log line only, never a stored row.
- `SecurityEventAction`: a type, `Extract<AuditAction, \`security.${string}\`>`. It covers the guards' own actions plus any a module declares and registers.
- `registerSecurityEvents(actions)`: pre-sets each action's counter series to 0, so an `increase()` alert sees the first event after a restart. Modules that record an attack call it from their own `audit.ts`.
- `recordSecurityEvent(context, action, metadata?)`: increments `securityEventsTotal` for the action and calls `recordAudit`. The audit entry has `actorUserId` and `actorRole` set to `'anonymous'`, outcome `'failure'`, and optional metadata such as the route.

## Relationships
- `./audit` (`src/infrastructure/observability/audit.ts`): supplies `recordAudit`, `coreAuditActions` and the `AuditAction` type. `coreAuditActions` provides the three actions registered at load time: `SECURITY_TOKEN_INVALID_SIGNATURE`, `SECURITY_TOKEN_MALFORMED` and `SECURITY_API_KEY_REVOKED`.
- `./metrics-registry` (`src/infrastructure/observability/metrics-registry.ts`): provides `metricsRegistry`, where both counters are registered.
- `src/infrastructure/observability/metric-config.ts`: `counterConfig` builds the counter options from the generated metric data.
- `@types` (`src/types`): supplies the `CallerContext` type.
- `src/modules/observability/audit.ts`: the module-level audit file. Modules that declare their own `security.*` actions follow the pattern of registering them through `registerSecurityEvents`.
- `src/kernel/middlewares/authorizations.ts`: presumably where the guards refuse requests. The tests `tests/integration/security-events.test.ts` and `tests/unit/kernel/authorizations.test.ts` cover this behaviour.

## Notes
- Registering the base actions runs as an import side effect, and the module creates the counters on import.
- `recordSecurityEvent` always records the actor as anonymous, because these events are refused credentials.
- A new `security.*` action should be registered with `registerSecurityEvents`. Otherwise its series does not exist until the first event, and an `increase()` alert can miss that event.
