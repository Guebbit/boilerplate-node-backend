---
source: src/modules/notes/authorization-roles.yaml
source_sha256: f2115aa14ca1877e1509d37186c26e662f833f8cd52e0e195f1413c69218ec96
context_sha256: df16cb5823e2090f85e364cdb253ac8effe40f5ae9aaefb2902e9214ceec875b
generated_at: 2026-12-24T23:33:47.176012+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/authorization-roles.yaml

## Purpose
Declares which permission groups each role or audience holds from the notes module. Its contents are merged into `shared/rules/authorization-roles.generated.yaml` by `npm run regenerate`. The authorization model is described in `docs/understand/authorization-model.md`.

## Key elements
A single top-level `grants` map from role name to a list of granted permission groups:

- `manager`: `NoteAuthoring`
- `support`: `NoteAuthoring`
- `editor`: `NoteAuthoring`
- `moderator`: `NoteAuthoring`, `NoteDisplay`
- `admin`: `NoteAuthoring`, `NoteManagement`

## Relationships
- `src/modules/notes/authorization.yaml` is the sibling file in the same module. This file is the role-to-grant mapping for the module. The names it grants (`NoteAuthoring`, `NoteDisplay`, `NoteManagement`) are the groups the module's authorization definitions would be expected to supply. The content shown does not confirm this, so check that file.

## Notes
- The merged output file is generated. Edit this source file and run `npm run regenerate` rather than editing the generated file.
- A comment in the file says `NoteDisplay` makes other people's notes readable but never editable. It describes this as the demo's read-only persona, and only `moderator` is granted it here.
- `NoteManagement` is granted only to `admin`.
