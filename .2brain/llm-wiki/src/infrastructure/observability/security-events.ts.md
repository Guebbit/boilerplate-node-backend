---
source: src/infrastructure/observability/security-events.ts
source_sha256: 291503cc3f8ec2013e6f2c085d4fbf844590905259302aebd1a46f0153175a8f
context_sha256: ad64300740d33e26c9318bdbdaedc7a434241763bf3875ce11acaccc6bc315a7
generated_at: 2026-12-14T07:59:30.343938+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/security-events.ts

## Purpose
Pairs each `security.*` audit action that names an attack with a Prometheus counter. The audit entry is the evidence, while the counter is what an alert rate rule can watch. Both are emitted together from one function, so the log and the metric cannot disagree on the count.

## Key elements
- `securityEventsTotal`: a `prom-client` `Counter` labelled `event`. The label value is the audit action string, bounded by `SecurityEventAction` and never taken from request data.
- `staleCredentialsTotal`: a `Counter` for refused credentials that a customer plausibly still holds, such as expired or revoked sessions and keys, and the keys of a suspended minter. It is meant as a counter plus a log line, not a stored row.
- `SecurityEventAction`: a type, `Extract<AuditAction, \`security.${string}\`>`. It covers the guards' own actions and any that modules declare and register.
- `registerSecurityEvents(actions)`: sets each action's `securityEventsTotal` series to 0 with `inc({ event }, 0)`, so an `increase()` alert sees the first event after a restart. A module that records an attack calls it from its own `audit.ts`.
- `recordSecurityEvent(context, action, metadata?)`: increments `securityEventsTotal` for the action, then calls `recordAudit`. The audit entry has `actorUserId` and `actorRole` set to `'anonymous'`, `outcome: 'failure'`, and the optional `metadata`.

At import time the file pre-registers three core actions: `SECURITY_TOKEN_INVALID_SIGNATURE`, `SECURITY_TOKEN_MALFORMED` and `SECURITY_API_KEY_REVOKED`.

## Relationships
- `audit.ts`: supplies `recordAudit`, `coreAuditActions` and the `AuditAction` type.
- `metrics-registry.ts`: supplies `metricsRegistry`, where both counters are registered.
- `metric-config.ts`: supplies `counterConfig`, which builds each counter's config.
- `@types` (`src/types/index.ts`, with `CallerContext` from `auth-context.ts`): supplies the type of the `context` argument.
- `src/kernel/middlewares/authorizations.ts` and `tests/unit/kernel/authorizations.test.ts` are graph neighbors of this file. The file's own code does not show how they use it.
- `tests/unit/infrastructure/config/ops-rules-schemas.test.ts` is also a graph neighbor, and its link to this file is not shown in the code either.

## Notes
- `recordSecurityEvent` always records the actor as anonymous with a failure outcome, so it suits refused credentials rather than authenticated actions.
- `staleCredentialsTotal` is only defined here. Nothing in this file increments it.
- A new `security.*` action should be passed to `registerSecurityEvents` before it is used, or its series will not exist until the first event.
