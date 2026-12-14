---
source: src/modules/notes/tests/unit/schema-contract.test.ts
source_sha256: 968ea9d16c323f25acc92e15771727142db0fd91b02ebd30dc8b37207c3d5782
context_sha256: 12b766b32d40171bd586fddb9be55ead52e3aecb15d28349b7fffbe74194d159
generated_at: 2026-12-14T08:19:30.413614+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/unit/schema-contract.test.ts

## Purpose
Unit test suite that pins down the contract of `noteSchema`: which fields are required, what values `status` may take and its starting value, that `publishedAt` has no default, which compound index exists for an owner's note list, and that timestamps are enabled. It inspects the schema definition directly rather than exercising stored documents.

## Key elements
- `describe('noteSchema')` with five tests:
  - **Required paths**: `requiredPaths(noteSchema)` equals exactly `['body', 'title', 'userId']`.
  - **Status**: the enum from `enumOf(noteSchema, 'status')` equals `Object.values(NoteStatus)`, and the default is `NoteStatus.draft`.
  - **`publishedAt`**: `defaultOf(noteSchema, 'publishedAt')` satisfies `toBeUndefined()`, so a note stays unpublished until its first publish sets it.
  - **Index**: `indexSpecs(noteSchema)` contains `userId_1_createdAt_-1: userId+1, createdAt-1` (an owner's notes, newest first).
  - **Timestamps**: `optionsOf(noteSchema).timestamps` is `true`.

## Relationships
- `src/modules/notes/model.ts`: provides `noteSchema`, the only subject under test.
- `src/types/index.ts`: provides the `NoteStatus` enum (imported via `@types`). The test compares the schema's status enum and default against it.
- `tests/support/schema.ts`: provides the introspection helpers `defaultOf`, `enumOf`, `indexSpecs`, `optionsOf` and `requiredPaths` (imported via `@tests/schema`). The test relies on them to read schema metadata.

## Notes
- The required-fields check uses `toEqual` on an exact list, so adding or removing a required field fails the test. The list is in alphabetical order.
- The index assertion uses `toContain`, so other indexes may exist. The string it matches follows the format produced by the `indexSpecs` helper.
- The `publishedAt` test carries a comment that a default would mark every draft as already published.
- The timestamps test exists because the owner's list is ordered by `createdAt`.
