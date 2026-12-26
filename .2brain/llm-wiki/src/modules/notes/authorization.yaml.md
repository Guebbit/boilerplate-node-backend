---
source: src/modules/notes/authorization.yaml
source_sha256: 148e236a8cf037e9422d2eb79234ba3636d585a1d6c9612a183731a72c15a5fd
context_sha256: d428841ec862d6ecac9509bcefd464bc412844c757e09618f207e5e0c611094b
generated_at: 2026-12-25T00:23:02.439095+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/authorization.yaml

## Purpose
Declares the authorization rules and rule sets for the `notes` module. Each rule is an action on the `Note` subject, and the sets bundle those rules into named permission groups. The header comment says that deleting this file along with the module removes its rules and sets too.

## Key elements
- **Rules** (all `subject: Note`, `module: notes`, `scope: tenant`):
  - `read`, `update`, `delete` carry the condition `userId: $caller.id`. They apply only to the caller's own notes, and the header comment says the condition is pushed into the query.
  - `create` has no condition. It lets a caller write a new note of their own.
  - `readAll`, `updateAll`, `deleteAll` have no condition. The header calls these the "staff doors", meaning every row regardless of owner.
  - `update` and `updateAll` are described as also moving notes through draft, published and archived.
- **Sets**:
  - `NoteAuthoring` bundles `read`, `create`, `update` and `delete` on `Note`. Its description calls it staff-only, since a visitor authors no site content.
  - `NoteDisplay` bundles only `readAll:Note`.
  - `NoteManagement` bundles `readAll`, `updateAll` and `deleteAll` on `Note`.

## Relationships
- Neighbors `shared/contracts/authorization-keys.root.yaml`, `src/modules/notes/authorization-roles.yaml` and `src/modules/notes/openapi.yaml` are not referenced in this file's content. Any link to them is by convention only, for example the rule and set names being used elsewhere.
- The header comment says an admin holds all three "all" actions. The role assignment itself is not defined here.

## Notes
- `NoteDisplay`'s description says "edit only one's own", but its rule list contains only `readAll:Note`. The edit-own ability would have to come from another set, such as `NoteAuthoring`.
- Rule references in sets use the `action:Subject` format, for example `readAll:Note`.
- The `$caller.id` placeholder in the conditions is resolved at evaluation time. This file does not show how.
