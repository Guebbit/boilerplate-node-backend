---
source: src/modules/api-keys/model.ts
source_sha256: f075744f2813145ca48611032a4aeca80a6628e73de79e686a7842da56fc32e0
context_sha256: 04aede49d4592be7d975b9e5ca24fce159dc783966bcba7b14baae83e2b10bf5
generated_at: 2026-12-25T00:15:23.072600+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/model.ts

## Purpose
Defines the Mongoose model for the `apikeys` collection, which this module owns. Each document is one minted machine-to-machine credential. The secret is never stored. Only `hash`, a sha256 digest (see `./credentials`), is kept, so a database leak alone can't forge a credential.

## Key elements
- `ApiKeyDocument`: the document interface. Its fields are `tenant`, `name`, `publicPrefix`, `hash`, `permissions`, `createdByUserId?`, `sessionEpoch?`, `lastUsedAt?`, `expiresAt`, `revokedAt?`, and the timestamps `createdAt` and `updatedAt`.
- `ApiKeyModel`: the `Model<ApiKeyDocument>` type alias.
- `apiKeySchema`: the schema, created with `timestamps: true`.
  - `tenant` is required, lowercased and trimmed.
  - `publicPrefix` is required and `unique`. Duplicates would make `findActiveByPrefix` ambiguous about which hash to verify.
  - `permissions` must contain at least one entry, enforced by a validator.
  - `expiresAt` is required.
  - There is a compound index on `{ tenant: 1, createdAt: -1 }` for the admin list ("this tenant's credentials, newest first").
- `applyApiKeyTransform`: calls `applySerialization` to map `_id` to `id` and omit `tenant`, `hash`, `createdByUserId` and `sessionEpoch` from the wire shape.
- `apiKeyModel`: the compiled model, registered as `ApiKey`, backed by the `apikeys` collection.

## Relationships
- `@infrastructure/persistence/serialize` (`src/infrastructure/persistence/serialize.ts`): supplies `applySerialization`, which builds the wire-shape transform.
- Within the module, this file is the persistence layer. The repository, services, presenter and `index.ts` sit above it. The code here names `findActiveByPrefix` and `revokeAllMintedBy` as operations that depend on its schema, and `actorUserId` as the audit-trail field that carries the creator.
- Tests (`src/modules/api-keys/tests/unit/schema-contract.test.ts` and the integration tests) exercise this schema's contract and behavior.

## Notes
- `createdByUserId` and `sessionEpoch` are cleared when the owner's account is erased. The key keeps working, ownerless. A key with no `sessionEpoch` is revoked at the next event that ends sessions.
- `sessionEpoch` is in milliseconds. It is the account's session epoch that the minting session was proved under.
- A comment says the service keeps `expiresAt` between now and a year ahead. The schema itself only requires it to be present.
- `hash` is never serialized. `tenant`, `createdByUserId` and `sessionEpoch` are also hidden from the wire contract.
