---
source: src/modules/audit-logs/repository.ts
source_sha256: 31f2bb752bbf4a5da05755e119735c77f8e03535b4f4b84dbbef9cf639066dfc
context_sha256: 8c23ae4bd8de146e373c5bb54a40953b57ff77eed3f7341c569a1e1c005e8a57
generated_at: 2026-12-25T00:20:51.052908+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/repository.ts

## Purpose
Audit log repository. It is append-and-read only. It has no update or delete, so the application cannot edit the trail, and expiry is left to the TTL index on the model. Besides the shared create/search pair, it provides the scope fragments and specialised reads that the audit routes and the account data export need.

## Key elements
- **`auditLogRepository`**: the exported object. It spreads the `ledger` (`create`, `search`) and adds `windowScope`, `flagScope`, `ownEntriesPage`, `consultationsOf` and `consultationsPage`.
- **`base`**: built with `createRepository(auditLogModel, …)`, using `applyAuditLogTransform`. Exact-match searchable fields:
  - `actor` → `actorUserId`
  - `action` → `action`
  - `outcome` → `outcome`
  - `target` → `targetId`
  - `subject` → `subjectId`
  - `credential` → `actorCredentialId`
- **`search`**: wraps the base search. It runs `toStoredId(value.trim())` on the `actor`, `target` and `subject` filters, so a typed id in any case matches the stored id. Other filters pass through unchanged.
- **`ledger`**: typed `AppendOnlyLedger`, exposing only `create` and `search`. The type system refuses `save` and `deleteOne`.
- **`AuditLogSearchFilters`**: the filter shape. It has `actor`, `action`, `outcome`, `since` (exclusive), `until` (inclusive), `target`, `subject`, `credential`, `flag`, `page` and `pageSize`.
- **`AUDIT_SORT`**: `{ timestamp: -1, _id: -1 }`.
- **`windowScope(since?, until?)`**: returns a `{ timestamp: { $gt, $lte } }` scope fragment, or `{}` when neither bound is given.
- **`flagScope(flag?)`**: returns `{ 'metadata.<flag>': true }`, or `{}` when no flag is given.
- **`ownEntriesPage(actor, after, limit)`**: keyset-cursor pagination over one actor's own entries, newest first, for the data export. It returns `{ items, next }`. `OwnEntriesCursor` is `{ timestamp, seen: ObjectId[] }`, and `cursorAfter` builds the next cursor.
- **`consultationsOf(subject, actions, since)`**: every consultation row for a subject, newest first, using the actor-free projection.
- **`consultationsPage(...)`**: the paged version of `consultationsOf`. It uses `countDocuments`, `skip` and `limit`, and returns `{ rows, meta }`.
- **`ConsultationRow`**: `{ timestamp, action, targetType, targetId }`.

## Relationships
- **`create-repository.ts`**: supplies `createRepository`, `toStoredId` and the `AppendOnlyLedger` type, which this file uses to build its base repository and ledger.
- **`search.ts`**: supplies `normalizePagination`, `buildPaginatedMeta` and `PaginatedMeta`, used by `consultationsPage`.
- **`model.ts`**: supplies `auditLogModel`, `applyAuditLogTransform` and `AuditLogDocument`. The TTL index and the `{ actorUserId, timestamp }` and `{ subjectId, timestamp }` indexes that the reads rely on are on the model.
- **`src/types/index.ts`**: supplies `AuditEntryItem`.
- **`service.ts`** and the controllers: the likely consumers of the exported repository. The file's comments mention the `GET /observability/audit` and `GET /audit` routes, but the file doesn't show which module calls it.
- **Tests**: the contract, integration and unit tests listed as neighbours exercise this repository. Their contents aren't shown here.

## Notes
- **Sort:** `AUDIT_SORT` is used instead of the shared `DEFAULT_SORT`. The model has `timestamps: false` and carries its own `timestamp` field. The `_id` tiebreaker keeps paging stable when timestamps are equal.
- **Scope:** `windowScope` and `flagScope` are merged into `scope` after `buildWhere`. The Date bounds therefore reach Mongo as Dates and are not coerced with `Number()`. Both bounds sit under one `timestamp` key, because two separate fragments would overwrite each other.
- **Windows:** `since` is exclusive and `until` is inclusive, so adjacent windows tile without overlap or gaps.
- **Exact match:** the filters are matched verbatim and never as a regex. A partial match such as `fail` against `failure` would make a filtered view disagree with the counts shown beside it.
- **Cursor order:** in `ownEntriesPage`, the cursor is computed before the rows are normalized, because normalizing rewrites the rows in place (`timestamp` becomes a string and `_id` is removed). The sort is `{ timestamp: -1 }` only, and the `seen` ids at the edge timestamp keep the paging stable.
- **Consultation reads:** the projection never selects the actor, so the actor cannot appear in a consultation answer.
- **Flags:** the `flag` name is validated upstream against the contract's `AuditFlag` enum. This file does not validate it.
