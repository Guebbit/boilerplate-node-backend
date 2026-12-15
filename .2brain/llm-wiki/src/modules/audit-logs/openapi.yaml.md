---
source: src/modules/audit-logs/openapi.yaml
source_sha256: 3acffd1553a9d8d953e71eba539a8d59b20b88e9c4e44bb59977d109a1dc16fa
context_sha256: a60bd3feac01d239ea2402a8ecb2783bf87a509222a70832ae683e5965ab5660
generated_at: 2026-12-14T11:50:26.967340+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/openapi.yaml

## Purpose
This is the OpenAPI 3.1 contract for the `audit-logs` module. It defines the tenant-facing, read-only view of the action history (who did what, when, to which row). It also defines a per-user "who opened my data" consultations endpoint and the schemas behind both. The module owns this fragment, so removing the module removes its paths, tags and export section.

## Key elements
- **Tag `Audit`** (`x-family: Core`): the tenant's action history. It is read-only and separate from Observability's operational audit, which is the platform operator's view.
- **`x-personal-data`**: adds two sections to the account export (`POST /account/export`), which the bundler merges into `AccountExportResponse`:
  - `auditLog`: an array of `AuditEntryItem`.
  - `consultations`: an `AuditConsultations` object.
- **`GET /audit`** (`listAuditEntries`):
  - Returns a filtered, paged list, newest first. `meta.totalItems` counts all entries matching the filters, not only the page.
  - Requires `read:AuditLog` via `bearerAuth` or `apiKeyAuth`. The description says `admin` holds it in the demo.
  - Query filters: `actor`, `action`, `outcome` (`success`/`failure`), `target`, `subject`, `credential` (API key public name), `since` (exclusive), `until` (inclusive) and `flag`. It also takes `PageParam` and `PageSizeParam`.
  - Responses: 200 (`AuditEntriesResponse`), 401, 403, 422.
- **`GET /account/consultations`** (`listAccountConsultations`, tag `Account`):
  - Lists when staff opened a record about the caller, newest first and paged.
  - Each entry gives the kind of record and the purpose, never the staff member (CJEU C-579/21).
  - Covers the last `windowDays` days only. It uses `bearerAuth` with no scope.
  - Responses: 200 (`AuditConsultationsPage`), 401, 422.
- **`AuditFlag`**: a string schema with `x-enum-from: AuditFlag`. Its values come from other modules, and it backs the `flag` filter.
- **`AuditEntryItem`**: the single row shape for every audit read. It is closed (`additionalProperties: false`).
  - Required fields: `actorUserId`, `actorRole`, `actorScope`, `action`, `outcome`, `timestamp`, `level`.
  - `actorRole` is one of admin/user/anonymous/system. `actorScope` is tenant or platform. `level` is info or warn.
  - `action` must match a dot-notation pattern.
  - `metadata` is deliberately open, with documented keys `changes`, `changedFields` and module-defined boolean flags.
- **`AuditConsultations`**: has required `windowDays` (an integer, at least 1) and `entries`, a list of `AuditConsultation`. `AuditConsultation` requires `timestamp`, `targetType`, `targetId` and `purpose`.

## Relationships
- **`shared/contracts/openapi.root.yaml`**: supplies the shared `PageParam` and `PageSizeParam` parameters and the `Unauthorized`, `Forbidden` and `ValidationError` responses, all via relative `$ref`. The `Account` tag used by `/account/consultations` is not declared in this file. It is presumably defined elsewhere. The bundler also assembles `AccountExportResponse` from this file's `x-personal-data`.
- **`src/modules/audit-logs/authorization.yaml`**: the `read:AuditLog` scope required by `GET /audit` is presumably defined there. This file only references the scope and does not define it.
- **`src/modules/observability/openapi.yaml`**: `GET /observability/audit` serves the same trail for the platform operator. `AuditEntryItem` is shared by both endpoints and the account export. The platform trail returns `ip` as a keyed digest instead of the raw address.

## Notes
- The `flag` parameter and the `AuditFlag` schema exist only when some module adds flag values through `x-extends`. Otherwise the bundler drops both.
- `since` is exclusive and `until` is inclusive, so adjacent windows neither share nor miss an event.
- `/audit` has no `sort`, because the log is always newest first.
- `windowDays` reflects `NODE_AUDIT_RETENTION_DAYS`. Entries and consultations only go back as far as the retention period.
- Entries with no person to name are not in the consultations list.
- Unlike the platform trail, the tenant `/audit` endpoint returns `ip` as recorded.
- The same serializer (`applyAuditLogTransform`) backs all three audit reads.
- `changedFields` records field names only, because the trail is never scrubbed on erasure.
