---
source: src/modules/audit-logs/service.ts
source_sha256: 7d9f99fc3b6265ce8883fdc92c1ad5e4d63afffd3e3249e038d1c7794ccdcfb8
context_sha256: 721087c89503cf81d59b1c16d98e61d450905f9ebd380a72f26a6f57bf9dd46c
generated_at: 2026-12-14T11:51:01.927067+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/service.ts

## Purpose
The audit-logs module's service layer. It persists audit entries emitted by `@infrastructure/observability/audit` (the sink) and serves the read paths: the platform operator's incident view (`GET /observability/audit`), a tenant staff member's audit view (`GET /audit`, gated on `read:AuditLog`), and the data-subject views of an account's own entries and "who consulted my data" consultations.

## Key elements
- `record(entry)`: the audit sink. It is fire-and-forget (returns `void`) and fail-open. It calls `auditLogRepository.create` and, on failure, increments `auditSinkFailuresTotal` and logs a warning, so a Mongo failure never fails the request.
- `search(filters)`: a paginated, newest-first read for tenant staff. It applies `windowScope` (since/until) and `flagScope` (flag) with `AUDIT_SORT`. `meta.totalItems` counts all matches, not just the page. Rejections propagate.
- `INCIDENT_ACTIONS` / `INCIDENT_SCOPE`: an explicit allow-list Mongo filter for the operator. It covers `security.*` (except the tenant's own `forbidden` rank refusals in `TENANT_REFUSAL_REASONS`), failed `auth.login`, failed two-factor challenges, failed OAuth sign-ins, refresh-token reuse, and auto-disabled webhook subscriptions.
- `searchIncidents(filters)`: the operator's page. It ANDs `INCIDENT_SCOPE` with the window scope and maps each item through `presentIncidentEntry`, which pseudonymises addresses.
- `OWN_ENTRIES_PAGE` (exported, 500): the page size used when walking an account's trail.
- `findOwnAuditEntries(userId)`: all of an actor's own entries, unpaginated, for the account data export. It reads by cursor via `ownEntriesPage`.
- `Consultation` / `Consultations` (exported interfaces): the data-subject view of a consultation, with timestamp, target type, target id and purpose, and no staff identity. `Consultations` adds `windowDays`.
- `setStaffReadPurposes(purposes)` (exported): installs the module-level map of action to human-readable purpose. The map is empty until boot, and its keys also define which actions count as consultations.
- `findConsultationsOf(userId)`: all consultations within the retention window, for the export.
- `listConsultationsOf(userId, page)`: a paginated version for `GET /account/consultations`, returning `windowDays`, `items` and `meta`.
- `auditLogService` (exported): the object bundling `record`, `search`, `searchIncidents`, `findOwnAuditEntries`, `findConsultationsOf` and `listConsultationsOf`.

## Relationships
- **`./repository`** (imported, not in the neighbor list): `auditLogRepository`, `AUDIT_SORT` and the filter/row/cursor types. All queries go through it.
- **`module.ts`**: registers `record` as the audit sink and calls `setStaffReadPurposes` from `onRegistered`.
- **`@infrastructure/observability/audit`**: provides the `AuditEntry` and `AuditAction` types. `INCIDENT_ACTIONS` uses `satisfies readonly AuditAction[]`, so a renamed action stops compiling.
- **`@modules/access`**: supplies `TENANT_REFUSAL_REASONS`, which `INCIDENT_SCOPE` uses to exclude tenant rank refusals from the operator view.
- **`presenter.ts`**: `presentIncidentEntry` redacts operator-facing rows.
- **`metrics.ts`**: `auditSinkFailuresTotal` counts sink write failures.
- **`config.ts`**: `auditLogsConfig().NODE_AUDIT_RETENTION_DAYS` sets the consultation window.
- **`@domain-primitives/time`**: `DAY_MS` is used to compute the window start.
- **`@infrastructure/adapters/logger`**: logs the warning when persistence fails.
- **`@infrastructure/persistence/create-repository` and `search`**: supply the `PaginatedResult` and `PaginatedMeta` types.
- **`model.ts`**: `AuditLogDocument` is the cast target for entries passed to `create`.
- **Controllers** (`get-audit.ts`, `get-account-consultations.ts`): the HTTP entry points that call this service.

## Notes
- `record` is deliberately fail-open. The compliance record is the audit logger, which has already written the entry. The `.catch()` prevents unhandled rejections.
- The operator scope is a per-action allow-list rather than a prefix match, because `auth.*` and `system.user.*` can carry customer data.
- `findOwnAuditEntries` reads only the caller's own actor rows, so an export cannot read past the caller.
- The consultation window equals the retention period and is not extended. Consultations omit the staff member's identity (GDPR Art. 15, CJEU C-579/21).
- `staffReadPurposes` is mutable module state. Until `setStaffReadPurposes` runs, no actions count as consultations.
