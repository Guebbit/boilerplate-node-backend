---
source: src/modules/notes/controllers/put-note-cover.ts
generated_at: 2026-12-19T06:22:17.450901+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/controllers/put-note-cover.ts

## Purpose
Express controller for `PUT /notes/:id/cover`. It reads the image that the upload middleware left on the request and passes it to the note service to replace the note's cover. It serves as the template for an upload controller in any module. Per its header, it can be deleted if the module has no upload, along with `src/modules/notes/services/cover.ts`, the route and the contract path.

## Key elements
- `putNoteCover`: the handler, wrapped in `namedHandler('putNoteCover', ...)`. Its steps are:
  1. Validate the `:id` param with `requireId`. A missing id is answered with the `notes.not-found` message and the handler stops.
  2. Read `{ imageUrl, thumbnailUrl, pendingImageKey }` with `readUploadedImage(request)`.
  3. If `imageUrl` is not a string, respond 422 with `t('notes.cover-missing')`.
  4. Call `noteService.setCover(id, { imageUrl, thumbnailUrl, pendingImageKey }, callerContextOf(request))`.
  5. If the result is refused (`refused(response, result)`), return. Otherwise call `claimUpload(request)` and send `successResponse(response, result.data, 200)`.
  6. Rejections go to `catchAs(response, 'putNoteCover')`.

## Relationships
- `src/infrastructure/http/controller.ts`: supplies `namedHandler`, `refused` and `catchAs`.
- `src/infrastructure/http/ids.ts`: `requireId` parses and validates the route id.
- `src/infrastructure/http/request.ts`: `callerContextOf` builds the caller context passed to the service.
- `src/infrastructure/http/response.ts`: `rejectResponse` and `successResponse` write the replies.
- `src/infrastructure/http/uploads.ts`: `readUploadedImage` reads the upload data. `claimUpload` marks the upload as kept.
- `src/infrastructure/i18n/index.ts`: `t` translates the `notes.cover-missing` message.
- `src/infrastructure/i18n/context.ts`: it is a graph neighbor, but the file doesn't use it directly.
- `src/modules/notes/services/index.ts`: exports `noteService`, whose `setCover` does the write.
- `src/modules/notes/routes.ts`: the route that mounts this handler. The file doesn't show how.

## Notes
- The handler sends no `If-Match` header. The comment gives the reason: there is no GET on this URL, and a cover upload replaces the file whole.
- A body-only `imageUrl: null` can't clear the cover. A request with no uploaded file gets a 422.
- Cleanup is not done here. An upload stays unclaimed unless `claimUpload` runs after a successful write. The upload middleware's close hook deletes uploads from requests that ended 4xx/5xx, so no failure branch needs to delete the file.
- Both early exits return `Promise.resolve()`, so the handler always returns a promise.
- See `docs/understand/image-processing.md#architecture`.
