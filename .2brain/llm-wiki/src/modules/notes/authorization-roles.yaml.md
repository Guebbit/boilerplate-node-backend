---
source: src/modules/notes/authorization-roles.yaml
source_sha256: f2115aa14ca1877e1509d37186c26e662f833f8cd52e0e195f1413c69218ec96
context_sha256: df16cb5823e2090f85e364cdb253ac8effe40f5ae9aaefb2902e9214ceec875b
generated_at: 2026-12-14T11:57:49.195865+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/authorization-roles.yaml

## Purpose
Declares which permissions each role or audience holds from the notes module. Its entries are merged into `shared/rules/authorization-roles.generated.yaml` when `npm run regenerate` runs. The authorization model is described in `docs/understand/authorization-model.md`.

## Key elements
A single top-level `grants` map from role name to a list of permission names:

- `manager`: `NoteAuthoring`
- `support`: `NoteAuthoring`
- `editor`: `NoteAuthoring`
- `moderator`: `NoteAuthoring`, `NoteDisplay`
- `admin`: `NoteAuthoring`, `NoteManagement`

## Relationships
- Neighbor `src/modules/notes/authorization.yaml` is in the same module. This file only assigns permission names to roles, and no definitions appear in it. The permissions (`NoteAuthoring`, `NoteDisplay`, `NoteManagement`) are presumably defined there, but this file's content doesn't confirm that.

## Notes
- This file is merged into `shared/rules/authorization-roles.generated.yaml`, which is generated. Don't edit the generated file directly. Change this file and run `npm run regenerate`.
- `moderator` gets `NoteDisplay` in addition to `NoteAuthoring`. A comment in the file says other people's notes are readable but never editable, and calls this the demo's read-only persona.
- Only `admin` holds `NoteManagement`.
