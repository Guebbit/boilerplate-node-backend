---
source: src/modules/audit-logs/module.ts
source_sha256: 458d6e00e42c7b3f88b8a366ae59fd1d84662b96b09b80a26f505c2abd93a0f7
context_sha256: e50606aed04e0dbcb754b45fb8f7f968a858ca811ac9a4cf2a745c03eddb4469
generated_at: 2026-12-25T00:20:12.701541+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/module.ts

## Purpose
Manifest entry for the `audit-logs` module, the queryable audit trail ("who did what"). It mounts the module's routers, registers its config slice, and installs itself as the persistence sink for audit events. Retention is not handled here: it is a TTL index on the collection defined in `./model`.

## Key elements
- **default export** (`satisfies AppModule`): the module manifest.
  - `name: 'audit-logs'`.
  - `mounts`: `router` at `/audit` and `accountRouter` at `/account`.
  - `config`: `[auditLogsConfig.slice]`.
  - `locales`: the `locales` directory next to the file.
  - `onRegistered`: the lifecycle hook described below.
  - `personalData`: two data-export sections. `auditLog` calls `auditLogService.findOwnAuditEntries(userId)`. `consultations` calls `auditLogService.findConsultationsOf(userId)`.
- **`onRegistered(modules)`**: runs once the module is known to be enabled. It calls `registerAuditSink(auditLogService.record)`. It also calls `setStaffReadPurposes(resolveStaffReadPurposes(modules))`, which collects the staff-read purposes of every enabled module for the consultations export section.

## Relationships
- `@infrastructure/observability/audit` (`audit.ts`): provides `registerAuditSink`. `emitAuditEvent` call sites depend on that file, not on this module.
- `@kernel/registry`: provides the `AppModule` type and `resolveStaffReadPurposes`.
- `./service`: provides `auditLogService` and `setStaffReadPurposes`.
- `./routes`: provides `router`, mounted at `/audit` (`GET /audit`, gated on `read:AuditLog`, for a tenant's own staff).
- `./account-routes`: provides `accountRouter`, mounted at `/account` (`GET /account/consultations`, for the person).
- `./config`: provides `auditLogsConfig`, whose slice is registered.
- `src/modules/observability/module.ts`: a separate module that serves `GET /observability/audit` for the platform operator across all tenants. It reads the same collection, but this file does not import it.
- `src/modules/account/authorization.yaml`: listed as a graph neighbor. The file does not reference it directly.

## Notes
- The sink is installed in `onRegistered` rather than in `app.ts` or at import time. Otherwise, importing the file (for example from a type or a test) would silently start persisting audit rows.
- Persistence is fire-and-forget, so removing the module only stops persistence. Nothing else imports it for writes.
- Changing the retention window requires no TypeScript change, because it is a TTL index.
- The consultations feature exposes only the fact that staff opened a person's data, never who. Rationale is in `docs/modules/audit-logs.md`.
