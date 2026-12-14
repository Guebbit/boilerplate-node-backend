---
source: src/modules/notes/controllers/put-note-cover.ts
generated_at: 2026-12-14T08:13:08.443829+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/controllers/put-note-cover.ts

## Purpose
Express controller for `PUT /notes/:id/cover`. It reads the image that the upload middleware left on the request and passes it to the note service to replace the note's cover. It is the module's upload-controller template. The file's header says to delete it, along with `src/modules/notes/services/cover.ts`, the route and the contract path, if the module has no upload.

## Key elements
- **`putNoteCover`**: a handler wrapped with `namedHandler('putNoteCover', ...)`. In order, it:
  1. Validates the `:id` param with `requireId`, using the `notes.not-found` message. If the id is invalid it stops, since `requireId` has already handled the response.
  2. Reads `imageUrl`, `thumbnailUrl` and `pendingImageKey` with `readUploadedImage(request)`.
  3. Responds `422` with `t('notes.cover-missing')` if `imageUrl` is not a string. A body-only `imageUrl: null` cannot clear a cover through this endpoint.
  4. Calls `noteService.setCover(id, { imageUrl, thumbnailUrl, pendingImageKey }, callerContextOf(request))`.
  5. If the result is refused (`refused(response, result)`), returns without further action. Otherwise it calls `claimUpload(request)` and sends `successResponse(response, result.data, 200)`.
  6. Maps any thrown error to a response with `catchAs(response, 'putNoteCover')`.

## Relationships
- **`src/infrastructure/http/controller.ts`**: provides `namedHandler`, `catchAs` and `refused`, which wrap the handler and handle service refusals and errors.
- **`src/infrastructure/http/ids.ts`**: `requireId` validates the route id.
- **`src/infrastructure/http/request.ts`**: `callerContextOf` builds the caller context passed to the service.
- **`src/infrastructure/http/response.ts`**: `successResponse` and `rejectResponse` send the replies.
- **`src/infrastructure/http/uploads.ts`**: `readUploadedImage` reads the upload state from the request. `claimUpload` marks the upload as kept.
- **`src/infrastructure/i18n/index.ts`**: `t` translates the `notes.cover-missing` message.
- **`src/modules/notes/services/index.ts`**: exports `noteService`, whose `setCover` method performs the actual write.
- **`src/modules/notes/routes.ts`**: the route that mounts this handler, presumably after the upload middleware. The routes file is not shown here.

## Notes
- Upload cleanup is the middleware's job, not this controller's. The upload stays unclaimed unless the write succeeds, and the middleware's close hook deletes an upload whose request ended 4xx/5xx. `claimUpload` is therefore called only on success, and no failure branch deletes anything.
- No `If-Match` header is used. There is no GET on this URL, and a cover upload replaces the file whole.
- The handler always returns a Promise, using `Promise.resolve()` on early exits.
- Further detail is in `docs/understand/image-processing.md#architecture`, which the file header references.
