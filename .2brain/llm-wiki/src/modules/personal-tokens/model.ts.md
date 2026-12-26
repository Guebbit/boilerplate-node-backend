---
source: src/modules/personal-tokens/model.ts
source_sha256: c9f41db8d00378a15372749cd6aa9dae2e10d36f495fa93b5c5b3b7c765c510e
context_sha256: ff195aa0517b071ffe7c6ddc198f378832ce6314895ad488b819d16b59589c76
generated_at: 2026-12-25T00:27:39.115936+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/model.ts

## Purpose
Defines the Mongoose schema and model for the one collection this module owns, `personaltokens`, which holds one document per personal token. The secret is never stored. Only `hash`, a sha256 digest (see `./credentials`), is kept, so a database leak alone can't forge a token.

## Key elements
- `PersonalTokenDocument`: the document interface. Its fields are `tenant`, `userId`, `name`, `publicPrefix`, `hash`, `permissions`, `sessionEpoch`, `lastUsedAt?`, `expiresAt`, `revokedAt?`, `createdAt` and `updatedAt`.
- `PersonalTokenModel`: the `Model<PersonalTokenDocument>` type.
- `personalTokenSchema`: the schema, created with `timestamps: true`.
  - `tenant` is lowercased and trimmed.
  - `userId` is a plain string with an index.
  - `publicPrefix` is `unique`, because two tokens sharing a prefix would make the lookup ambiguous.
  - `permissions` must contain at least one entry (validator message: "A token must hold at least one permission.").
  - `sessionEpoch` is a required number, the account's session epoch (ms) of the login that created the token.
  - `expiresAt` is required. The service keeps it between now and a year ahead.
- Compound index `{ tenant: 1, createdAt: -1 }`, which serves the staff list ("this tenant's tokens, newest first").
- `applyPersonalTokenTransform`: calls `applySerialization` to map `_id` to `id` and omit `tenant`, `hash`, `userId` and `sessionEpoch` from the wire shape.
- `personalTokenModel`: the model, registered as `PersonalToken`.

## Relationships
- Uses `applySerialization` from `src/infrastructure/persistence/serialize.ts` to build the wire transform.
- The module's repository, service, presenter and `index.ts` are its neighbors. This file is where they get the schema, model and types. It contains no logic of its own that calls them.
- The unit test `schema-contract.test.ts` and the integration tests (creation race, outcomes, resolver, revoked-by-account, staff, personal-tokens) sit next to it. They exercise the schema.

## Notes
- `sessionEpoch` never goes on the wire. A token without one is revoked at the next event. The comments say the wholesale revoke (`revokeAllMadeBy`) relies on it to take tokens made by a session that a change ended, however late the row was stamped.
- `userId` is omitted from serialized output because the list asks for the owner's name separately, and an own list needs no owner at all.
- `userId` is stored as a plain string, like `apikeys.createdByUserId`, not as a reference.
