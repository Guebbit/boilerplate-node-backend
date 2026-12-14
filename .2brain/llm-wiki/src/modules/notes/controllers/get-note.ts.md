---
source: src/modules/notes/controllers/get-note.ts
source_sha256: b8faa6c5e66efd6d70e162501151a40db66db0e6a6fde2e25324212876ba18d1
context_sha256: 9d84f22a314eff42986e2b18fe7293ea0a040c7c73a68e62935d22b69f604ed3
generated_at: 2026-12-14T08:12:24.108348+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/controllers/get-note.ts

## Purpose
Defines the read-one controller for `GET /notes/:id`. It is a single call to the shared item controller factory, which handles the 404 response (an unknown id and a malformed id get the same answer). The route sits above the auth gate because a published note is open to anyone.

## Key elements
- `getNote` (export): controller built with `createItemController`, configured with:
  - `entity: 'note'`
  - `notFoundKey: 'notes.not-found'`, the key used for the 404 message
  - `fetch(id, request)`, which calls `noteService.getById(id, callerContextOf(request))`

## Relationships
- `src/infrastructure/surfaces/create-item-controller.ts`: supplies `createItemController`, which owns the not-found handling and wraps the `fetch` callback.
- `src/infrastructure/http/request.ts`: supplies `callerContextOf`, which turns the request into the caller context passed to the service.
- `src/modules/notes/services/index.ts`: supplies `noteService`, whose `getById` does the lookup.
- `src/modules/notes/routes.ts`: the neighbor that wires the controller to the route. This file doesn't show how.

## Notes
- Access, per the doc comment: a published note is visible to anyone, and the owner can see their own. Any note is visible with `display:Note`. The controller doesn't enforce this itself, and the visible code leaves it to `noteService.getById` through the caller context.
- The controller has no 404 logic of its own, so keep any change to not-found behavior in the shared factory.
