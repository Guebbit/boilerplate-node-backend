---
source: src/modules/api-keys/tests/unit/schema-contract.test.ts
source_sha256: 96a2090cdf66a46fd0514ce02e4639bff5a68f56a54ac71234c179d707c8817f
context_sha256: 4af323f85bd1f4580d9157c635d2f21b3172e1f748bae75cb3b278ef113c6c94
generated_at: 2026-12-25T00:19:20.856318+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/tests/unit/schema-contract.test.ts

## Purpose
Unit tests that pin the declarations of `apiKeySchema` (required paths, indexes, index options, timestamps) rather than the behavior of valid documents. Integration tests that only save valid fixtures can't detect a dropped `required`, or a `unique` that has been detached from `publicPrefix`, so this file asserts on the schema's structure directly. It follows the same pattern as the other modules' `schema-contract.test.ts` files.

## Key elements
- **Required paths**: `requiredPaths(apiKeySchema)` must equal exactly `expiresAt`, `hash`, `name`, `permissions`, `publicPrefix`, `tenant`. There is no owner field, because an erased owner would leave none.
- **Lifecycle fields**: `lastUsedAt` and `revokedAt` must not be required. Their absence carries meaning (never used, never revoked), so a default would misreport a fresh credential.
- **Prefix uniqueness**: the index options must include `publicPrefix_1: unique=true`. The test comment says this makes `findActiveByPrefix` an exact lookup.
- **Index set**: the only indexes are `publicPrefix_1: publicPrefix+1` and `tenant_1_createdAt_-1: tenant+1, createdAt-1`.
- **Index options**: the prefix index has only `unique=true`, and the tenant listing index has none (`(none)`). Neither has a TTL or sparse option.
- **Timestamps**: `optionsOf(apiKeySchema).timestamps` must be `true`, because the tenant listing sorts by `createdAt` and `updatedAt`.

## Relationships
- Imports `apiKeySchema` from `@modules/api-keys/model`. That schema is the only thing under test.
- Uses the `requiredPaths`, `indexSpecs`, `indexOptionSpecs` and `optionsOf` helpers from `@tests/schema` (`tests/support/schema.ts`) to turn the schema into comparable strings and arrays.

## Notes
- The index and required-path assertions use exact `toEqual` matches. Adding a field or index to the schema therefore requires updating this test.
- Index specs use Mongo-style generated names such as `tenant_1_createdAt_-1`.
- A comment in the test states that `expiresAt` is required because every credential expires.
