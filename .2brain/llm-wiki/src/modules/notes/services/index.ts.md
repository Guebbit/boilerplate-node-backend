---
source: src/modules/notes/services/index.ts
source_sha256: d3ea0671779556e3a8925dc6f730c92c53becdee1022345b79137ca8f576087c
context_sha256: acc5e4eeba35d7290c30563ea85d383f0934c5b7dd3eb9a79fb310d3880b02e7
generated_at: 2026-12-14T08:16:54.358308+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/services/index.ts

## Purpose
The notes module's service layer entry point. It gathers the operations defined in sibling files (`crud.ts`, `cover.ts`, `transition.ts`) into a single `noteService` object. Controllers call this object, and the module barrel publishes it. Individual functions are not exported by name from here.

## Key elements
- **`noteService`**: the only export. It is a plain object with these members:
  - From `./crud`: `create`, `getById`, `search`, `updateById`, `removeById`.
  - From `./cover`: `setCover`.
  - From `./transition`: `publishById`, `archiveById`, `unarchiveById`. These are the status operations.

## Relationships
- **Imports from** `src/modules/notes/services/crud.ts`, `src/modules/notes/services/cover.ts` and `src/modules/notes/services/transition.ts`, and re-exposes their functions as members of `noteService`.
- **Controllers** (`delete-note`, `get-note`, `get-notes`, `post-note-event`, `post-note`, `put-note-cover`, `update-note`, all under `src/modules/notes/controllers/`) are neighbors in the dependency graph. They are the intended callers, going through `noteService` rather than the bare functions.
- **`src/modules/notes/index.ts`** is the module barrel. It publishes the service from here.
- **Tests** in `src/modules/notes/tests/integration/service.test.ts` and `src/modules/notes/tests/integration/capabilities.test.ts` are also neighbors in the graph. The file content does not show how they use the service.

## Notes
- By convention, every operation appears exactly once, as a property on `noteService`. Add new capabilities by writing a function in a sibling file and adding it to this object.
- The file's doc comment points to `docs/understand/layers.md#example-from-this-repo` for the layering rationale.
