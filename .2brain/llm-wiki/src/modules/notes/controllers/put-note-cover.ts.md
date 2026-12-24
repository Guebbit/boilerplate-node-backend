---
source: src/modules/notes/controllers/put-note-cover.ts
source_sha256: a2e8dd95627f127bc9af22ed174a821ef1ac31899f4d916da45d0bd45d1f837e
context_sha256: 9fd64b8e5f9384414e08d25c84b106234eaeb84bbf660e5918bcdd00d8ec73fa
generated_at: 2026-12-24T04:26:37.667108+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/controllers/put-note-cover.ts

## Purpose
Express controller for `PUT /notes/:id/cover`. It takes the image that the upload middleware left on the request and passes it to the note service to replace the note's cover. It is the module's example of an upload controller, and the file header says to delete it if the module has no upload.

## Key elements
- **`putNoteCover`**: the exported handler, built with `namedHandler('putNoteCover', ...)`. Its steps are:
  1. `requireId(request, response, { notFound: 'notes.not-found' })` gets the id. If it returns nothing, the handler stops. The code doesn't show what `requireId` writes to the response in that case.
  2. `readUploadedImage(request)` reads `imageUrl`, `thumbnailUrl` and `pendingImageKey`.
  3. If `imageUrl` isn't a string, it rejects with 422 and a translated "cover missing" message.
  4. It calls the note service's `setCover` with the id, the image data and `callerContextOf(request)`.
  5. If `refused(response, result)` is true, it returns. Otherwise it calls `claimUpload(request)` and sends `successResponse(response, result.data, 200)`.
  6. A rejected promise goes to `catchAs(response, 'putNoteCover')`.

## Relationships
- `src/infrastructure/http/controller.ts`: supplies `namedHandler`, `refused` and `catchAs`, which wrap the handler and handle service refusals and errors.
- `src/infrastructure/http/ids.ts`: `requireId` validates the `:id` param and is given the not-found message key.
- `src/infrastructure/http/request.ts`: `callerContextOf` builds the caller context passed to the service.
- `src/infrastructure/http/response.ts`: `rejectResponse` sends the 422, and `successResponse` sends the 200.
- `src/infrastructure/http/uploads.ts`: `readUploadedImage` reads the upload data, and `claimUpload` marks the upload as kept.
- `src/infrastructure/i18n/index.ts`: supplies `t`, which translates the cover-missing message. `src/infrastructure/i18n/context.ts` has no direct use in this file.
- `src/modules/notes/services/index.ts`: exports `noteService`, whose `setCover` does the actual cover update.
- `src/modules/notes/routes.ts`: this is the neighbor that would mount the handler. The file's own code doesn't show the wiring.

## Notes
- There is no `If-Match` check. The comment says the URL has no GET, and an upload replaces the file whole.
- A missing file gives 422. A body-only `imageUrl: null` can't clear a cover through this endpoint.
- `claimUpload` is called only after a successful write. If the request ends 4xx/5xx, the upload middleware's close hook deletes the upload, so no branch here cleans up.
- The handler returns `Promise.resolve()` on its early exits so every path returns a promise.
- The header refers to `src/modules/notes/services/cover.ts`, the route and the contract path as things to delete along with this file. It also points to `docs/understand/image-processing.md#architecture`.
