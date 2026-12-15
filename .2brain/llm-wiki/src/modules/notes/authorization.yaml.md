---
source: src/modules/notes/authorization.yaml
source_sha256: a26b7919e330028a58b71177ac24981d6eb7b369a37ef08e3e62fe4de9a5d1c8
context_sha256: f12c497cb86499283b8669b6a122c66c457cf3b7c843df733dd7b1186406ef51
generated_at: 2026-12-14T11:57:54.664196+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/authorization.yaml

## Purpose
Declares the authorization rules and rule sets for the `notes` module. It defines what actions can be performed on the `Note` subject and bundles those actions into named sets. Per the file's own comment, the rules and sets are removed together with the module when the file is deleted.

## Key elements
- **`rules`**: six rules, all with `subject: Note`, `module: notes`, `scope: tenant` and `credential: false`:
  - `read`: the caller's own notes, drafts included. Condition `userId: $caller.id`.
  - `create`: write a new note of one's own. No condition.
  - `update`: edit the caller's own notes and move them through draft, published and archived. Condition `userId: $caller.id`.
  - `delete`: remove the caller's own notes. Condition `userId: $caller.id`.
  - `display`: read every note, whoever owns it. No condition.
  - `admin`: edit or remove any note, whoever owns it. No condition.
- **`sets`**: three named bundles, each referencing rules as `action:Subject`:
  - `NoteAuthoring`: `read`, `create`, `update` and `delete`. The description marks it staff-only, since a visitor authors no site content.
  - `NoteDisplay`: `display`.
  - `NoteManagement`: `display` and `admin`.

## Relationships
- Its neighbors `authorization-roles.yaml` and `openapi.yaml` are not shown here, so this page doesn't describe how they use it. The set names (`NoteAuthoring`, `NoteDisplay`, `NoteManagement`) look like the units other files would reference, but that isn't visible in this file.

## Notes
- The plain actions (`read`, `update`, `delete`) are limited to the caller's own rows. The condition `userId: $caller.id` is applied to the query.
- `display` and `admin` are the "staff doors" and cover every row regardless of owner. An admin holds both.
- `NoteDisplay`'s description says "edit only one's own", but the set contains only `display:Note`. The ability to edit one's own notes would have to come from another set, such as `NoteAuthoring`.
- `NoteManagement` has `display` and `admin` but no own-row `create`. `NoteAuthoring` is the only set containing `create`.
