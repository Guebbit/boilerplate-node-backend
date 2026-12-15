---
source: src/modules/notes/controllers/put-note-cover.ts
generated_at: 2026-12-14T11:58:47.844114+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/controllers/put-note-cover.ts

## Purpose
Express controller for `PUT /notes/:id/cover`. It reads the image that the upload middleware left on the request and passes it to the note service to replace the note's cover. It serves as the module's example of an upload controller. The file's header says to delete it, along with `src/modules/notes/services/cover.ts`, the route and the contract path, if a module has no upload.

## Key elements
- **`putNoteCover`**: the exported handler, wrapped in `namedHandler('putNoteCover', ...)`. It does the following:
  1. Validates the `:id` param with `requireId`, using the `notes.not-found` message. It stops if the id is invalid.
  2. Reads `imageUrl`, `thumbnailUrl` and `pendingImageKey` from the request with `readUploadedImage`.
  3. If `imageUrl` is not a string, responds `422` with the `notes.cover-missing` message. A body-only `imageUrl: null` cannot clear a cover through this route.
  4. Calls `noteService.setCover(id, { imageUrl, thumbnailUrl, pendingImageKey }, callerContextOf(request))`.
  5. If the result was refused, `refused(response, result)` handles it and the handler returns. Otherwise it calls `claimUpload(request)` and responds `200` with `result.data`.
  6. Rejections go to `catchAs(response, 'putNoteCover')`.

## Relationships
- `src/infrastructure/http/controller.ts`: supplies `namedHandler`, `refused` and `catchAs`.
- `src/infrastructure/http/ids.ts`: `requireId` validates the route id.
- `src/infrastructure/http/request.ts`: `callerContextOf` builds the caller context passed to the service.
- `src/infrastructure/http/response.ts`: `rejectResponse` and `successResponse` write the 422 and 200 responses.
- `src/infrastructure/http/uploads.ts`: `readUploadedImage` reads the upload data and `claimUpload` marks the upload as kept.
- `src/infrastructure/i18n/index.ts`: `t` translates the `notes.cover-missing` message.
- `src/modules/notes/services/index.ts`: exports `noteService`, which this controller calls to update the cover.
- `src/modules/notes/routes.ts`: the route registration neighbor. The header says this controller serves `PUT /notes/:id/cover`.

## Notes
- There is no `If-Match` check. The file gives the reason as: there is no GET on this URL, and an upload replaces the file whole.
- Upload cleanup is not done in this handler. The upload counts as unclaimed unless `claimUpload` runs after a successful write. The upload middleware's close hook deletes uploads from requests that ended 4xx/5xx, so no branch here has to.
- `claimUpload` is called only on the success path, after the `refused` check.
- Further background is in `docs/understand/image-processing.md#architecture`, per the file's `@see` tag.
