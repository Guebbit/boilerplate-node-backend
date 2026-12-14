---
source: src/modules/notes/presenter.ts
source_sha256: 9afea1259fc26d4b5a73c2509435e4a7ac9c53caa9338d1e5558ef53c6fe9386
context_sha256: 8441a3d8c5822e88d797735c0bb230ae2552fdde23ce5a51f4a640927d082b14
generated_at: 2026-12-14T08:14:57.538341+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/presenter.ts

## Purpose
Converts stored note data into the wire-shape `Note` declared by `openapi.yaml`, so every read and write returns the same thing. The only field a document cannot supply is `actions`. The caller's service decides it and passes it in; this file never computes it.

## Key elements
- `StoredNote`: type alias, `Omit<Note, 'actions'>`. It is a note as stored and read back, before the caller's `actions` are added.
- `presentNote(document, actions)`: takes a Mongoose `NoteDocument`. It calls `.toJSON()` (applying the model's transform: `_id` to `id`, owner as hex), casts the result to `Note` and adds `actions`. The result is wrapped in `carryVersion`.
- `presentNoteRow(row, actions)`: takes a `StoredNote` that is already in wire shape (e.g. a repository search row) and spreads it with `actions`, wrapped in `carryVersion`.
- `presentNoteExport(row, translations?)`: shapes a row for the account data export. It has no `actions`, since those are per caller. It adds `translations` (a record keyed by language tag, each value `{ title }`) only when provided. It never emits an empty `{}`.

## Relationships
- `src/types/index.ts`: supplies the `Note` and `NoteActions` types.
- `src/modules/notes/model.ts`: supplies the `NoteDocument` type. Its `toJSON` transform produces the row shape that `presentNote` casts to `Note`.
- `src/infrastructure/persistence/versioning.ts`: supplies `carryVersion`, which `presentNote` and `presentNoteRow` use to wrap their output.
- `src/modules/notes/repository.ts`: its search and read rows are the `StoredNote` input to `presentNoteRow` and `presentNoteExport`.
- `src/modules/notes/services/crud.ts`, `src/modules/notes/services/present.ts` and `src/modules/notes/services/personal-data.ts`: the service-layer neighbors in the graph. Per the file's own comments, the caller's service decides `actions`. The export variant is for the account data export, which fits `src/modules/notes/services/personal-data.ts`.

## Notes
- The single `as Note` cast on `document.toJSON()` is deliberate: Mongoose types the result as `any`. The contract tests check the rest of the shape.
- `presentNoteExport` returns `StoredNote` plus optional `translations`, not a full `Note`.
