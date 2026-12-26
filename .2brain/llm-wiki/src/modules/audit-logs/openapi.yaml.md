---
source: src/modules/audit-logs/openapi.yaml
source_sha256: 0f69c96479cbb0c3e50290e2e3a9043735d65d544f91842e103f52f81bcd8fc7
context_sha256: 0f9562155069bd5ac7212fd00231e2ad0d97a67e72ac81dd8bdfa054483f61cc
generated_at: 2026-12-25T00:20:30.718289+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/openapi.yaml

## Purpose
OpenAPI 3.1 contract fragment for the `audit-logs` module (v0.1.0). It declares the tenant-facing, read-only action history, a self-service "who opened my data" list, and the schemas they use. A bundler merges it with the shared root contract, and the module can be removed without leaving anything behind.

## Key elements
- **Tag `Audit`** (family `Core`): the tenant's action history. It is read-only and kept separate from Observability's platform-operator audit.
- **`x-personal-data`**: this module's section of the `POST /account/export` response. The bundler adds it to `AccountExportResponse`.
  - `auditLog`: an array of `AuditEntryItem`.
  - `consultations`: an `AuditConsultations` object.
- **`GET /audit`** (`listAuditEntries`): a filtered, paged read of the tenant's audit trail, newest first.
  - It requires `read:AuditLog` via `bearerAuth`, `apiKeyAuth` or `personalTokenAuth`.
  - Filters are `actor`, `action`, `outcome` (`success` or `failure`), `target`, `subject` (the `subjectId`), `credential` (a public key or token name such as `sk_…` or `pat_…`), `since` (exclusive), `until` (inclusive) and `flag`.
  - It also takes the shared `PageParam` and `PageSizeParam`.
  - It returns `AuditEntriesResponse`, and `meta.totalItems` counts all matches, not just the page.
  - Error responses are 401, 403 and 422.
- **`GET /account/consultations`** (`listAccountConsultations`, tag `Account`): the caller's own list of staff consultations of their data, paged and newest first.
  - It requires `read:Account` via `bearerAuth` or `personalTokenAuth`. API keys are not accepted.
  - It returns `AuditConsultationsPage`.
  - It covers only the last `windowDays` days and never identifies the staff member.
- **Schemas**:
  - `AuditFlag`: a string with `x-enum-from: AuditFlag`.
  - `AuditEntryItem`: the single row shape for every audit read. It has actor, credential, role, scope, action, outcome, ip, request and trace IDs, target, `subjectId`, open `metadata`, `timestamp` and `level` fields.
  - `AuditConsultations`: `windowDays` plus `entries`, used for the account export. Its definition is cut off in the visible content.

## Relationships
- **`src/modules/account/authorization.yaml`**: the neighbor in the module graph. This file's `/account/consultations` path uses the `Account` tag and the `read:Account` scope, which belong to the account module's authorization model. The file content doesn't show how the two files reference each other.
- **`docs/understand/defences/authorization.md`**: the neighbor for the authorization documentation. The security requirements here (`read:AuditLog`, `read:Account`) fall under the model it describes. The file content doesn't show a direct reference.

## Notes
- The file `$ref`s the shared root contract (`shared/contracts/openapi.root.yaml`) for `PageParam`, `PageSizeParam` and the `Unauthorized`, `Forbidden` and `ValidationError` responses.
- `AuditEntryItem` is shared by `GET /audit`, `GET /observability/audit` and the account export, and one serializer (`applyAuditLogTransform`) backs all three.
- The platform trail returns `ip` as a keyed digest (`hmac:` plus 12 hex characters). The tenant trail returns the address as recorded.
- `metadata` is deliberately open (`additionalProperties: true`).
  - A module-defined flag is written as boolean `true` or is absent.
  - `changes` holds the non-personal fields that moved.
  - `changedFields` lists free-text and personal fields by name only. The trail is never scrubbed on erasure, so their values are kept out of it.
- The `flag` parameter and the `AuditFlag` schema depend on other modules adding flags through `x-extends`. If no module adds one, the bundler drops both.
- The consultations window equals the audit retention period (`NODE_AUDIT_RETENTION_DAYS`). A record with no person to name doesn't appear in it.
- `since` is exclusive and `until` is inclusive, so adjacent time windows neither overlap nor leave gaps.
