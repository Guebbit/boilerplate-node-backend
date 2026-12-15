---
source: src/modules/audit-logs/tests/unit/schema-contract.test.ts
source_sha256: fcb88d75bfe6ca33d39c43fe0e7e6ddf6efb1c9b1b8cdd7f4ed31c706331ec28
context_sha256: 7058b803c7a0d1f2cc4cacaa0d8fe8bc0253d34843057268d03d27b70487667f
generated_at: 2026-12-14T11:51:44.141678+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/tests/unit/schema-contract.test.ts

## Purpose
Unit tests that pin the contract of `auditLogSchema`, which the file's header treats as a compliance artifact. The tests check three things: which fields an entry must carry, which schema options are set (`timestamps: false`, `bufferCommands: false`), and which indexes exist, including the TTL retention index. They inspect the schema definition only and don't touch a database.

## Key elements
- **`RETENTION_SECONDS`**: `NODE_AUDIT_RETENTION_DAYS` (default 180) converted to seconds, read via `currentEnvironment()`. The expected TTL value is derived from it, not hardcoded.
- **`what an entry must carry`**:
  - The required paths are exactly `action`, `actorRole`, `actorScope`, `actorUserId`, `level`, `outcome` and `timestamp`.
  - `actorRole` is the closed set `admin`, `user`, `anonymous`, `system`. `outcome` is `success` or `failure`. `level` is `info` or `warn`.
  - `anonymous` must stay a valid role, so unauthenticated events such as failed logins can still be attributed.
  - `actorRoleName` exists, is not required, and has no enum, so renaming a preset role can't fail a write.
- **`the credential behind an entry`**: `actorCredentialId` (the API-key id) exists and is not required. Without the path, strict mode would drop the field.
- **`options`**:
  - `timestamps` is `false`, and `timestamp` is required. Entries are stamped from the event, not from the write.
  - `bufferCommands` is `false`, so an audit write rejects instead of buffering. The caller's logging fallback depends on that rejection.
- **`indexes and retention`**:
  - Exactly six indexes exist. Five are compound with the timestamp descending: `action`, `actorCredentialId` (which also includes `_id`), `actorUserId`, `subjectId` and `targetId`. The sixth is `timestamp_1`.
  - Only `timestamp_1` carries `expireAfterSeconds=${RETENTION_SECONDS}`. The other five have no options.
  - The TTL index is single-field ascending on `timestamp`, the direction a TTL index needs.

## Relationships
- **`src/modules/audit-logs/model.ts`**: supplies `auditLogSchema`, the only subject under test.
- **`tests/support/schema.ts`**: imported as `@tests/schema`. Supplies the introspection helpers `requiredPaths`, `enumOf`, `pathNames`, `optionsOf`, `indexSpecs` and `indexOptionSpecs`.
- **`src/infrastructure/config/store.ts`**: supplies `currentEnvironment()`, used to read `NODE_AUDIT_RETENTION_DAYS` for the expected TTL.

## Notes
- The test's retention default (180 days) is documented as mirroring the model's own default. If the model's default changes and the test's doesn't, the TTL assertion fails when the env var is unset.
- The index specs are strings in the form `name: field±1, ...`, and the lists are order-sensitive, so adding or reordering an index breaks the exact-match assertions.
- The comments in the test say a TTL on any other index would fail the options assertion. Mongo only honours TTL on single-field ascending indexes.
