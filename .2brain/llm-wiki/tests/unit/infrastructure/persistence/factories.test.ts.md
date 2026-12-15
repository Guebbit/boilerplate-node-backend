---
source: tests/unit/infrastructure/persistence/factories.test.ts
source_sha256: eab6e99ded4282b3c96260c3a4b3faa749886067d7efd305a2acf2e329cfdc0b
context_sha256: af7b620eead17720a4383c45cd4c28116a84877903af4e2c14754dc88422310b
generated_at: 2026-12-14T13:55:59.352555+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/persistence/factories.test.ts

## Purpose
Unit tests for the three shared helpers (`toObjectId`, `toDate`, `identityOf`) that every module's `factories.ts` is built from. They pin down what a seeded record means when a field is omitted. Each helper can fail silently: a string id matches nothing in an aggregation `$match`, and an `undefined` date becomes an Invalid Date.

## Key elements
- **`HEX`**: a fixed valid ObjectId string (`65dc8a99604c307b702b5ccc`) used across the tests.
- **`describe('toObjectId')`**:
  - A hex string becomes a real `Types.ObjectId` with the same value.
  - With no argument, it mints a fresh id, and two calls give different ids.
  - A malformed id throws instead of being replaced by a random one.
- **`describe('toDate')`**:
  - An ISO string parses to a `Date`.
  - A `Date` passes through as an equal `Date`.
  - `undefined` stays `undefined`, so `stripUndefined` can drop it.
- **`describe('identityOf')`**:
  - It uses the given `id` as `_id`.
  - It derives `createdAt` from the id's embedded timestamp (`_id.getTimestamp()`).
  - An explicit `createdAt` overrides the derived one.
  - `updatedAt` defaults to `createdAt`, including when `createdAt` is explicit.
  - Both timestamps can be given explicitly.
  - With `{}`, it still returns an ObjectId `_id` and two equal dates.

## Relationships
- Imports `toDate`, `toObjectId` and `identityOf` from `@infrastructure/persistence/factories` (`src/infrastructure/persistence/factories.ts`), which is the only module under test.

## Notes
- The `toObjectId` test asserts both `instanceof Types.ObjectId` and the string value. A plain string could pass a loose comparison and still match zero documents in a pipeline.
- `updatedAt` defaults to `createdAt` rather than `new Date()`. This keeps a never-edited seeded record from looking recently modified, which would otherwise put the whole dataset in "recently changed" views.
- Deriving `createdAt` from the id lets seeded records sort in a stable order without the seed files stating dates.
- One test name contains a typo (`id"s`). It is only a label and doesn't affect behavior.
