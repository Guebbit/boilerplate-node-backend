---
source: src/modules/notes/authorization.yaml
source_sha256: 148e236a8cf037e9422d2eb79234ba3636d585a1d6c9612a183731a72c15a5fd
context_sha256: 206037f656840a5d3b41c81d7caf27a39850442dc8acfaadd410aacb7aa36927
generated_at: 2026-12-29T05:26:12.495821+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/authorization.yaml

## Purpose
Declares the authorization rules and rule sets for the `notes` module. It defines which actions can be performed on the `Note` subject and bundles them into named sets that can be granted to roles. The file lives with the module, so deleting the module removes its rules and sets too.

## Key elements
- **`rules`**: seven rules, all with `subject: Note`, `module: notes` and `scope: tenant`.
  - `read`, `update` and `delete` carry the condition `userId: $caller.id`. They apply only to the caller's own notes, and the condition is applied in the query. `read` includes drafts. `update` also covers moving a note through draft, published and archived.
  - `create` has no condition. It lets a caller write a new note of their own.
  - `readAll`, `updateAll` and `deleteAll` have no condition. They are the "staff doors": they apply to every note, whoever owns it. An admin holds all three.
- **`sets`**: three named bundles of rules, each tagged `module: notes`.
  - `NoteAuthoring` contains `read:Note`, `create:Note`, `update:Note` and `delete:Note`. Its description calls it staff-only, because a visitor authors no site content.
  - `NoteDisplay` contains `readAll:Note`. Its description says it reads every note and edits only one's own, but the set lists only `readAll:Note`.
  - `NoteManagement` contains `readAll:Note`, `updateAll:Note` and `deleteAll:Note`.

## Relationships
- `src/modules/notes/authorization-roles.yaml` is the neighboring file. It most likely assigns these sets to roles, but this file doesn't show how. This file only defines the rules and sets, and it names no roles.

## Notes
- Rule references in sets use the `action:Subject` form, for example `readAll:Note`.
- The `NoteDisplay` description mentions editing one's own notes, but the set lists no `update:Note`. Own-note editing is not granted by this set alone. It would have to come from `NoteAuthoring` or another set.
- The own-versus-all split is purely by action name (`read` vs `readAll`). Ownership is enforced by the `userId: $caller.id` condition.
