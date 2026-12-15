---
source: src/modules/audit-logs/module.ts
source_sha256: 458d6e00e42c7b3f88b8a366ae59fd1d84662b96b09b80a26f505c2abd93a0f7
context_sha256: f18280878e38010b81fac617d900818755b4370d01584f9d9a9a9244fb614621
generated_at: 2026-12-14T11:50:08.164764+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/module.ts

## Purpose
Manifest entry for the `audit-logs` module, the queryable audit trail of who did what. It mounts the module's HTTP routes, contributes config, personal-data export sections, and installs the persistence sink for audit events once the module is known to be enabled.

## Key elements
- **default export** (`satisfies AppModule`): the module manifest.
  - `name: 'audit-logs'`
  - `mounts`: `router` at `/audit` and `accountRouter` at `/account`.
  - `config`: `[auditLogsConfig.slice]`.
  - `locales`: the `locales` directory next to the file.
  - `personalData`: two export sections. `auditLog` uses `findOwnAuditEntries(userId)`. `consultations` uses `findConsultationsOf(userId)`.
- **`onRegistered(modules)`**: runs after registration. It calls `registerAuditSink(auditLogService.record)` to make this module the audit sink. It also calls `setStaffReadPurposes(resolveStaffReadPurposes(modules))` to collect the staff-read purposes of every enabled module.

## Relationships
- `src/infrastructure/observability/audit.ts`: provides `registerAuditSink`. `emitAuditEvent` call sites talk to it, not to this module.
- `src/kernel/registry.ts`: provides the `AppModule` type and `resolveStaffReadPurposes`.
- `src/modules/audit-logs/routes.ts`: `router`, mounted at `/audit`. The header says it is gated on `read:AuditLog`.
- `src/modules/audit-logs/account-routes.ts`: `accountRouter`, mounted at `/account`. The header says it serves `GET /account/consultations`.
- `src/modules/audit-logs/service.ts`: `auditLogService` (`record`, `findOwnAuditEntries`, `findConsultationsOf`) and `setStaffReadPurposes`.
- `src/modules/audit-logs/config.ts`: `auditLogsConfig`, whose `slice` is registered in the manifest.
- `src/modules/audit-logs/authorization.yaml`: related through the dependency graph. This file does not reference it directly.
- `src/modules/observability/module.ts`: serves the platform-wide `GET /observability/audit` reader over the same collection.

## Notes
- The sink is installed in `onRegistered`, not in `app.ts` or at import time. Importing the file, for example in a type or a test, therefore doesn't start persisting audit rows.
- Persistence is fire-and-forget. Removing the module only stops persistence.
- Retention is a TTL index on the collection (see `./model`), not TypeScript code. Changing the window doesn't touch this file.
- One collection serves three readers: tenant staff, the platform operator, and the person (consultations only, never who). See `docs/modules/audit-logs.md`.
