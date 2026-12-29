---
source: src/infrastructure/observability/security-events.ts
source_sha256: 0f04197ead07070e7d8596142f832e541ce78c5524ee5949cc01cff9f113090a
context_sha256: cfb4aec9e50be7012d7917ad554aaeaee56b90bcaa0adea94b7c60fe5d09a717
generated_at: 2026-12-29T06:09:58.529674+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/security-events.ts

## Purpose
Pairs each `security.*` audit action that names an attack with a Prometheus counter. The audit entry is the evidence, and the counter is what an alert rate rule can watch. Both are emitted together so they can't disagree on counts.

## Key elements
- `securityEventsTotal`: a `prom-client` `Counter` labelled `event`. The label value is the audit action string. It's bounded by `SecurityEventAction`, never request data. It's registered on `metricsRegistry`, and its config comes from `counterConfig(infrastructureMetricData.securityEventsTotal)`.
- `staleCredentialsTotal`: a `Counter` for refused credentials a customer plausibly still holds. These are expired or revoked sessions, keys and personal tokens, and keys of a banned owner. It is a counter plus a log line, never a stored row, because the FE token expires every few minutes and a row each would be noise. Nothing in this file increments it.
- `SecurityEventAction`: a type, `Extract<AuditAction, \`security.${string}\`>`. It covers the guards' own actions plus any a module declares and registers.
- `registerSecurityEvents(actions)`: calls `securityEventsTotal.inc({ event }, 0)` for each action. This pre-sets the series to 0 so an `increase()` alert sees the first event after a restart. Modules that record an attack call it from their own `audit.ts`.
- `recordSecurityEvent(context, action, metadata?)`: increments the counter for `action`. It then calls `recordAudit` with `actorUserId` and `actorRole` set to `'anonymous'`, `outcome: 'failure'`, and the optional `metadata`.

## Relationships
- `./audit` (`audit.ts`): supplies `recordAudit`, `coreAuditActions` and the `AuditAction` type.
- `./metrics-registry`: supplies the `metricsRegistry` that both counters register on.
- `metric-config`: `counterConfig` builds the counter options. The metric definitions come from `metrics.generated`.
- `@types` (`CallerContext`): the type of the `context` parameter. `src/types/auth-context.ts` and `src/types/index.ts` are neighbors on the types side.
- `src/modules/observability/audit.ts`: per the doc comment, modules that record an attack call `registerSecurityEvents` from their own `audit.ts`.
- `src/kernel/middlewares/authorizations.ts`: a graph neighbor, likely a caller of the recording functions. The file doesn't show this.
- Tests: `tests/integration/security-events.test.ts`, `tests/unit/kernel/authorizations.test.ts` and `tests/unit/infrastructure/config/ops-rules-schemas.test.ts`.

## Notes
- At import time the module pre-registers three core actions: `SECURITY_TOKEN_INVALID_SIGNATURE`, `SECURITY_TOKEN_MALFORMED` and `SECURITY_API_KEY_REVOKED`. Any other action must be registered by its owner, or its series won't exist at 0 until the first event.
- `recordSecurityEvent` always records the actor as `'anonymous'`, because it is meant for refused requests.
- See `docs/understand/observability-layer.md#the-layer-in-one-table`.
