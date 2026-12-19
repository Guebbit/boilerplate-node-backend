---
source: src/modules/notes/controllers/put-note-cover.ts
generated_at: 2026-12-19T04:41:03.684716+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/controllers/put-note-cover.ts

## Purpose
Express controller for `PUT /notes/:id/cover`. It reads the image that the upload middleware left on the request and passes it to the note service, which replaces the note's cover. It is the notes module's example of an upload controller. The header says to delete it, along with `src/modules/notes/services/cover.ts`, the route and the contract path, if the module has no upload.

## Key elements
- `putNoteCover`: the exported handler, wrapped in `namedHandler('putNoteCover', ...)`. Its steps:
  1. Resolve the note id with `requireId`. If the id is missing, it returns without doing anything else. The not-found message key is `notes.not-found`.
  2. Read `{ imageUrl, thumbnailUrl, pendingImageKey }` with `readUploadedImage(request)`.
  3. If `imageUrl` is not a string, respond 422 with `t('notes.cover-missing')`. A body-only `imageUrl: null` cannot clear a cover through this route.
  4. Call `noteService.setCover(id, { imageUrl, thumbnailUrl, pendingImageKey }, callerContextOf(request))`.
  5. If `refused(response, result)` is true, stop. Otherwise call `claimUpload(request)` and send `result.data` with `successResponse(..., 200)`.
  6. Route any rejection through `catchAs(response, 'putNoteCover')`.

## Relationships
- `infrastructure/http/controller`: supplies `namedHandler`, `catchAs` and `refused`.
- `infrastructure/http/ids`: `requireId` validates the `:id` param.
- `infrastructure/http/request`: `callerContextOf` builds the caller context passed to the service.
- `infrastructure/http/response`: `rejectResponse` and `successResponse` write the 422 and 200 responses.
- `infrastructure/http/uploads`: `readUploadedImage` reads the upload result. `claimUpload` marks the upload as kept.
- `infrastructure/i18n` (`index`, `context`): `t` produces the `notes.cover-missing` message. `context` is a graph neighbor, but this file does not import it directly.
- `modules/notes/services` (`index`): exports `noteService`, whose `setCover` method does the actual write.
- `modules/notes/routes`: a graph neighbor. It presumably mounts this handler on the route, but the mounting is not visible in this file.

## Notes
- **Upload cleanup:** the upload stays unclaimed unless the write succeeds. The upload middleware's close hook deletes uploads from requests that ended 4xx or 5xx, so no branch in this controller deletes anything. `claimUpload` is called only after a non-refused result.
- **No `If-Match`:** there is no GET on this URL, and a cover upload replaces the file whole.
- **Returns:** the handler always returns a Promise, using `Promise.resolve()` on the early exits.
- **Docs:** see `docs/understand/image-processing.md#architecture`.
