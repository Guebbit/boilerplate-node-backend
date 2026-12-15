---
source: src/modules/notes/routes.ts
source_sha256: 958ebce0ff0b1e784c42d599bde62b0715371d31907128439275f097162c5c4e
context_sha256: 39ee3e7ce34fc5f3386f3105bf091356087e0bf74ea113e2c97b9d210fee627b
generated_at: 2026-12-14T12:02:06.740060+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/routes.ts

## Purpose
Defines the Express route table for the notes module. Public routes sit above a single `router.use(getAuth, isAuth)`, and everything below that line requires a signed-in user. Whether a route is public or signed-in depends only on where it is declared. Each route names the one permission its action needs.

## Key elements
- `router`: the exported Express `Router` for the note endpoints.
- `GET /:id`: the only open read. It uses `getAuth` without `isAuth`, so the caller is resolved if there is one and the service scopes the result. A published note is visible to anyone, and a draft only to its owner. The middleware chain is `previewDraftLanguage`, then `privateNoCache`, then `getNote`.
- `router.use(getAuth, isAuth)`: the auth guard. It covers only the routes declared after it.
- `POST /search` (`read Note`): runs `getNotes` with `noStore`.
- `GET /` (`read Note`): runs `getNotes` with `privateNoCache`. It lists the caller's own notes, filtered by the query string.
- `POST /` (`create Note`): runs `createNoteLimiter`, then `idempotencyKey`, then `postNote`.
- `PUT /:id` (`update Note`): `replaceNote` replaces the whole note.
- `PATCH /:id` (`update Note`): `updateNote` changes only the fields sent.
- `POST /:id/publish`, `/archive`, `/unarchive` (`update Note`): `postNotePublish`, `postNoteArchive` and `postNoteUnarchive`, one endpoint per lifecycle event.
- `DELETE /:id` (`delete Note`): `deleteNote`.
- `PUT /:id/cover` (`update Note`): runs `uploadLimiter`, then `upload.image()`, then `putNoteCover`.

## Relationships
- `@kernel/middlewares/authorizations` supplies `getAuth`, `isAuth` and `requirePermission`.
- `@kernel/middlewares/locale-preview` supplies `previewDraftLanguage`. It is used on the three read routes (`GET /:id`, `POST /search` and `GET /`).
- `@infrastructure/http/middlewares/cache` supplies `noStore` and `privateNoCache`.
- `@infrastructure/http/middlewares/rate-limit` supplies `uploadLimiter` for the cover upload. `./rate-limits` supplies `createNoteLimiter` for note creation.
- `@infrastructure/http/middlewares/idempotency` supplies `idempotencyKey`, used on note creation.
- `@infrastructure/http/middlewares/upload` supplies the `upload` object, whose image handler runs on the cover upload.
- The controllers in `./controllers/` handle each route: `get-note`, `get-notes`, `post-note`, `post-note-event`, `update-note` (which exports `replaceNote` and `updateNote`), `delete-note` and `put-note-cover`.
- The module's `module.ts` is a neighbor of this file. The file content does not show how the two connect.

## Notes
- Order matters. `POST /search` is declared before the `/:id` routes so that "search" is not read as an id. The auth guard only covers routes declared below it.
- The guard is `isAuth`, not `isAuthOrCredential`. The own-rows rules narrow results by who is asking, and an API key resolves to no session to narrow by.
- On `POST /`, `createNoteLimiter` runs before `idempotencyKey`. A 429 placed behind `idempotencyKey` would be recorded in the ledger and replayed as the result, and a spent budget should not cost a database write.
- On the cover route, `uploadLimiter` runs before `upload.image()`, so a refused request never writes a file.
- The lifecycle endpoints do not use `If-Match`. Each write is conditional on the status that was read, so of two racing moves exactly one lands.
- `GET /:id` uses `privateNoCache` because the answer varies by caller and by `Accept-Language`, and revalidation stops an archived note being served.
- The `POST /search` response is never cached (`noStore`). The `GET` responses may be kept by the browser only, since the answer depends on who is asking.
