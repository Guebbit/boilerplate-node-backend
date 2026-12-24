---
source: src/modules/notes/authorization.yaml
source_sha256: 148e236a8cf037e9422d2eb79234ba3636d585a1d6c9612a183731a72c15a5fd
context_sha256: 8fe387ecdc79d927ac7ca2c40375814a7d846aa1b1b43088f2fbb2106fdd5067
generated_at: 2026-12-24T23:33:53.647546+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/authorization.yaml

## Purpose
Declares the authorization rules and rule sets for the `notes` module. Each rule is an action on the `Note` subject, scoped to `tenant`. Sets bundle those rules under names that roles can reference. A header comment says that deleting this file with the module removes its rules and sets too.

## Key elements
- **`rules`** has seven entries, all `subject: Note`, `module: notes`, `scope: tenant`:
  - `read`, `update` and `delete` carry the condition `userId: $caller.id`, so they apply only to the caller's own notes. Per the file's comment, the condition rides into the query. `read` includes drafts.
  - `create` has no condition.
  - `readAll`, `updateAll` and `deleteAll` have no condition. The comment calls them the "staff doors": every row, whoever owns it.
- **`sets`** has three entries, all in module `notes`:
  - `NoteAuthoring` holds `read:Note`, `create:Note`, `update:Note` and `delete:Note`. These cover the caller's own notes. Its description marks it staff-only.
  - `NoteDisplay` holds only `readAll:Note`. Its description also says "edit only one's own", but the set lists no `update` rule.
  - `NoteManagement` holds `readAll:Note`, `updateAll:Note` and `deleteAll:Note`.

## Relationships
- `src/modules/notes/authorization-roles.yaml` is a neighbor in the dependency graph. It is the likely place where roles are granted these sets. This file doesn't show that link.
- `shared/contracts/authorization-keys.root.yaml` and `shared/authorization-keys.generated.yaml` are shared authorization-key files. This file doesn't show how they relate to it, so I can't describe the link from its content.
- `src/modules/notes/openapi.yaml` is the notes API spec. The rules here govern the same `Note` subject, but the file shows no direct reference.

## Notes
- The rule reference format in sets is `action:Subject`, for example `readAll:Note`.
- Descriptions say `update` also covers moving notes through draft, published and archived states.
- `NoteDisplay`'s description mentions editing one's own notes, but it grants only `readAll:Note`. Any own-note editing would have to come from another set, such as `NoteAuthoring`.
