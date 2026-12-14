---
source: src/modules/notes/routes.ts
source_sha256: 958ebce0ff0b1e784c42d599bde62b0715371d31907128439275f097162c5c4e
context_sha256: 39ee3e7ce34fc5f3386f3105bf091356087e0bf74ea113e2c97b9d210fee627b
generated_at: 2026-12-14T08:15:47.495981+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/routes.ts

## Purpose
The route table for the notes module. It builds an Express `Router` and wires each note endpoint to its permission check, caching, rate-limit, upload or idempotency middleware, and controller. Which routes are public and which require sign-in is decided by position: the one open route sits above a single `router.use(getAuth, isAuth)`, and everything below it is signed-in.

## Key elements
- `router`: the exported Express `Router`.
- `GET /:id`: the open read. It uses `getAuth` only (no `isAuth`), then `previewDraftLanguage`, `privateNoCache` and `getNote`. A published note is readable by anyone and a draft only by its owner. The caller is resolved if present, and the service scopes the answer.
- `router.use(getAuth, isAuth)`: the guard. Every route below it requires a signed-in user.
- `POST /search` and `GET /`: both require `read` on `Note` and use `previewDraftLanguage` and `getNotes`. The POST uses `noStore`. The GET uses `privateNoCache`.
- `POST /`: requires `create`, then `createNoteLimiter`, `idempotencyKey`, `postNote`.
- `PUT /:id`: requires `update`, then `replaceNote`.
- `PATCH /:id`: requires `update`, then `updateNote`.
- `POST /:id/publish`, `/archive` and `/unarchive`: require `update` and map to `postNotePublish`, `postNoteArchive` and `postNoteUnarchive`.
- `DELETE /:id`: requires `delete`, then `deleteNote`.
- `PUT /:id/cover`: requires `update`, then `uploadLimiter`, the upload middleware, `putNoteCover`.

## Relationships
- `@kernel/middlewares/authorizations`: provides `getAuth`, `isAuth` and `requirePermission(action, 'Note')`.
- `@kernel/middlewares/locale-preview`: provides `previewDraftLanguage`, used on the two list routes and the single-note read.
- `@infrastructure/http/middlewares/cache`: provides `noStore` and `privateNoCache`.
- `@infrastructure/http/middlewares/rate-limit`: provides `uploadLimiter` for the cover upload.
- `@infrastructure/http/middlewares/idempotency`: provides `idempotencyKey` for note creation.
- `@infrastructure/http/middlewares/upload`: provides the `upload` middleware used for the cover.
- `./rate-limits`: provides `createNoteLimiter` for note creation.
- `./controllers/*`: the handlers `getNote`, `getNotes`, `postNote`, `postNoteArchive`, `postNotePublish`, `postNoteUnarchive`, `replaceNote`, `updateNote`, `deleteNote` and `putNoteCover`.

## Notes
- Position matters. A route typed above the `router.use(getAuth, isAuth)` line is public, and one below it is signed-in.
- The guard uses `isAuth`, not `isAuthOrCredential`. The own-rows rules narrow by who is asking, and an API key resolves to no session to narrow by.
- Declare `POST /search` before `/:id` so "search" is not read as an id.
- On note creation, `createNoteLimiter` comes before `idempotencyKey`. A spent budget then costs no database write, and a 429 is not recorded in the idempotency ledger and replayed as the result.
- On the cover upload, `uploadLimiter` runs before the upload middleware, so a refused request never writes a file.
- The lifecycle routes (publish, archive, unarchive) send no `If-Match`. The write is conditional on the status read, so of two racing moves exactly one lands.
- `privateNoCache` is used because answers vary by caller and `Accept-Language`, and revalidation stops an archived note from being served.
