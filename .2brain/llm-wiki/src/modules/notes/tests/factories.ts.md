---
source: src/modules/notes/tests/factories.ts
source_sha256: 8a98b5bcf0cd71189bae253b6c98194895d62c534c9bf763d15eac3228432ab5
context_sha256: bf7f91b80e3abdb83fee6c1b324fc139bff753078315fc7298839e0732555e18
generated_at: 2026-12-14T12:04:59.398264+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/factories.ts

## Purpose
Test helpers that persist notes to the test database and read them back. The pure builder (`makeNote`) lives one level up in the notes module's `factories.ts`, which the demo seed is also built from. This file only adds the database-touching layer on top of it.

## Key elements
- `createNote(overrides)` builds a note with `makeNote(overrides)` and stores it with `noteRepository.create`. `overrides` must identify the owner through `userId`. It returns the stored `NoteDocument`.
- `fieldOf(id, field)` reads one field of a stored note through `noteRepository.findById`. It resolves to `undefined` if the note or the field is missing. The generic signature types the result as `NoteDocument[field]`.
- `readNote(id)` returns the stored `NoteDocument`, or `null` if none exists. Tests use it to edit a note's text as its owner would, then call `saveNote`.
- `saveNote(document)` persists a document that a test already loaded and changed in memory, using `noteRepository.save`.

## Relationships
- `src/modules/notes/factories.ts` provides `makeNote` and the `NoteOverrides` type. This file wraps them and does not duplicate the building logic.
- `src/modules/notes/repository.ts` provides `noteRepository`, which supplies `create`, `findById` and `save`. Every function here delegates to it.
- `src/modules/notes/model.ts` provides the `NoteDocument` type used in the signatures.
- The other graph neighbors are tests that use these helpers to set up and check note state. They include the notes integration and contract tests (service, capabilities, sitemap, translations, API), `spec-world.ts`, the locales translations-core tests, and the top-level integration tests for draft-language, erasure and note-translation export.

## Notes
- Keep builder logic in the notes module's `factories.ts`. This file should stay a thin persistence layer.
- `fieldOf` is for asserting on stored values after a write. It saves the test from awaiting `findById` and then indexing into the result.
