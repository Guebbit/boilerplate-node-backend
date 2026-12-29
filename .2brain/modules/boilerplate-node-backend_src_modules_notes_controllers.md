---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/modules/notes/controllers/
files: 7
updated: 2026-12-29T05:34:11.525190+00:00
---

# src/modules/notes/controllers/

## Purpose

This module holds the Express controllers for the notes HTTP API. Each controller maps one route to a call into `noteService`, with request validation and response shaping around it. Most controllers are thin wiring over shared controller factories. The rules about what a note may do, such as which lifecycle transitions are allowed, live in the service layer, not here.

## Key parts

- **Read controllers**
  - `get-note.ts`: `GET /notes/:id`, built with the shared item-controller factory, which owns the 404 behavior. An unknown id and a malformed one get the same response. The route sits above the auth gate because a published note is open to anyone.
  - `get-notes.ts`: note search, exposed as `GET /notes` (query form) and `POST /notes/search` (DTO body form). It extends the generated body schema with shared paging bounds and hands the search to the shared search-controller factory.
- **Write controllers**
  - `post-note.ts`: `POST /notes`. It validates the body, creates a draft owned by the caller, and replies `201 Created` with a `Location` header.
  - `update-note.ts`: `PUT /notes/:id` (replace) and `PATCH /notes/:id` (merge), both from the shared update controller factory. The factory handles the id check, `If-Match` and the `ETag`. The file adds only the two body schemas and the service call.
  - `delete-note.ts`: `DELETE /notes/:id`, which permanently removes a note. It is written by hand because the shared delete factory only serves the soft/hard delete triplet, and notes have no soft-delete tier.
- **Lifecycle actions**
  - `post-note-event.ts`: `POST /notes/:id/publish`, `/archive` and `/unarchive`. One factory builds all three. Each validates the id and calls its matching `noteService` function.
- **Uploads**
  - `put-note-cover.ts`: `PUT /notes/:id/cover`. It passes the image left on the request by the upload middleware to the note service to replace the cover. It is the module's example upload controller, and its file header says to delete it if the module has no upload.

## How it connects

- **`src/modules/notes/services/`**: every controller delegates to `noteService` for note behavior and business rules.
- **`src/modules/notes/`**: the parent module. The route wiring there decides which controllers sit above or below the auth gate. The generated body schemas that `get-notes.ts` and `update-note.ts` build on probably come from this level too, but the evidence given doesn't confirm it.
- **`src/infrastructure/http/`**: this is the likely home of the shared item, search, create and update controller factories that most files here use. That is inferred from how the controllers are described, not confirmed.
- **`src/infrastructure/i18n/`, `src/infrastructure/surfaces/` and `src/types/`**: these are listed as dependencies. The evidence doesn't say how the controllers use them.

## Where to start

- `update-note.ts` or `get-note.ts`: both show the pattern of a few lines of note-specific schema and service wiring on top of a shared factory.
- `delete-note.ts`: read it next to see what a hand-written controller looks like when no factory fits.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_notes_controllers["src/modules/notes/controllers/"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_i18n["src/infrastructure/i18n/<br/>8 files"]
    m_src_infrastructure_surfaces["src/infrastructure/surfaces/<br/>6 files"]
    m_src_modules_notes["src/modules/notes/<br/>29 files"]
    m_src_modules_notes_services["src/modules/notes/services/<br/>7 files"]
    m_src_types["src/types/<br/>5 files"]
    m_src_modules_notes_controllers --- m_src_infrastructure_http
    m_src_modules_notes_controllers --- m_src_infrastructure_i18n
    m_src_modules_notes_controllers --- m_src_infrastructure_surfaces
    m_src_modules_notes_controllers --- m_src_modules_notes
    m_src_modules_notes_controllers --- m_src_modules_notes_services
    m_src_modules_notes_controllers --- m_src_types
    style m_src_modules_notes_controllers stroke-width:3px
```

[[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_i18n|src/infrastructure/i18n/]] · [[boilerplate-node-backend_src_infrastructure_surfaces|src/infrastructure/surfaces/]] · [[boilerplate-node-backend_src_modules_notes|src/modules/notes/]] · [[boilerplate-node-backend_src_modules_notes_services|src/modules/notes/services/]] · [[boilerplate-node-backend_src_types|src/types/]]

## Files
- `src/modules/notes/controllers/delete-note.ts` — Hand-written Express controller for `DELETE /notes/:id`. It permanently removes a note. The shared delete factory only serves the soft/hard delete triplet, and the notes module has no soft-delete tier, so this controller is written by hand.
- `src/modules/notes/controllers/get-note.ts` — Defines the read-one controller for `GET /notes/:id`. It is a single call to the shared item-controller factory, which owns the 404 behavior. An unknown id and a malformed one get the same response. The route sits above the auth gate because a published note is open to anyone.
- `src/modules/notes/controllers/get-notes.ts` — Controller for searching notes. A single search is exposed under two spellings: `GET /notes` (query form) and `POST /notes/search` (DTO body form). The file is thin wiring: it extends the generated body schema with shared paging bounds and hands the search to the shared search-controller factory, which does the request decoding.
- `src/modules/notes/controllers/post-note-event.ts` — Defines the three note lifecycle action controllers: `POST /notes/:id/publish`, `/archive` and `/unarchive`. The controllers are thin. Each one validates the id, calls the matching `noteService` function, and sends the response. The rules about which transitions are allowed live in the service. The three endpoints differ only in which service function they call, so one factory builds all of them.
- `src/modules/notes/controllers/post-note.ts` — Controller for `POST /notes`. It validates the request body, calls the note service to create a draft owned by the caller, and replies `201 Created` with a `Location` header. It follows the standard create-controller pattern used across modules.
- `src/modules/notes/controllers/put-note-cover.ts` — Express controller for `PUT /notes/:id/cover`. It takes the image that the upload middleware left on the request and passes it to the note service to replace the note's cover. It is the module's example of an upload controller, and the file header says to delete it if the module has no upload.
- `src/modules/notes/controllers/update-note.ts` — Defines the HTTP controllers for `PUT /notes/:id` (replace) and `PATCH /notes/:id` (merge). Both are produced by the shared update controller factory, which handles the id check, `If-Match` and the `ETag`. This file supplies only the note-specific parts: the two body schemas and the service call.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
