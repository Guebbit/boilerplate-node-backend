---
source: src/modules/audit-logs/controllers/get-audit.ts
source_sha256: d1d6b8bbd16ceb27641718609981ea62edabe33138cd658d29937abefe5934a2
context_sha256: 57b0cd9830c3639f588af68d8b04e7484de215622a5abb15147570ee40f46853
generated_at: 2026-12-14T11:49:34.427354+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/controllers/get-audit.ts

## Purpose
Controller for `GET /audit`. It returns a filtered, paged page of the calling tenant's own action history. It serves the same read as `observability`'s `getObservabilityAuditLogs`, reached with a tenant key instead of a platform key. The file's header comment points to the audit-logs service module for why one collection answers both.

## Key elements
- **`getAudit`**: the exported controller, built with `createListController` for the entity `auditEntries`.
  - `schema`: the generated `ListAuditEntriesQueryParams` extended with the infrastructure `pageSchema` and `pageSizeSchema`, then made `.partial()`. The generated `outcome` enum rejects anything other than `success` or `failure` with a 422, so the filter can't silently match every row. Swapping in the infra `page`/`pageSize` pair keeps an absent value absent, so `normalizePagination` can apply its defaults.
  - `runList`: calls the audit log service's `search` with the parsed query. It converts `since` and `until` from strings to `Date` objects when they are present, and passes `undefined` otherwise.

## Relationships
- `src/infrastructure/surfaces/create-list-controller.ts`: supplies the `createListController` factory that wraps the schema and `runList` into the controller.
- `src/infrastructure/http/schemas.ts`: provides `pageSchema` and `pageSizeSchema`.
- `src/modules/audit-logs/service.ts`: provides the `auditLogService` that `runList` calls to do the actual query.
- `src/modules/audit-logs/routes.ts`: the module's route definitions, which are the natural place this controller is mounted. The file itself doesn't show the wiring.

## Notes
- The file's `@see` tag points to `docs/modules/audit-logs.md#the-pipeline`.
