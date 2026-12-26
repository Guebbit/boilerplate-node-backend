---
source: src/modules/notes/services/index.ts
source_sha256: d3ea0671779556e3a8925dc6f730c92c53becdee1022345b79137ca8f576087c
context_sha256: 0bef44872b8c93ec2579d176c365ef26fef84f8694705f006a01e1b0df862855
generated_at: 2026-12-25T00:24:38.665635+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/services/index.ts

## Purpose
The notes module's service layer entry point. It gathers the operations from the per-capability files (`crud`, `cover`, `transition`) into a single `noteService` object. Controllers call this object, and the module barrel publishes it. Individual functions are not exported by name.

## Key elements
- `noteService`: the only export. It is a plain object exposing these operations:
  - `create`, `getById`, `search`, `updateById`, `removeById`: CRUD, from `./crud`.
  - `setCover`: cover handling, from `./cover`.
  - `publishById`, `archiveById`, `unarchiveById`: status transitions, from `./transition`.

## Relationships
- **Imports from** `src/modules/notes/services/crud.ts`, `src/modules/notes/services/cover.ts` and `src/modules/notes/services/transition.ts`. Each supplies its operations to the object.
- **Controllers** in `src/modules/notes/controllers/` (`delete-note`, `get-note`, `get-notes`, `post-note`, `post-note-event`, `put-note-cover`, `update-note`) are listed as neighbors, so they reach the service layer through this object.
- **`src/modules/notes/index.ts`** is the module barrel. It publishes `noteService`.
- **Tests**: `src/modules/notes/tests/integration/service.test.ts`, `src/modules/notes/tests/integration/capabilities.test.ts` and `tests/integration/scenarios/furnished.test.ts` are related in the dependency graph.

## Notes
- Each capability stays in its own file, so a new operation is added by writing it there and listing it on `noteService`.
- Per the doc comment, controllers go through `noteService` and never call the bare functions.
- The file's `@see` points to `docs/understand/layers.md#example-from-this-repo`.
