---
source: src/infrastructure/observability/security-events.ts
source_sha256: 291503cc3f8ec2013e6f2c085d4fbf844590905259302aebd1a46f0153175a8f
context_sha256: cfb4aec9e50be7012d7917ad554aaeaee56b90bcaa0adea94b7c60fe5d09a717
generated_at: 2026-12-14T10:50:50.589994+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/security-events.ts

## Purpose
Pairs each `security.*` audit action that names an attack with a Prometheus counter. The audit entry is the evidence and the counter is what an alert rate rule can watch. Both are emitted together so they cannot disagree about how many events occurred.

## Key elements
- `securityEventsTotal` – `prom-client` Counter labelled by `event`. The label is the audit action string, bounded by `SecurityEventAction`, never request data. It is registered on `metricsRegistry`.
- `staleCredentialsTotal` – Counter for refused credentials a customer plausibly still holds: expired or revoked sessions and keys, and keys of a suspended minter. It is a counter and a log line only, never a stored row, because the FE token expires every few minutes.
- `SecurityEventAction` – type: any `AuditAction` matching `` `security.${string}` ``. This covers the guards' own actions plus whatever a module declares and registers.
- `registerSecurityEvents(actions)` – pre-sets each action's series to 0 so an `increase()` alert sees the first event after a restart. Modules that record an attack call it from their own `audit.ts`.
- `recordSecurityEvent(context, action, metadata?)` – increments the counter, then calls `recordAudit` with `outcome: 'failure'`, `actorUserId: 'anonymous'` and `actorRole: 'anonymous'`. Optional `metadata` is included only when provided.

## Relationships
- `./audit` – supplies `recordAudit`, `coreAuditActions` and the `AuditAction` type.
- `./metrics-registry` – supplies `metricsRegistry`, where both counters are registered.
- `./metric-config` – supplies `counterConfig`, which builds the counter definitions.
- `@types` – supplies `CallerContext` (see `src/types/auth-context.ts` and `src/types/index.ts`).
- Neighbors `src/modules/observability/audit.ts`, `src/kernel/middlewares/authorizations.ts` and `src/modules/observability/metrics-scraper.ts` sit in the same dependency graph. The file itself only states that modules call `registerSecurityEvents` from their own `audit.ts`.
- Tests: `tests/integration/security-events.test.ts`, `tests/unit/kernel/authorizations.test.ts` and `tests/unit/infrastructure/config/ops-rules-schemas.test.ts`.

## Notes
- At module load, three core actions are pre-registered: `SECURITY_TOKEN_INVALID_SIGNATURE`, `SECURITY_TOKEN_MALFORMED` and `SECURITY_API_KEY_REVOKED`.
- `recordSecurityEvent` always records the actor as `anonymous`. It is meant for refused requests, not for authenticated actors.
- Any action passed to `recordSecurityEvent` should first go through `registerSecurityEvents`, so its series starts at 0.
- Background doc: `docs/understand/observability-layer.md#the-layer-in-one-table`.
