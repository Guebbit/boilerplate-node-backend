---
source: src/modules/audit-logs/openapi.yaml
source_sha256: 0f69c96479cbb0c3e50290e2e3a9043735d65d544f91842e103f52f81bcd8fc7
context_sha256: 7f2b00afaaccd76001a7d3811276fdd1ede913ba27bab02a1324fd134c1e0e4c
generated_at: 2026-12-29T06:28:46.043819+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/openapi.yaml

## Purpose
This is the OpenAPI 3.1 contract for the `audit-logs` module. It defines the tenant-facing, read-only audit trail endpoints and the schemas they use. It also declares the module's section of the account data export, so removing the module removes that section.

## Key elements
- **Tag `Audit`** (`x-family: Core`): the tenant's action history. It covers platform-world rows too, and it is separate from Observability's operational audit.
- **`GET /audit`** (`listAuditEntries`): a filtered, paged list of audit entries, newest first, with no `sort`.
  - It requires `read:AuditLog` through `bearerAuth`, `apiKeyAuth` or `personalTokenAuth`. The description says `admin` holds this in the demo.
  - Query filters: `actor`, `action`, `outcome` (`success`/`failure`), `target`, `subject`, `credential`, `since` (exclusive), `until` (inclusive) and `flag`. It also takes the shared `PageParam` and `PageSizeParam`.
  - `meta.totalItems` counts all matching entries, not only the current page.
  - Responses: 200 (`AuditEntriesResponse`), 401, 403 and 422.
- **`GET /account/consultations`** (`listAccountConsultations`, tagged `Account`): the caller's own "who opened my data" list, paged and newest first.
  - It requires `read:Account` through `bearerAuth` or `personalTokenAuth`.
  - It returns `AuditConsultationsPage` and never names the staff member (CJEU C-579/21).
  - It covers only the last `windowDays` days.
- **`x-personal-data`**: adds two sections to the account export. `auditLog` is an array of `AuditEntryItem`, and `consultations` is `AuditConsultations`.
- **Schemas** (this part of the file is visible only up to the middle of `AuditConsultations`):
  - `AuditFlag`: a string with `x-enum-from: AuditFlag`. It holds the `metadata` keys that can be filtered on.
  - `AuditEntryItem`: the single row shape for every audit read. It is closed (`additionalProperties: false`).
    - Required fields: `actorUserId`, `actorRole`, `actorScope`, `action`, `outcome`, `timestamp`, `level`.
    - Optional fields include `actorCredentialId`, `actorRoleName`, `ip`, `userAgent`, `requestId`, `traceId`, `targetType`, `targetId`, `subjectId` and an open `metadata` object.
  - `AuditConsultations`: requires `windowDays` (integer, minimum 1) and `entries`.

## Relationships
- `src/modules/account/authorization.yaml` is the only graph neighbor. The file's security requirements use `read:Account` and `read:AuditLog` scopes, and the `/account/consultations` path is tagged `Account`. This suggests the account module's authorization definitions are the related side. The file content shown does not say how the neighbor defines or grants those scopes.
- The file references `../../../shared/contracts/openapi.root.yaml` for the `PageParam`, `PageSizeParam`, `Unauthorized`, `Forbidden` and `ValidationError` components.
- The same `AuditEntryItem` shape is shared with `GET /observability/audit` and the account export. The description says `applyAuditLogTransform` serializes all three.
- The bundler adds `x-personal-data` to `AccountExportResponse`.

## Notes
- `AuditFlag` and the `flag` parameter are conditional. Modules add flag values through `x-extends`, and if no module adds one, the bundler drops both.
- `metadata` is open on purpose. It has some conventional keys: boolean flags, `changes` (`{field: {from, to}}`) and `changedFields` (names only). Personal and free-text values never enter the trail, because the trail is not scrubbed on erasure.
- The `ip` field is recorded as is here. The platform trail answers a keyed `hmac:` digest instead.
- Retention is tied to `NODE_AUDIT_RETENTION_DAYS`, and `windowDays` reflects it.
