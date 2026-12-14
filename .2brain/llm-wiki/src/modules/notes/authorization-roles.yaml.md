---
source: src/modules/notes/authorization-roles.yaml
source_sha256: f2115aa14ca1877e1509d37186c26e662f833f8cd52e0e195f1413c69218ec96
context_sha256: 1833bf4435ed7c63dd1f662abc36e8a246742e30af23616c8a6e94109af1e8c2
generated_at: 2026-12-14T08:11:59.200012+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/authorization-roles.yaml

## Purpose
Declares which authorization entries (grants) each role or audience holds from the notes module. Its contents are merged into `shared/rules/authorization-roles.generated.yaml` by `npm run regenerate`. The file's header points to `docs/understand/authorization-model.md` for the broader model.

## Key elements
A single top-level `grants` map from role name to a list of granted entries:
- `manager`: `NoteAuthoring`
- `support`: `NoteAuthoring`
- `editor`: `NoteAuthoring`
- `moderator`: `NoteAuthoring`, `NoteDisplay`
- `admin`: `NoteAuthoring`, `NoteManagement`

## Relationships
- `shared/rules/authorization-roles.generated.yaml`: the output target. This module's grants are merged into it during `npm run regenerate`.
- `src/modules/notes/authorization.yaml`: the sibling file in the same module. The grant names here (`NoteAuthoring`, `NoteDisplay`, `NoteManagement`) are presumably defined there. This is inferred from the module layout, not shown in this file.

## Notes
- `moderator` also holds `NoteDisplay`. The inline comment says this makes it the demo's read-only persona: other people's notes are readable but never editable.
- Because the generated file is produced by `npm run regenerate`, make changes in this source file and regenerate. Don't edit the generated output by hand.
