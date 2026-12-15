---
source: src/modules/api-keys/model.ts
source_sha256: c238d8d2d7a86c6dfbd2c2e382973160ea720ef1140ea0123ed99d39758cff6c
context_sha256: 2338a7c3b78f43e4a74e7539e40d139229ea0a3cd6415a41234a3d94543dcd96
generated_at: 2026-12-14T11:45:21.753536+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/model.ts

## Purpose
Defines the Mongoose model for the `apikeys` collection, the one collection the api-keys module owns. Each document is a minted machine-to-machine credential. Only a sha256 `hash` of the secret is stored, never the secret. A database leak alone therefore can't forge a credential.

## Key elements
- `ApiKeyDocument`: the document interface. Its fields are `tenant`, `name`, `publicPrefix`, `hash`, `permissions`, `createdByUserId`, `lastUsedAt?`, `expiresAt`, `revokedAt?`, `createdAt` and `updatedAt`.
- `ApiKeyModel`: the `Model<ApiKeyDocument>` type.
- `apiKeySchema`: the schema, created with `timestamps: true`.
  - `tenant` is lowercased and trimmed.
  - `name` is trimmed.
  - `publicPrefix` is `unique`.
  - `permissions` is a string array that must be non-empty (validator message: "A credential must hold at least one permission.").
  - `expiresAt` is required.
  - `lastUsedAt` and `revokedAt` are optional.
  - It has a compound index on `{ tenant: 1, createdAt: -1 }`, which serves the admin list ("this tenant's credentials, newest first").
- `applyApiKeyTransform`: the result of `applySerialization` with `omit: ['tenant', 'hash', 'createdByUserId']`. It maps `_id` to `id` and strips those three fields from the wire shape.
- `apiKeyModel`: the compiled model, registered as `'ApiKey'`.

## Relationships
- Imports `applySerialization` from `src/infrastructure/persistence/serialize.ts` to build the wire-shape transform.
- `src/modules/api-keys/repository.ts`, `src/modules/api-keys/services/api-keys.ts`, `src/modules/api-keys/services/resolver.ts`, `src/modules/api-keys/presenter.ts` and `src/modules/api-keys/index.ts` are the module's other files. They are the likely consumers of the model and schema, but this file doesn't import them.
- `src/modules/api-keys/tests/unit/schema-contract.test.ts` and `src/modules/api-keys/tests/integration/activity.test.ts` are test neighbors that exercise the schema and model.
- The comments mention `findActiveByPrefix`, which relies on prefix uniqueness. They also say the service keeps `expiresAt` between now and a year ahead. They also point to `./credentials` for the hashing, and note that the tenant field follows the same convention as the webhooks module's model.

## Notes
- `publicPrefix` uniqueness is a database constraint, not just an index. Duplicate prefixes would make it ambiguous which hash to verify.
- `hash` and `createdByUserId` are intentionally never serialized. `tenant` is also omitted because the caller already implies it. The audit trail carries the creator via `actorUserId`.
- The `expiresAt` bounds (at most a year ahead) are enforced by the service, not by the schema. The schema only requires the field.
- Revocation is recorded by setting `revokedAt`.
