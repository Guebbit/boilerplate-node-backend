---
source: src/modules/audit-logs/repository.ts
source_sha256: abf7e03ee84f5a45801b60f6564ae286142d6e97c098cd02d78024fdb80db069
context_sha256: 3f32fd68593ee8f2b440cb6cf0213fea44243b6a079ffa92af5864a42894597c
generated_at: 2026-12-14T11:50:41.535923+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/repository.ts

## Purpose
Repository for the audit log collection. It is deliberately append-and-read only: there is no update or delete, because an audit trail editable from the application isn't an audit trail. Expiry is left to the TTL index on the model. The file also holds the audit-specific query helpers (time window, metadata flag, keyset pagination, consultation reads).

## Key elements
- **`auditLogRepository`** (export): the public object. It spreads the `ledger` (`create`, `search`) and adds `windowScope`, `flagScope`, `ownEntriesPage`, `consultationsOf` and `consultationsPage`.
- **`base`** (internal): built with `createRepository(auditLogModel, …)`, using `applyAuditLogTransform`. It declares exact-match searchable fields: `actor`→`actorUserId`, `action`, `outcome`, `target`→`targetId`, `subject`→`subjectId`, `credential`→`actorCredentialId`. These are matched verbatim, never as a regex, so `fail` can't match `failure`.
- **`search`**: wraps `base.search`. It trims the `actor`, `target` and `subject` filters and passes them through `toStoredId`, so a typed id like `65DC…` finds `65dc…`.
- **`ledger`**: typed as `AppendOnlyLedger`, so the type system refuses `save` and `deleteOne`.
- **`AuditLogSearchFilters`** (export): the filter shape. It has actor, action, outcome (`success`/`failure`), `since` (exclusive), `until` (inclusive), target, subject, credential, flag, page and pageSize.
- **`AUDIT_SORT`** (export): `{ timestamp: -1, _id: -1 }`, newest first with an `_id` tiebreaker.
- **`windowScope(since, until)`**: builds a `(since, until]` `timestamp` fragment, or `{}` if neither bound is given.
- **`flagScope(flag)`**: builds `{ "metadata.<flag>": true }`, or `{}` if no flag is given.
- **`ownEntriesPage(actor, after, limit)`**: keyset-paged read of one actor's own entries, newest first. It returns `{ items, next }`. `next` is `undefined` on the last page. It uses no count and no skip.
- **`OwnEntriesCursor`** (export): `{ timestamp, seen: ObjectId[] }`. `seen` holds the ids already returned at that timestamp. It is built by `cursorAfter`.
- **`consultationsOf(subject, actions, since)`**: every consultation row for a subject, newest first, as the actor-free `ConsultationRow` projection.
- **`consultationsPage(...)`**: a paged version of the same query. It returns `{ rows, meta }`, with `meta` from `buildPaginatedMeta`.
- **`ConsultationRow`** (export): `{ timestamp, action, targetType, targetId }`.

## Relationships
- **`./model`**: supplies `auditLogModel`, `applyAuditLogTransform` and the `AuditLogDocument` type.
- **`@infrastructure/persistence/create-repository`**: supplies `createRepository`, `toStoredId` and the `AppendOnlyLedger` type.
- **`@infrastructure/persistence/search`**: supplies `normalizePagination`, `buildPaginatedMeta` and `PaginatedMeta`, used by `consultationsPage`.
- **`@types`**: supplies `AuditEntryItem`, the item type of the repository.
- **`service.ts`** is the consumer implied by the repository's role. The tests under `audit-logs/tests/` and the top-level `tests/` directories exercise it. I can't confirm from this file which functions each of them calls.

## Notes
- `windowScope` puts both bounds under one `timestamp` key, because spreading two fragments would make the second overwrite the first. It is a scope fragment, merged after `buildWhere`, so the bounds reach Mongo as `Date`s. The spec's `ranges` would coerce them with `Number()`.
- `AUDIT_SORT` replaces the shared `DEFAULT_SORT`, because the model sets `timestamps: false` and uses its own `timestamp` field.
- `ownEntriesPage` sorts on `timestamp` only. The cursor is computed before `base.normalize` runs, because `normalize` rewrites rows in place (`timestamp` becomes a string and `_id` is removed).
- `ownEntriesPage` reads the `{ actorUserId, timestamp }` index. The consultation reads use the `{ subjectId, timestamp }` index.
- The consultation reads never select the actor, so it can't reach an answer.
- The `flag` name is expected to be validated against the contract's `AuditFlag` enum upstream, by the controller's schema.
