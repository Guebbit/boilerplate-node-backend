---
source: src/modules/notes/tests/factories.ts
source_sha256: 8a98b5bcf0cd71189bae253b6c98194895d62c534c9bf763d15eac3228432ab5
context_sha256: 0143de588850c029511479ed5b35cdb8881330bfe477a05047ad8c95f6118f70
generated_at: 2026-12-14T08:18:03.086939+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/factories.ts

## Purpose
Test helpers for the notes module that touch the test database. The pure builder (`makeNote`) lives in `src/modules/notes/factories.ts`, which the demo seed is built from. This file only persists what that builder returns and adds small read/write helpers for assertions.

## Key elements
- `createNote(overrides)` – builds a note with `makeNote(overrides)` and persists it via `noteRepository.create`. Returns `Promise<NoteDocument>`. `overrides.userId` sets the owner.
- `fieldOf(id, field)` – reads a single stored field of a note via `noteRepository.findById`. Returns `undefined` if the note or the field is absent. The generic `TField extends keyof NoteDocument` keeps the return type precise.
- `readNote(id)` – returns the stored `NoteDocument`, or `null` if none exists. Meant for editing the document in memory and then calling `saveNote`.
- `saveNote(document)` – persists an already-loaded, in-memory-modified document via `noteRepository.save`.

## Relationships
- `src/modules/notes/factories.ts` – supplies `makeNote` and the `NoteOverrides` type. This file wraps it with persistence.
- `src/modules/notes/repository.ts` – supplies `noteRepository` (`create`, `findById`, `save`), the only persistence calls used.
- `src/modules/notes/model.ts` – supplies the `NoteDocument` type used in all signatures.
- The neighbouring test files (the contract, integration, sitemap, capabilities, service and spec-world tests, and the top-level `tests/integration` files for image ACL, locale, upload claim and upload security) are in the graph as related files. They are expected to use these helpers for fixtures and assertions. The file's content does not show which helpers each one calls.

## Notes
- Keep database-free note construction in `src/modules/notes/factories.ts`. Only code that needs the repository belongs here.
- `fieldOf`, `readNote` and `saveNote` are read-back and write-back helpers. They do not use the builder.
