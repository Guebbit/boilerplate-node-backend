---
source: src/modules/personal-tokens/model.ts
source_sha256: c9f41db8d00378a15372749cd6aa9dae2e10d36f495fa93b5c5b3b7c765c510e
context_sha256: 8db562cb0a5532fa442aeb0ca7baf92aea55d9da3b902ee61148f66673d16208
generated_at: 2026-12-29T06:32:49.058450+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/model.ts

## Purpose
Defines the Mongoose schema and model for the single collection this module owns, `personaltokens`, with one document per personal token. The secret is never stored. Only `hash`, a sha256 digest, is kept, so a database leak alone cannot forge a token.

## Key elements
- `PersonalTokenDocument`: the document interface. Its fields are:
  - `tenant`, `userId`, `name`, `publicPrefix`, `hash` and `permissions`.
  - `sessionEpoch`: the account's session epoch (ms) that the creating session was proved under. A token without one is revoked at the next event.
  - `lastUsedAt`, `expiresAt` and `revokedAt`.
  - `createdAt` and `updatedAt`.
- `PersonalTokenModel`: the `Model<PersonalTokenDocument>` type.
- `personalTokenSchema`: the schema, with `timestamps: true`. Constraints:
  - `tenant` is lowercased and trimmed.
  - `userId` is a plain string and is indexed.
  - `publicPrefix` is unique, so the lookup is never ambiguous.
  - `permissions` must be non-empty.
  - `sessionEpoch` and `expiresAt` are required.
  - `lastUsedAt` and `revokedAt` are optional.
- Compound index `{ tenant: 1, createdAt: -1 }`: serves the staff list, which shows a tenant's tokens newest first.
- `applyPersonalTokenTransform`: the result of `applySerialization`. It maps `_id` to `id` and omits `tenant`, `hash`, `userId` and `sessionEpoch` from the wire shape.
- `personalTokenModel`: the model registered as `PersonalToken`, backed by the `personaltokens` collection.

## Relationships
- `src/infrastructure/persistence/serialize.ts`: provides `applySerialization`, which this file uses to build the wire transform.
- The remaining neighbors (`index.ts`, `presenter.ts`, `repository.ts`, `services/personal-tokens.ts`, the test factories and the integration and unit tests) are in the same module. They are expected to consume this schema and model. Only `tests/unit/schema-contract.test.ts` is named for the schema, and the file content does not show how any of them use it.
- The comments reference `./credentials` (hashing) and a `revokeAllMadeBy` operation, neither of which is defined here.

## Notes
- `expiresAt` is required here. The comments say the service keeps it between now and a year ahead.
- `userId` is omitted from the wire shape because the list asks for the owner's name separately, and an own list needs no owner.
- `sessionEpoch` never leaves the module. The comments say it lets the wholesale revoke take tokens made by a session the change ended, however late the row was stamped.
- Some per-field explanations are `/** */` comments placed inside the schema definition, and they mix with `//` comments. The content is the same either way.
