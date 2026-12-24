---
source: src/modules/notes/routes.ts
source_sha256: df5edbb99d650416b6acb1989e13ca27efce9275f123a16dccfc21eecafed5be
context_sha256: 39ee3e7ce34fc5f3386f3105bf091356087e0bf74ea113e2c97b9d210fee627b
generated_at: 2026-12-24T04:27:27.822566+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/routes.ts

## Purpose
The route table for the notes module. It builds an Express `Router` that maps note endpoints to controllers and attaches the middleware each one needs. A single `router.use(getAuth, isAuthOrCredential)` splits the file in two. Routes above it are public and routes below it require sign-in. Sign-in can be a session, an API key or a personal token. Which half a route belongs to depends only on where it is written.

## Key elements
- **`router`** is the only export. It is an Express `Router` holding all note routes.
- **Open read (above the guard)**
  - `GET /:id` runs `getAuth`, `previewDraftLanguage`, `privateNoCache` and then `getNote`.
  - `getAuth` resolves the caller if there is one but does not require one. Published notes are readable by anyone and drafts only by their owner. The service does the scoping.
- **Signed-in routes (below the guard)** each state the one permission they need through `requirePermission(action, 'Note')`:
  - `POST /search` needs `read` and runs `getNotes`. It uses `noStore`.
  - `GET /` needs `read` and runs `getNotes` for the caller's own notes, filtered by the query string. It uses `privateNoCache`.
  - `POST /` needs `create`. It runs `createNoteLimiter`, then `idempotencyKey`, then `postNote`.
  - `PUT /:id` needs `update` and runs `replaceNote`, which replaces the whole note.
  - `PATCH /:id` needs `update` and runs `updateNote`, which changes only the fields sent.
  - `POST /:id/publish`, `/archive` and `/unarchive` need `update` and run `postNotePublish`, `postNoteArchive` and `postNoteUnarchive`.
  - `DELETE /:id` needs `delete` and runs `deleteNote`.
  - `PUT /:id/cover` needs `update`. It runs `uploadLimiter`, then an image upload middleware from the upload module, then `putNoteCover`.

## Relationships
- **`@kernel/middlewares/authorizations`** provides `getAuth`, `isAuthOrCredential` and `requirePermission`. These handle authentication and per-action permission checks.
- **`@kernel/middlewares/locale-preview`** provides `previewDraftLanguage`. It is applied to `GET /:id`, `GET /` and `POST /search`, and lets staff read the title in a draft language.
- **`@infrastructure/http/middlewares/cache`** provides `noStore` and `privateNoCache`, which set the cache headers.
- **`@infrastructure/http/middlewares/rate-limit`** provides `uploadLimiter` for the cover upload.
- **`@infrastructure/http/middlewares/idempotency`** provides `idempotencyKey` for note creation.
- **`@infrastructure/http/middlewares/upload`** provides the `upload` object, whose `image()` handler runs on the cover upload.
- **`./rate-limits`** provides `createNoteLimiter` for note creation.
- **`./controllers/*`** hold the handlers: `get-note`, `get-notes`, `post-note`, `post-note-event`, `update-note` (`replaceNote` and `updateNote`), `delete-note` and `put-note-cover`.

## Notes
- **Ordering matters.** The guard only covers routes declared after it, so a new route must be placed above or below it on purpose.
- **`/search` before `/:id`.** `POST /search` is declared before the `/:id` routes so the word "search" is not read as an id.
- **Limiter before `idempotencyKey`.** `createNoteLimiter` comes first so a spent budget costs no database write. The idempotency ledger records any JSON answer, so a 429 placed behind `idempotencyKey` would be replayed as the result.
- **Limiter before upload.** On the cover route, `uploadLimiter` runs before the image upload middleware so a refused request never writes a file.
- **Caching.** Reads use `privateNoCache` because the answer varies by caller and `Accept-Language`, and revalidation stops an archived note being served. `POST /search` is never cached.
- **No `If-Match` on the lifecycle routes.** The write is conditional on the status read, so of two racing moves exactly one lands.
- **Credentials.** API keys and personal tokens pass the guard. The own-rows rules narrow an API key to the notes it owns, and a personal token to its owner's notes, within the rules the token holds.
