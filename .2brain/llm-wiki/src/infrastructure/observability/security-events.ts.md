---
source: src/infrastructure/observability/security-events.ts
source_sha256: a8983b294e34f045c2f2d643300e5b315dbf41d43f4a00353f187e52ee98d980
context_sha256: ad64300740d33e26c9318bdbdaedc7a434241763bf3875ce11acaccc6bc315a7
generated_at: 2026-12-24T04:23:56.804993+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/security-events.ts

## Purpose
Pairs each `security.*` audit action that names an attack with a Prometheus counter. The audit entry is the evidence and the counter is what an alert rate rule can watch. Both are emitted together so they can't disagree on counts.

## Key elements
- `securityEventsTotal`: a `Counter` of attacks on a credential, labelled `event`. The label is the audit action string, which is bounded by `SecurityEventAction`, never by request data.
- `staleCredentialsTotal`: a `Counter` for refused credentials a customer plausibly still holds (expired or revoked sessions and keys, and keys of a banned owner). It is a counter and a log line only, with no stored row.
- `SecurityEventAction`: a type, the `security.*` subset of `AuditAction`. It covers the guards' own actions and any a module registers.
- `registerSecurityEvents(actions)`: sets each action's counter series to 0 so an `increase()` alert sees the first event after a restart. Modules that record attacks call it from their own `audit.ts`.
- `recordSecurityEvent(context, action, metadata?)`: increments `securityEventsTotal` for the action, then calls `recordAudit` with these fixed values:
  - actor user ID `anonymous`
  - actor role `anonymous`
  - outcome `failure`
  - optional `metadata`, passed through only when given

## Relationships
- `src/infrastructure/observability/audit.ts`: supplies `recordAudit`, `coreAuditActions` and the `AuditAction` type. This file pre-registers three core actions at import time: `SECURITY_TOKEN_INVALID_SIGNATURE`, `SECURITY_TOKEN_MALFORMED` and `SECURITY_API_KEY_REVOKED`.
- `src/infrastructure/observability/metrics-registry.ts`: provides `metricsRegistry`, where both counters are registered.
- `src/infrastructure/observability/metric-config.ts`: provides `counterConfig`, which builds each counter's options from the generated `infrastructureMetricData`.
- `src/types/index.ts` and `src/types/auth-context.ts`: provide the `CallerContext` type taken by `recordSecurityEvent`, imported via the `@types` alias.
- `src/kernel/middlewares/authorizations.ts` and its test `tests/unit/kernel/authorizations.test.ts` are graph neighbors. The file itself shows no direct link to them.
- `tests/unit/infrastructure/config/ops-rules-schemas.test.ts` is also a graph neighbor, and the file shows no direct link to it either.

## Notes
- `recordSecurityEvent` always records the actor as `anonymous` with outcome `failure`, so it suits refused, unauthenticated requests rather than authenticated actors.
- The counter is incremented before the audit call.
- Registering extra actions is only needed for zero-initialisation. The label set is not enforced at runtime, only through the `SecurityEventAction` type.
