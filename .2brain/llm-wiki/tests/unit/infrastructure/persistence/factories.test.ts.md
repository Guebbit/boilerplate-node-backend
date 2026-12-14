---
source: tests/unit/infrastructure/persistence/factories.test.ts
source_sha256: eab6e99ded4282b3c96260c3a4b3faa749886067d7efd305a2acf2e329cfdc0b
context_sha256: af7b620eead17720a4383c45cd4c28116a84877903af4e2c14754dc88422310b
generated_at: 2026-12-14T09:12:08.061717+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/persistence/factories.test.ts

## Purpose
Unit tests for the three shared helpers (`toObjectId`, `toDate`, `identityOf`) that each module's `factories.ts` is built from. The tests pin down what a seeded record means when a field is omitted, because each helper can fail silently (for example, a string id that matches nothing in an aggregation `$match`).

## Key elements
- **`HEX`**: a fixed valid ObjectId string (`65dc8a99604c307b702b5ccc`) used as the test id.
- **`describe('toObjectId')`**:
  - A hex string becomes a real `Types.ObjectId` with the same value.
  - No argument mints a fresh id, and two calls give different ids.
  - A malformed id throws instead of being replaced by a random one.
- **`describe('toDate')`**:
  - An ISO string is parsed into a `Date`.
  - A `Date` passes through as an equal `Date`.
  - `undefined` stays `undefined`, so `stripUndefined` can drop it. Without this it would become an Invalid Date.
- **`describe('identityOf')`**:
  - Uses the given `id` as `_id`.
  - Derives `createdAt` from the id's embedded timestamp (`getTimestamp()`) when none is given.
  - An explicit `createdAt` wins over the derived one.
  - `updatedAt` defaults to `createdAt`, including when `createdAt` is explicit.
  - Both timestamps can be given explicitly.
  - `identityOf({})` still returns a complete identity (`_id`, `createdAt`, `updatedAt`).

## Relationships
- Imports `toDate`, `toObjectId` and `identityOf` from `@infrastructure/persistence/factories` (`src/infrastructure/persistence/factories.ts`), which is the only module under test.

## Notes
- Several tests check both the type and the value. A string would pass a loose equality check but would still match zero documents in a pipeline.
- `updatedAt` is deliberately not `new Date()`. A never-edited seeded record should not look recently modified.
- The tests rely on ids chosen months apart giving records created months apart, so seeded catalogues sort in a stable, meaningful order.
