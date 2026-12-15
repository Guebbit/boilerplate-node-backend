---
source: src/modules/audit-logs/model.ts
source_sha256: 95fbeca3cce206c321469d03f440ed72b38b895378209e861cbd33f02a6b95f1
context_sha256: a6a9fbd41929715414e8f2ab419e81006eaf6c0e10baad901ad0460063fd9925
generated_at: 2026-12-14T11:49:55.614623+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/model.ts

## Purpose
Defines the Mongoose model for the persisted audit trail. The audit logger remains the compliance record. This collection lets `GET /observability/audit` answer "what has actor X done" from the API. Fields are camelCase and are returned verbatim as `AuditEntryItem` in `openapi.yaml`.

## Key elements
- `AUDIT_ENUMS_MATCH_CONTRACT`: a compile-time tuple of `SameMembers<...>` checks. It ties the emitter's `AuditActorRole`, `AuditOutcome` and `AuditLevel` to the `AuditEntryItem*` contract enums, so adding a member on one side fails `tsc`.
- `AuditLogDocument`: a Mongoose `Document` derived from `Omit<AuditEntry, 'action'>`. `action` is widened to `string`, because stored rows may name actions that have since been renamed or retired.
- `AuditLogModel`: the `Model<AuditLogDocument>` type.
- `auditLogSchema`: the schema.
  - Required fields: `actorUserId`, `actorRole`, `actorScope`, `action`, `outcome`, `timestamp`, `level`.
  - Optional fields: `actorCredentialId`, `actorRoleName`, `ip`, `userAgent`, `requestId`, `traceId`, `targetType`, `targetId`, `subjectId`, `metadata`.
  - Enums: `actorRole`, `outcome` and `level` use enums from the audit infrastructure. `actorScope` uses `AUTHORIZATION_SCOPES`.
  - `actorRoleName` has no enum, so preset role changes need no migration.
  - `metadata` is `Schema.Types.Mixed`.
  - Options: `timestamps: false` and `bufferCommands: false`.
- Indexes:
  - Five compound indexes, each ending in `timestamp: -1`, on `actorUserId`, `action`, `targetId`, `subjectId` and `actorCredentialId`.
  - The `actorCredentialId` index also carries `_id: -1`, to match the `AUDIT_SORT` order of `{ timestamp: -1, _id: -1 }`.
  - A TTL index on `{ timestamp: 1 }` with `expireAfterSeconds = retentionDays * DAY_SECONDS`.
- `applyAuditLogTransform`: applies `applySerialization` with `dropId: true` and `virtuals: false`. An `after` hook converts `timestamp` to an ISO-8601 string.
- `auditLogModel`: the compiled model, registered as `'AuditLog'`.

## Relationships
- `@infrastructure/observability/audit` (`audit.ts`): supplies `AuditEntry`, the role, outcome and level lists, and the corresponding types. The import of `AuditEntry` is type-only, so there is no runtime dependency on the sink.
- `@infrastructure/persistence/serialize` (`serialize.ts`): provides `applySerialization`.
- `@types` (`index.ts`, `same-members.ts`): provides `AUTHORIZATION_SCOPES`, the `AuditEntryItem*` enum types and `SameMembers`.
- `./config` (`config.ts`): `auditLogsConfig().NODE_AUDIT_RETENTION_DAYS` sets the retention window.
- `@domain-primitives/time` (`time.ts`): provides `DAY_SECONDS`.
- The sibling `repository.ts` and `service.ts` build on this model and schema. `index.ts` is the module entry point.
- The retention, schema-contract, service, repository and incidents tests, and `tests/integration/api-key-refusals.test.ts`, also sit next to this file in the graph.

## Notes
- Retention is read once at import time and baked into the TTL index. Mongo will not change an existing TTL index's `expireAfterSeconds` in place. Changing `NODE_AUDIT_RETENTION_DAYS` and restarting therefore fails the boot until `npm run db:sync` drops and rebuilds the index.
- The unfiltered listing relies on the TTL index for its `timestamp` sort. No separate index covers it.
- `_id`/`__v` are dropped rather than renamed to `id`, and `virtuals` is off. No `GET /observability/audit/:id` endpoint exists or should exist.
- `bufferCommands: false` makes writes fail immediately while the database is offline. Nothing waits on `auditLogService.record`, so buffering would only leave a pending timer for each audited request.
- Only the `actorCredentialId` index includes `_id`. The other four still sort, but are not rebuilt.
- See `docs/modules/audit-logs.md` for the pipeline and offline-write reasoning.
