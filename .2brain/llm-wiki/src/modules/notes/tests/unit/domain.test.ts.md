---
source: src/modules/notes/tests/unit/domain.test.ts
source_sha256: 6bd1c418daaead6c40f2fb11c27263813670e35a889455de95ad141bcdb0a482
context_sha256: 74a9871df326ea5641ca2b0761917e6956d558c27d892ddcb62fb2abb07991e3
generated_at: 2026-12-14T12:06:44.401754+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/unit/domain.test.ts

## Purpose
Database-free unit tests for the notes module's lifecycle rules. They cover which events each note status allows, the status each event produces, when `publishedAt` gets stamped, the body-length ceiling, and the per-caller action map.

## Key elements
- `initialNoteStatus` test: asserts it equals `NoteStatus.draft`.
- `canApply` tests: allowed transitions are `publish` from draft, `archive` from draft or published, and `unarchive` from archived. Every other event/status pair is refused. That includes publishing a note that is already published or archived, and archiving an archived one.
- `statusAfter` tests: `publish` gives published, `archive` gives archived, `unarchive` gives draft.
- `isPublished` test: of all `NoteStatus` values, only `published` returns true.
- `shouldStampPublishedAt` tests: returns true only when the status is published and no stamp exists yet. An existing date, or a draft or archived status, returns false.
- `fitsBodyLength` tests: a body exactly at the limit fits, and one character over does not (`'abc'` and `'abcd'` against a limit of 3).
- `noteActionsFor` tests: given a status and `{ update, delete }` permissions, it returns `{ publish, archive, unarchive, update, delete }`. A caller with edit rights gets the open lifecycle events for that status, plus `update` and `delete` set to true. A caller without edit rights gets every flag false.

## Relationships
- Imports `initialNoteStatus`, `canApply`, `statusAfter`, `isPublished`, `shouldStampPublishedAt`, `fitsBodyLength` and `noteActionsFor` from `../../domain`. That path resolves to `src/modules/notes/domain/index.ts`. The lifecycle rules in `lifecycle.ts` are the likely source of these functions.
- Imports the `NoteStatus` enum from `@types` (`src/types/index.ts`). The tests use it for inputs and expected values.

## Notes
- The tests are table-driven with `it.each`, and the `isPublished` test iterates `Object.values(NoteStatus)`. A newly added status is checked for `isPublished` automatically. The other tables list their pairs explicitly, so a new status needs new rows.
- The refusal test names the intended rule: a published note is withdrawn by archiving it. There is no direct unpublish-to-draft event.
