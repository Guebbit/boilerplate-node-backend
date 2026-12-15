---
source: src/modules/observability/controllers/get-observability-audit.ts
source_sha256: abb934bff0a3a177423ca2637117bf8da91da191f1e9bbdc18ffffb796200104
context_sha256: 26b57b986d9379d7f45d1536b22e1ea22597b3233d1ce8e8ac8159de9a1a424a
generated_at: 2026-12-14T12:08:23.244016+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/controllers/get-observability-audit.ts

## Purpose
Controller for `GET /observability/audit`. It returns a filtered, paged list of the platform's incident events: security refusals, failed sign-ins and worker failures. Addresses in the results are pseudonymised. It is the one place the observability module reads beyond its own process snapshot, which is why the module depends on `audit-logs`. It only exposes incidents, never what a tenant's customers did. That is the admin's `GET /audit`.

## Key elements
- **`getObservabilityAuditLogs`**: the exported handler, built with `createListController` using entity `'observabilityAuditLogs'`.
- **`schema`**: the generated `ListObservabilityAuditEntriesQueryParams` with `page` and `pageSize` replaced by the shared `pageSchema` and `pageSizeSchema`, then made `.partial()`. The filters are actor, action, outcome, since and until.
- **`runList`**: converts `since` and `until` from strings to `Date` when present, then calls `auditLogService.searchIncidents(...)` with the rest of the parsed params.

## Relationships
- `src/infrastructure/surfaces/create-list-controller.ts`: supplies the controller factory that wires validation, pagination and the list call.
- `src/infrastructure/http/schemas.ts`: provides `pageSchema` and `pageSizeSchema`.
- `src/modules/audit-logs/index.ts`: exports `auditLogService`, the module's public entry point.
- `src/modules/audit-logs/service.ts`: implements `searchIncidents`, which does the actual query.
- `src/modules/observability/routes.ts`: the neighbor that wires this handler to the route.

## Notes
- The generated `outcome` enum accepts only `success` or `failure`. Any other value gets a 422 instead of silently matching every row.
- `page` and `pageSize` are swapped for the infra schemas so that an absent value stays absent. `normalizePagination` then applies the defaults.
- Design background is in `docs/modules/observability.md#the-pipeline`.
