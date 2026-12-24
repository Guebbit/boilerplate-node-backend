---
source: src/modules/notes/controllers/get-note.ts
source_sha256: 302ed52f7d40e6c41d8899c3c7c457c035fef5a70f483fe084d28a0355e2bab2
context_sha256: 9d84f22a314eff42986e2b18fe7293ea0a040c7c73a68e62935d22b69f604ed3
generated_at: 2026-12-24T04:26:18.944805+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/controllers/get-note.ts

## Purpose
Defines the read-one controller for `GET /notes/:id`. It is a single call to the shared item-controller factory, which owns the 404 behavior. An unknown id and a malformed one get the same response. The route sits above the auth gate because a published note is open to anyone.

## Key elements
- `getNote`: an exported controller built with `createItemController`. It is configured with:
  - `entity: 'note'`
  - `notFoundKey: 'notes.not-found'`, the message key used for the 404
  - `fetch(id, request)`, which calls `noteService.getById(id, callerContextOf(request))`

## Relationships
- **`src/infrastructure/surfaces/create-item-controller.ts`**: supplies the `createItemController` factory. The factory handles the not-found response.
- **`src/infrastructure/http/request.ts`**: supplies `callerContextOf`. It turns the incoming request into the caller context passed to the service.
- **`src/modules/notes/services/index.ts`**: supplies `noteService`. Its `getById` does the lookup.
- **`src/modules/notes/routes.ts`**: the neighbor that wires this controller to the `GET /notes/:id` route. Per the module comment, that route sits above the auth gate.

## Notes
- The doc comment says who can read a note: anyone if it is published, the owner for their own note, and anyone holding `readAll:Note` for any note. The controller doesn't check this itself. It passes the caller context to the service.
- The module comment links to `docs/understand/request-flow.md#what-each-layer-does`.
