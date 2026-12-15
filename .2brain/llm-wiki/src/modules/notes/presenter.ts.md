---
source: src/modules/notes/presenter.ts
source_sha256: 9afea1259fc26d4b5a73c2509435e4a7ac9c53caa9338d1e5558ef53c6fe9386
context_sha256: 8441a3d8c5822e88d797735c0bb230ae2552fdde23ce5a51f4a640927d082b14
generated_at: 2026-12-14T12:01:05.236455+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/presenter.ts

## Purpose
Turns stored note data into the wire shape that `openapi.yaml` declares, so every read and write answers with the same `Note`. The one field a stored document can't supply is `actions`. The caller's service decides it and passes it in, and this file never computes it.

## Key elements
- `StoredNote`: type alias for `Omit<Note, 'actions'>`. It is a note as stored and read back, before the caller's `actions` are added.
- `presentNote(document, actions)`: converts a `NoteDocument` (Mongoose) into a `Note`. It calls `document.toJSON()`, which applies the model's transform (`_id` to `id`, owner as hex). It casts the result to `Note` once, because Mongoose types it as `any`. It then spreads `actions` on and passes the result through `carryVersion`.
- `presentNoteRow(row, actions)`: does the same for a repository search row that is already in wire shape (`StoredNote`). It spreads `actions` onto the row and passes it through `carryVersion`.
- `presentNoteExport(row, translations?)`: builds the row for the account data export. It carries no `actions`, because those are per caller. It adds `translations` (a map of language tag to `{ title }`) only when one is passed. It never emits `translations: {}`.

## Relationships
- `src/modules/notes/model.ts`: supplies the `NoteDocument` type that `presentNote` takes. The model's schema `toJSON` transform produces the row shape that `presentNote` relies on.
- `src/types/index.ts`: supplies the contract types `Note` and `NoteActions`.
- `src/infrastructure/persistence/versioning.ts`: supplies `carryVersion`, which `presentNote` and `presentNoteRow` use to wrap their output. This file does not show what it does beyond its name and call shape.
- The notes services (`src/modules/notes/services/crud.ts`, `src/modules/notes/services/present.ts`, `src/modules/notes/services/personal-data.ts`) and `src/modules/notes/repository.ts` sit beside this file in the graph. Judging by the documented split of responsibilities, the services work out `actions` and pass them in, and the repository supplies the rows. The file's content doesn't show those call sites.

## Notes
- `presentNoteExport` never sets `actions`, so its result is a `StoredNote` rather than a `Note`.
- The cast in `presentNote` is unchecked. The in-code comment says `serialize.ts` makes `toJSON` leave no date or id objects, and that the contract tests cover the rest.
