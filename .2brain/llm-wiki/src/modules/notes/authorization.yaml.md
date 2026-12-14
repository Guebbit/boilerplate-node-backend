---
source: src/modules/notes/authorization.yaml
source_sha256: a26b7919e330028a58b71177ac24981d6eb7b369a37ef08e3e62fe4de9a5d1c8
context_sha256: c07521fdae2551a304cc1d2e9643103f33f9659d08b97bc551d08c8dbad0d9c4
generated_at: 2026-12-14T08:12:05.424201+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/authorization.yaml

## Purpose
Declares the authorization rules and rule sets for the `notes` module. It defines which actions can be performed on the `Note` subject and bundles those rules into named sets. Per the file's own comment, the rules and sets leave with the module if the file is deleted.

## Key elements
- **`rules`**: six rules, all with `subject: Note`, `module: notes`, `scope: tenant`, `credential: false`.
  - `read`, `update`, `delete`: carry the condition `userId: $caller.id`, so they apply only to the caller's own notes. The comment says the condition rides into the query. `read` includes drafts, and `update` covers moving notes through draft, published and archived.
  - `create`: no condition; lets a user write a new note of their own.
  - `display`: read every note, whoever owns it (staff door).
  - `admin`: edit or remove any note, whoever owns it (staff door).
- **`sets`**: named bundles of rules, referenced as `action:Subject`.
  - `NoteAuthoring`: `read`, `create`, `update`, `delete`. The description says it is staff-only, since a visitor authors no site content.
  - `NoteDisplay`: `display:Note`. The description says it also allows editing one's own notes.
  - `NoteManagement`: `display:Note` and `admin:Note`, which together read, edit and remove every note.

## Relationships
- `src/modules/notes/authorization-roles.yaml` and `shared/rules/authorization-roles.generated.yaml` are sibling role files in the same authorization-config family. This file doesn't reference roles directly; it only defines the rules and sets (`NoteAuthoring`, `NoteDisplay`, `NoteManagement`) that those files could grant. The contents of those files aren't visible here.
- `src/modules/notes/openapi.yaml` is the module's API spec. This file doesn't reference it directly.

## Notes
- The plain actions (`read`, `create`, `update`, `delete`) are the caller's own rows. `display` and `admin` are the staff actions that cross ownership. An admin is expected to hold both.
- `NoteDisplay` is described as also allowing edits to one's own notes, but it lists only `display:Note`. Own-note editing would come from `update:Note`, which is in `NoteAuthoring`.
