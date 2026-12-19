---
source: src/modules/audit-logs/service.ts
source_sha256: 7eb93b631c4ea7a1c17fcf3f9b0fe00a83c63553ed17a109998b2e70ddf70b02
context_sha256: 550b2524b82619b81f483dda14613ef3bb46712b54ca753f25bbf3c9ed5d14a6
generated_at: 2026-12-19T06:21:25.498971+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/service.ts

## Purpose
The audit-log module's service layer. It is the persistence sink for emitted audit entries (`@infrastructure/observability/audit`). It also holds the read paths for the operator's incident view (`GET /observability/audit`), a tenant staff member's audit view (`GET /audit`, gated on `read:AuditLog`), and the account's own data export and consultations screen.

## Key elements
- **`record(entry)`**: the audit sink. It writes through `auditLogRepository.create` and returns `void`. It is fail-open: a failed write increments `auditSinkFailuresTotal` and logs a warning, and nothing is rethrown. The audit *logger* is the compliance record, and this copy is only the queryable one.
- **`search(filters)`**: a paginated, newest-first page of entries. It applies `windowScope` (`since`/`until`) and `flagScope` (`flag`) and sorts with `AUDIT_SORT`. `meta.totalItems` counts all matches, not just the page. Rejections propagate.
- **`searchIncidents(filters)`**: the platform operator's page. It ANDs the filters with `INCIDENT_SCOPE` and the time window, then maps each item through `presentIncidentEntry`.
- **`INCIDENT_SCOPE`** (not exported): an explicit allow-list of incident rows.
  - Included: `security.*`, failed `auth.login`, and the actions in `INCIDENT_ACTIONS` (failed 2FA challenge, failed OAuth, refresh-token reuse, webhook subscription auto-disabled).
  - Excluded: `security.forbidden` rows marked `metadata.tenantRule: true`.
- **`findOwnAuditEntries(userId)`**: every entry where the user is the actor, for the account export. It reads by cursor via `ownEntriesPage` in pages of `OWN_ENTRIES_PAGE` (500, exported) and is deliberately unpaginated.
- **`setStaffReadPurposes(purposes)`** (exported): installs the merged action-to-purpose map. The map is empty until boot, and tests use this to install fixtures.
- **`findConsultationsOf(userId)`**: for the export. It returns `{ windowDays, entries }` for staff consultations of the person's data within the retention window.
- **`listConsultationsOf(userId, page)`**: a paginated version of the same data for the person's own screen (`GET /account/consultations`).
- **`Consultation`, `Consultations`** (exported interfaces): the shapes returned to the data subject (timestamp, targetType, targetId, purpose).
- **`auditLogService`** (exported): the object exposing all of the above except the constants and `setStaffReadPurposes`.

## Relationships
- **`src/modules/audit-logs/repository.ts`**: all persistence goes through `auditLogRepository` (`create`, `search`, `windowScope`, `flagScope`, `ownEntriesPage`, `consultationsOf`, `consultationsPage`). It also supplies `AUDIT_SORT` and the `AuditLogSearchFilters`, `ConsultationRow` and `OwnEntriesCursor` types.
- **`src/modules/audit-logs/model.ts`**: `AuditLogDocument` is the cast target when creating entries.
- **`src/modules/audit-logs/metrics.ts`**: `auditSinkFailuresTotal` is incremented when `record` fails.
- **`src/modules/audit-logs/presenter.ts`**: `presentIncidentEntry` pseudonymises incident rows.
- **`src/modules/audit-logs/config.ts`**: `auditLogsConfig().NODE_AUDIT_RETENTION_DAYS` sets the consultation window.
- **`src/infrastructure/observability/audit.ts`**: provides the `AuditEntry` and `AuditAction` types. `record` is the sink registered with it.
- **`src/infrastructure/adapters/logger.ts`**: `record` logs a warning on a failed write.
- **`src/infrastructure/persistence/create-repository.ts` and `src/infrastructure/persistence/search.ts`**: provide the `PaginatedResult` and `PaginatedMeta` types.
- **`src/domain-primitives/time.ts`**: `DAY_MS` is used to compute the window start.
- **`src/modules/audit-logs/module.ts`**: registers `record` as the sink and calls `setStaffReadPurposes` from `onRegistered`.
- **`src/modules/audit-logs/controllers/get-audit.ts`, `src/modules/audit-logs/controllers/get-account-consultations.ts`**: the HTTP entry points that call into the service. The incident test in `src/modules/audit-logs/tests/integration/incidents.test.ts` exercises it.
- **`src/modules/audit-logs/index.ts`**: presumably the module's public surface. The file content doesn't show what it exports.

## Notes
- The error handling is deliberately asymmetric. `record` swallows failures so that a Mongo error can't turn a rejected request into a 500. Read paths surface failures.
- `findOwnAuditEntries` and the consultation queries are scoped to the requesting user. `userId` comes from the caller's session, never from a parameter.
- `staffReadPurposes` is module-level mutable state. It both translates actions into purposes and defines which actions count as consultations (the query uses its keys).
- The consultation window equals the audit retention period. Retention is not extended to answer the request.
- `security.unauthorized` is not stored, so 401s never appear in the incident view.
