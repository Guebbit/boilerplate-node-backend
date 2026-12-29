---
source: src/modules/audit-logs/module.ts
source_sha256: 458d6e00e42c7b3f88b8a366ae59fd1d84662b96b09b80a26f505c2abd93a0f7
context_sha256: 824901a7e88e18bd46362f814af2bb6ea3428acb861d768564787b3faa7321f8
generated_at: 2026-12-29T06:28:36.254029+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/module.ts

## Purpose
Manifest entry for the `audit-logs` module, the queryable audit trail of who did what, retained for the window enforced by a TTL index on the collection. It serves three readers from one collection: a tenant's own staff (`GET /audit`, gated on `read:AuditLog`), the platform operator across tenants (`GET /observability/audit`, owned by the `observability` module), and individual people (`GET /account/consultations`, showing only that staff opened their data, never who).

## Key elements
- **Default export** (`satisfies AppModule`): the module manifest.
  - `name: 'audit-logs'`
  - `mounts`: `router` at `/audit` and `accountRouter` at `/account`
  - `config`: `[auditLogsConfig.slice]`
  - `locales`: the `locales` directory next to this file
  - `onRegistered`
  - `personalData`: two data-export sections
- **`onRegistered(modules)`**: runs once the module is known to be enabled. It calls `registerAuditSink(auditLogService.record)` to install persistence as the audit sink. It then calls `setStaffReadPurposes(resolveStaffReadPurposes(modules))` to store the staff-read purposes declared by all enabled modules.
- **`personalData` sections**:
  - `auditLog` collects `auditLogService.findOwnAuditEntries(subject.userId)`.
  - `consultations` collects `auditLogService.findConsultationsOf(subject.userId)`.

## Relationships
- `@infrastructure/observability/audit` (`src/infrastructure/observability/audit.ts`): provides `registerAuditSink`. `emitAuditEvent` call sites depend on it, not on this module.
- `@kernel/registry` (`src/kernel/registry.ts`): provides the `AppModule` type and `resolveStaffReadPurposes`. The registry calls `onRegistered` with the enabled modules.
- `./service`: supplies `auditLogService` (`record`, `findOwnAuditEntries`, `findConsultationsOf`) and `setStaffReadPurposes`.
- `./routes` and `./account-routes`: supply the two routers mounted here.
- `./config`: supplies the config slice.
- `src/modules/observability/module.ts`: a separate module that serves the operator-wide `/observability/audit` reader.
- `src/modules/account/module.ts`: a neighbor in the graph. The `/account` mount here is the person-facing consultations endpoint.

## Notes
- Nothing imports this module for writing. The sink is installed from `onRegistered`, not at import time or in `app.ts`. Merely importing the file, for example in a test or for a type, therefore does not start persisting audit rows.
- The sink is fire-and-forget. Removing the module only stops persistence.
- Retention is a TTL index on the collection (see `./model`), not code. Changing the window requires no TypeScript changes.
- Further rationale is in `docs/modules/audit-logs.md`.
