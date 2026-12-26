---
source: src/modules/notes/routes.ts
source_sha256: df5edbb99d650416b6acb1989e13ca27efce9275f123a16dccfc21eecafed5be
context_sha256: 39ee3e7ce34fc5f3386f3105bf091356087e0bf74ea113e2c97b9d210fee627b
generated_at: 2026-12-25T00:24:11.001142+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/routes.ts

## Purpose
The route table for the notes module. It builds an Express `Router` that maps note endpoints to their controllers and states, on each route, the permission it needs and the middleware that runs before the controller. Placement matters: public routes come before a single `router.use(getAuth, isAuthOrCredential)`, and every route after it requires a signed-in caller (a session, an API key or a personal token).

## Key elements
- `router` is the exported Express `Router`.
- **Open read:** `GET /:id` uses `getAuth` only, then `previewDraftLanguage`, `privateNoCache` and `getNote`. A published note is readable by anyone and a draft only by its owner. The caller is resolved if there is one, and the service scopes the answer.
- **Auth guard:** `router.use(getAuth, isAuthOrCredential)` covers only the routes declared below it.
- **Signed-in routes**, each gated by `requirePermission(action, 'Note')`:
  - `POST /search` needs `read`. It runs `previewDraftLanguage` and `noStore`, then `getNotes`.
  - `GET /` needs `read`. It runs `previewDraftLanguage` and `privateNoCache`, then `getNotes`, and lists the caller's own notes filtered by the query string.
  - `POST /` needs `create`. It runs `createNoteLimiter`, then `idempotencyKey`, then `postNote`.
  - `PUT /:id` needs `update` and runs `replaceNote`. It replaces the whole note.
  - `PATCH /:id` needs `update` and runs `updateNote`. It changes only the fields sent.
  - `POST /:id/publish`, `/archive` and `/unarchive` need `update` and run `postNotePublish`, `postNoteArchive` and `postNoteUnarchive`.
  - `DELETE /:id` needs `delete` and runs `deleteNote`.
  - `PUT /:id/cover` needs `update`. It runs `uploadLimiter`, then `upload.image()`, then `putNoteCover`.

## Relationships
- **Controllers** in `controllers/` (`get-note`, `get-notes`, `post-note`, `post-note-event`, `update-note`, `delete-note`, `put-note-cover`) are the handlers for each route.
- **`@kernel/middlewares/authorizations`** supplies `getAuth`, `isAuthOrCredential` and `requirePermission`.
- **`@kernel/middlewares/locale-preview`** supplies `previewDraftLanguage`. It lets staff read the title in a draft language, uncached, on all three read routes.
- **`@infrastructure/http/middlewares/cache`** supplies `privateNoCache` and `noStore`.
- **`@infrastructure/http/middlewares/idempotency`** supplies `idempotencyKey`, used on note creation.
- **`@infrastructure/http/middlewares/rate-limit`** supplies `uploadLimiter` for the cover upload.
- **`@infrastructure/http/middlewares/upload`** supplies the `upload` export, whose `image()` handler runs on the cover upload.
- **`./rate-limits`** supplies `createNoteLimiter` for note creation.
- **`./module.ts`** is a graph neighbor, but this file does not import it and its content does not show how the router is mounted.

## Notes
- Order is significant:
  - `POST /search` is declared before the `/:id` routes so "search" is not read as an id.
  - On `POST /`, `createNoteLimiter` runs before `idempotencyKey`. The idempotency ledger records any JSON answer, so a 429 placed behind it would be replayed as the result. A spent budget also should not cost a database write.
  - On the cover upload, `uploadLimiter` runs before `upload.image()`, so a refused request never writes a file.
- Caching: reads use `privateNoCache` because the answer varies by caller and `Accept-Language`, and revalidation stops an archived note being served. `POST /search` is never cached (`noStore`).
- API keys and personal tokens are narrowed by the own-rows rules. A key sees the notes it owns, and a token sees its owner's notes within the rules the token holds.
- The lifecycle routes send no `If-Match`. The write is conditional on the status read, so of two racing moves exactly one lands.
- Each lifecycle path is distinct from `/:id/cover`, so they cannot collide.
