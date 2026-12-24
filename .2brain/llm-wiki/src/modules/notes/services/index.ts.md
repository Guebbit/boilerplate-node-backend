---
source: src/modules/notes/services/index.ts
source_sha256: d3ea0671779556e3a8925dc6f730c92c53becdee1022345b79137ca8f576087c
context_sha256: 0bef44872b8c93ec2579d176c365ef26fef84f8694705f006a01e1b0df862855
generated_at: 2026-12-24T04:27:55.561254+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/services/index.ts

## Purpose
The service-layer entry point for the notes module. It gathers the operations defined in the per-capability files (`crud.ts`, `cover.ts`, `transition.ts`) into one `noteService` object. Controllers call this object, and the module barrel publishes it. The individual functions aren't exported by name from here.

## Key elements
- `noteService`: the only export. It is a plain object with these members:
  - CRUD (from `./crud`): `create`, `getById`, `search`, `updateById`, `removeById`
  - Cover (from `./cover`): `setCover`
  - Status transitions (from `./transition`): `publishById`, `archiveById`, `unarchiveById`

## Relationships
- **Imports from** `src/modules/notes/services/crud.ts`, `src/modules/notes/services/cover.ts` and `src/modules/notes/services/transition.ts`. Each supplies the functions that are attached to the object.
- **Controllers** (`delete-note`, `get-note`, `get-notes`, `post-note`, `post-note-event`, `put-note-cover`, `update-note`) are the callers. They go through `noteService` and don't import the bare functions.
- **`src/modules/notes/index.ts`** is the module barrel. It publishes the service from here.
- **Tests**: `src/modules/notes/tests/integration/service.test.ts` and `src/modules/notes/tests/integration/capabilities.test.ts`, plus `tests/integration/scenarios/furnished.test.ts`, are neighbors of this file in the dependency graph.

## Notes
- Each operation is added to the object once. The module doc comment states the convention: every operation lives on the service object "and nowhere by name".
- To add a capability, put it in its own file in this folder and register it on `noteService`.
- The module doc points to `docs/understand/layers.md#example-from-this-repo` for the layering rationale.
