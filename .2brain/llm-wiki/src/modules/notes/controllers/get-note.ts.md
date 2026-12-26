---
source: src/modules/notes/controllers/get-note.ts
source_sha256: 302ed52f7d40e6c41d8899c3c7c457c035fef5a70f483fe084d28a0355e2bab2
context_sha256: 9d84f22a314eff42986e2b18fe7293ea0a040c7c73a68e62935d22b69f604ed3
generated_at: 2026-12-25T00:23:06.825710+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/controllers/get-note.ts

## Purpose
Defines the read-one controller for `GET /notes/:id`. It is a single call to the shared item-controller factory, which owns the 404 behavior: an unknown id and a malformed id get the same answer. The route sits above the auth gate because a published note is open to anyone.

## Key elements
- **`getNote`** (exported): a controller built with `createItemController`. Its configuration is:
  - `entity: 'note'`
  - `notFoundKey: 'notes.not-found'`, the message key used for the 404
  - `fetch(id, request)`, which calls `noteService.getById(id, callerContextOf(request))`

Per the doc comment, access rules are:
- Anyone can read a published note.
- The owner can read their own note.
- Anyone with `readAll:Note` can read any note.

## Relationships
- **`src/infrastructure/surfaces/create-item-controller.ts`**: supplies `createItemController`, which produces the handler and handles the not-found response.
- **`src/infrastructure/http/request.ts`**: supplies `callerContextOf`, which turns the request into the caller context passed to the service.
- **`src/modules/notes/services/index.ts`**: supplies `noteService`. Its `getById` does the lookup and receives the caller context.
- **`src/modules/notes/routes.ts`**: the neighbor in the dependency graph. The file's header comment says `GET /notes/:id` is registered above the auth gate.

## Notes
- The controller holds no logic of its own. The visibility and permission checks are not in this file, and the doc comment only describes the rules.
- The header comment points to `docs/understand/request-flow.md#what-each-layer-does` for the layer responsibilities.
