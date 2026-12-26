---
source: src/modules/audit-logs/model.ts
source_sha256: 5582583479da8609f9e10dc848defcdaafed442edde17f19d9bbe711867cc3f8
context_sha256: a6a9fbd41929715414e8f2ab419e81006eaf6c0e10baad901ad0460063fd9925
generated_at: 2026-12-25T00:20:05.856015+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/model.ts

## Purpose
Defines the Mongoose model for the persisted audit trail. The audit logger remains the compliance record. This collection lets `GET /observability/audit` answer "what has actor X done" from the API. Fields are camelCase and are returned verbatim as `AuditEntryItem` in `openapi.yaml`.

## Key elements
- `AUDIT_ENUMS_MATCH_CONTRACT`: a compile-time check, a tuple of three `SameMembers<…>` types that must be `[true, true, true]`. It ties the emitter's actor-role, outcome and level lists to the `AuditEntryItem` enums, so a member added on one side fails `tsc`.
- `AuditLogDocument`: an interface that extends `Document` and `Omit<AuditEntry, 'action'>`. It is derived from the sink's `AuditEntry` type so the two cannot drift. It widens `action` to `string`, because stored rows may carry actions from older builds. The `AuditEntry` import is type-only.
- `AuditLogModel`: the `Model<AuditLogDocument>` type.
- `auditLogSchema`: the schema, with these fields:
  - Required: `actorUserId`, `actorRole`, `actorScope`, `action`, `outcome`, `timestamp`, `level`.
  - Optional: `actorCredentialId`, `actorRoleName`, `ip`, `userAgent`, `requestId`, `traceId`, `targetType`, `targetId`, `subjectId`, `metadata`.
  - `actorRole`, `actorScope`, `outcome` and `level` are enums built from `AUDIT_ACTOR_ROLES`, `AUTHORIZATION_SCOPES`, `AUDIT_OUTCOMES` and `AUDIT_LEVELS`.
  - `actorRoleName` is deliberately not an enum, so preset roles can change without a migration.
  - `metadata` is `Schema.Types.Mixed`.
  - Schema options are `timestamps: false` and `bufferCommands: false`.
- Indexes:
  - Five compound indexes, each with `timestamp: -1`, on `actorUserId`, `action`, `targetId`, `subjectId` and `actorCredentialId`.
  - The `actorCredentialId` index also includes `_id: -1`, to match the `AUDIT_SORT` sort order.
  - A TTL index on `timestamp` with `expireAfterSeconds = retentionDays * DAY_SECONDS`.
- `applyAuditLogTransform`: the result of `applySerialization` with `dropId: true` and `virtuals: false`. An `after` hook converts `timestamp` to an ISO string.
- `auditLogModel`: the registered `'AuditLog'` model.

## Relationships
- `src/infrastructure/observability/audit.ts`: supplies `AuditEntry`, the role, outcome and level constants and their types. The types are imported type-only, so the only runtime dependency on the sink is the constants.
- `src/infrastructure/persistence/serialize.ts`: provides `applySerialization`.
- `src/modules/audit-logs/config.ts`: `auditLogsConfig().NODE_AUDIT_RETENTION_DAYS` sets the TTL.
- `src/domain-primitives/time.ts`: provides `DAY_SECONDS`.
- `src/types/index.ts` and `src/types/same-members.ts` (imported through `@types`): provide `AUTHORIZATION_SCOPES`, the `AuditEntryItem*` enum types and `SameMembers`.
- `src/modules/audit-logs/repository.ts`, `service.ts` and `index.ts` are in the same module. The code comments mention the `AUDIT_SORT` sort order and that nothing waits on the service's `record` call, which indicates the model is used by the module's persistence and service layers.
- The module's integration and unit tests (`repository`, `incidents`, `retention`, `schema-contract`, `service`) and `tests/integration/api-key-refusals.test.ts` are listed as neighbors. Their contents are not visible here.

## Notes
- The retention value is read once at import time. Mongo will not change an existing TTL index's `expireAfterSeconds` in place. Changing `NODE_AUDIT_RETENTION_DAYS` and restarting fails the boot, because `autoIndex` requests conflicting options. `npm run db:sync` drops and rebuilds the index to apply the change.
- `bufferCommands: false` makes writes fail immediately when the database is offline, instead of queueing for Mongoose's default ten seconds. Nothing waits on the service's `record` call.
- Serialization drops `_id` and `__v`, and `virtuals` is off. Entries have no per-id endpoint and are only read as a stream.
- The unfiltered listing sorts on `timestamp` alone. The TTL index covers that sort, so there is no separate descending index.
- The four older compound indexes do not include `_id`, so they still sort but are not tie-broken as the credential index is.
- `timestamp` is stamped when the action happens, not when the write lands. This is why Mongoose `timestamps` is disabled.
