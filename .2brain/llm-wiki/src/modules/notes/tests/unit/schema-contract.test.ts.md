---
source: src/modules/notes/tests/unit/schema-contract.test.ts
source_sha256: 968ea9d16c323f25acc92e15771727142db0fd91b02ebd30dc8b37207c3d5782
context_sha256: 12b766b32d40171bd586fddb9be55ead52e3aecb15d28349b7fffbe74194d159
generated_at: 2026-12-14T12:07:35.040144+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/unit/schema-contract.test.ts

## Purpose
Unit tests that pin down the contract of the note Mongoose schema (`noteSchema`): which fields are required, how `status` is constrained and defaulted, that `publishedAt` has no default, which compound index exists for an owner's note list, and that timestamps are enabled.

## Key elements
- **`describe('noteSchema')`**: the single suite, with five tests:
  - **Required paths**: `requiredPaths(noteSchema)` must equal exactly `['body', 'title', 'userId']`.
  - **Status**: the enum equals `Object.values(NoteStatus)`, and the default is `NoteStatus.draft`.
  - **`publishedAt`**: `defaultOf(noteSchema, 'publishedAt')` must satisfy `toBeUndefined()`, so the field has no default. A comment explains that a default would make every draft look already published.
  - **Index**: `indexSpecs(noteSchema)` must contain `'userId_1_createdAt_-1: userId+1, createdAt-1'`, which serves one owner's notes newest first.
  - **Timestamps**: `optionsOf(noteSchema).timestamps` must be `true`. The owner's list is ordered by these timestamps.

## Relationships
- **`src/modules/notes/model.ts`**: supplies `noteSchema`, the object under test.
- **`src/types/index.ts`**: supplies the `NoteStatus` enum (imported as `@types`). The status tests compare the schema against it.
- **`tests/support/schema.ts`**: supplies the schema-introspection helpers (imported as `@tests/schema`): `requiredPaths`, `enumOf`, `defaultOf`, `indexSpecs` and `optionsOf`.

## Notes
- The tests inspect the schema definition only. They don't connect to a database or create documents.
- The required-paths assertion is an exact match, so adding or removing a required field makes it fail.
- The index assertion depends on the string format `indexSpecs` produces, in the form `name: field+dir, ...`.
