---
source: src/modules/notes/controllers/get-note.ts
source_sha256: b8faa6c5e66efd6d70e162501151a40db66db0e6a6fde2e25324212876ba18d1
context_sha256: 9d84f22a314eff42986e2b18fe7293ea0a040c7c73a68e62935d22b69f604ed3
generated_at: 2026-12-14T11:58:08.331743+00:00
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

Access rules, per the doc comment: anyone can read a published note. The owner can read their own note. Anyone with `display:Note` can read any note. The file itself doesn't enforce these rules, so they presumably live in the service.

## Relationships
- `src/infrastructure/surfaces/create-item-controller.ts`: supplies `createItemController`, which builds the handler and handles the not-found case.
- `src/infrastructure/http/request.ts`: supplies `callerContextOf`, which turns the request into the caller context passed to the service.
- `src/modules/notes/services/index.ts`: supplies `noteService`, whose `getById` does the actual lookup.
- `src/modules/notes/routes.ts`: a graph neighbor. It presumably mounts this controller on `GET /notes/:id` above the auth gate.

## Notes
- The controller has no 404 logic of its own. To change the not-found response, change the factory or the `notFoundKey`.
- Because the route is above the auth gate, the caller context may be anonymous. Visibility has to be decided by `noteService.getById`.
