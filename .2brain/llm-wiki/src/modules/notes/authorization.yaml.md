---
source: src/modules/notes/authorization.yaml
source_sha256: 148e236a8cf037e9422d2eb79234ba3636d585a1d6c9612a183731a72c15a5fd
context_sha256: 206037f656840a5d3b41c81d7caf27a39850442dc8acfaadd410aacb7aa36927
generated_at: 2026-12-29T06:30:30.637977+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/authorization.yaml

## Purpose
Declares the authorization rules and rule sets for the `notes` module's `Note` subject. It separates "own notes" actions from "staff" actions that cover every note. The header comment says the rules and sets leave with the module if this file is deleted.

## Key elements
- **`rules`**: seven rules, all with `subject: Note`, `module: notes`, `scope: tenant`.
  - `read`, `update` and `delete` carry `conditions: userId: $caller.id`. Per the header comment, the condition rides into the query, so they apply only to the caller's own rows.
  - `create` has no conditions.
  - `readAll`, `updateAll` and `deleteAll` have no conditions. The header comment calls them the "staff doors": every row, whoever owns it.
- **`sets`**: named bundles of rules, each in module `notes`.
  - `NoteAuthoring`: `read`, `create`, `update` and `delete` on `Note`. Its description says it is staff-only, since a visitor authors no site content.
  - `NoteDisplay`: `readAll:Note`. Its description says "edit only one's own", but the set lists only `readAll:Note`.
  - `NoteManagement`: `readAll`, `updateAll` and `deleteAll` on `Note`.

## Relationships
- `authorization-roles.yaml` sits next to this file in the same module. This file does not reference it. The header comment says an admin holds all three "All" actions, which is presumably granted there, but this file doesn't show that.

## Notes
- Rules in sets are referenced as `action:Subject` strings, such as `readAll:Note`.
- `update` and `updateAll` descriptions say they also move a note through draft, published and archived.
- `NoteDisplay` and `NoteManagement` both include `readAll:Note`.
