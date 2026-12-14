---
source: src/modules/notes/tests/unit/domain.test.ts
source_sha256: 6bd1c418daaead6c40f2fb11c27263813670e35a889455de95ad141bcdb0a482
context_sha256: 74a9871df326ea5641ca2b0761917e6956d558c27d892ddcb62fb2abb07991e3
generated_at: 2026-12-14T08:18:56.906996+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/unit/domain.test.ts

## Purpose
Database-free unit tests for the note lifecycle rules in the notes domain layer: which events (`publish`, `archive`, `unarchive`) each `NoteStatus` allows, the resulting status, when `publishedAt` is stamped, the body-length ceiling, and the per-note action map shown to a caller.

## Key elements
- `initialNoteStatus` test: asserts it is `NoteStatus.draft`.
- `canApply` tests: table-driven. Allowed transitions are publish from draft, archive from draft or published, and unarchive from archived. Every other event/status pair is refused. A published note is withdrawn by archiving it.
- `statusAfter` tests: publish gives `published`, archive gives `archived`, unarchive gives `draft`.
- `isPublished` test: across all `NoteStatus` values, only `published` returns true.
- `shouldStampPublishedAt` tests: true only when the resulting status is `published` and no stamp exists. It is false if a stamp already exists, or if the status is `draft` or `archived`.
- `fitsBodyLength` tests: a body exactly at the ceiling passes (`'abc'`, 3). One character over fails.
- `noteActionsFor` tests: for a caller with `{ update: true, delete: true }`, the result merges the open lifecycle events for the status with `update` and `delete`. For a caller with no update or delete permission, every action is false.

## Relationships
- Imports `canApply`, `noteActionsFor`, `fitsBodyLength`, `initialNoteStatus`, `isPublished`, `shouldStampPublishedAt` and `statusAfter` from `../../domain`, which resolves to `src/modules/notes/domain/index.ts`. That module is the unit under test. The lifecycle rules are in `src/modules/notes/domain/lifecycle.ts`, a neighbor in the same domain layer.
- Imports `NoteStatus` from `@types` (`src/types/index.ts`) and uses its `draft`, `published` and `archived` values as test inputs and expected outputs.

## Notes
- Tests rely on `NoteStatus` enumerating exactly draft, published and archived. The `isPublished` test iterates `Object.values(NoteStatus)`.
- `noteActionsFor` is only tested with a caller who may edit and one who may do nothing. The case where `update` is true and `delete` is false is not covered.
