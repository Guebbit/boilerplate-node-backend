---
source: src/modules/notes/services/index.ts
source_sha256: d3ea0671779556e3a8925dc6f730c92c53becdee1022345b79137ca8f576087c
context_sha256: acc5e4eeba35d7290c30563ea85d383f0934c5b7dd3eb9a79fb310d3880b02e7
generated_at: 2026-12-14T12:03:19.691780+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/services/index.ts

## Purpose
The notes module's service layer entry point. It gathers the operations that live in separate files (CRUD, cover, status transitions) into one `noteService` object. Controllers call that object, and the module barrel publishes it.

## Key elements
- `noteService`: the only export. A plain object that exposes each operation once:
  - From `./crud`: `create`, `getById`, `search`, `updateById`, `removeById`.
  - From `./cover`: `setCover`.
  - From `./transition`: `publishById`, `archiveById`, `unarchiveById`.

## Relationships
- **`./crud`, `./cover`, `./transition`**: the source of every function on `noteService`. The file only imports and re-attaches them, and adds no logic of its own.
- **Controllers** (`delete-note`, `get-note`, `get-notes`, `post-note`, `post-note-event`, `put-note-cover`, `update-note`): the callers of the service. They go through `noteService`, not the bare functions.
- **`src/modules/notes/index.ts`**: the module barrel, which publishes `noteService`.
- **Integration tests** (`service.test.ts`, `capabilities.test.ts`): sit alongside the service layer in the dependency graph and so are related to it.

## Notes
- By convention, the bare functions are not imported by name from outside the services folder. All access goes through the object.
- Adding a new operation means adding it to this object. Until then it is not part of the public surface.
- The module doc points to `docs/understand/layers.md#example-from-this-repo` for the layering rationale.
