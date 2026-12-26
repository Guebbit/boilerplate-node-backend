---
source: src/modules/notes/controllers/put-note-cover.ts
source_sha256: a2e8dd95627f127bc9af22ed174a821ef1ac31899f4d916da45d0bd45d1f837e
context_sha256: 9fd64b8e5f9384414e08d25c84b106234eaeb84bbf660e5918bcdd00d8ec73fa
generated_at: 2026-12-25T00:23:30.035981+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/controllers/put-note-cover.ts

## Purpose
Express controller for `PUT /notes/:id/cover`. It reads the image that the upload middleware left on the request and passes it to the note service to replace the note's cover. The file also serves as a template: in any module with an upload, an upload controller does this same job. The header says to delete it if the module has no upload, along with `src/modules/notes/services/cover.ts`, the route and the contract path.

## Key elements
- `putNoteCover`: the exported handler, wrapped with `namedHandler('putNoteCover', ...)`. In order, it:
  1. Validates the `:id` param with `requireId`. A missing or invalid id yields a not-found response using the `notes.not-found` message key, and the handler stops.
  2. Reads `{ imageUrl, thumbnailUrl, pendingImageKey }` with `readUploadedImage(request)`.
  3. Responds 422 with `t('notes.cover-missing')` if `imageUrl` is not a string. A body-only `imageUrl: null` cannot clear a cover through this endpoint.
  4. Calls `noteService.setCover(id, { imageUrl, thumbnailUrl, pendingImageKey }, callerContextOf(request))`.
  5. If `refused(response, result)` is true, returns without further action. Otherwise it calls `claimUpload(request)` and responds 200 with `result.data`.
  6. Maps any thrown error to a response with `catchAs(response, 'putNoteCover')`.

## Relationships
- `src/infrastructure/http/controller.ts`: supplies `namedHandler` (the handler wrapper), `refused` (checks whether the service result was a refusal and has already written the response) and `catchAs` (error handling).
- `src/infrastructure/http/ids.ts`: `requireId` parses and validates the route id.
- `src/infrastructure/http/request.ts`: `callerContextOf` builds the caller context passed to the service.
- `src/infrastructure/http/response.ts`: `successResponse` and `rejectResponse` write the responses.
- `src/infrastructure/http/uploads.ts`: `readUploadedImage` gets the uploaded image data, and `claimUpload` marks the upload as kept.
- `src/infrastructure/i18n/index.ts` (`t`): the translation function for the `notes.cover-missing` message. The file imports `t` from the i18n index, not from `src/infrastructure/i18n/context.ts`.
- `src/modules/notes/services/index.ts` (`noteService`): `setCover` performs the actual cover update.
- `src/modules/notes/routes.ts`: mounts this handler on the `PUT /notes/:id/cover` route. The route registration is not shown in this file.

## Notes
- There is no `If-Match` check. The endpoint has no GET on its URL, and a cover upload replaces the file whole.
- Cleanup of uploads is not done in this file. The upload is unclaimed unless the write succeeds, and the upload middleware's close hook deletes any upload whose request ended 4xx/5xx. The handler only calls `claimUpload` on success.
- The handler returns `Promise.resolve()` on its early-exit paths, so it returns a promise on every path.
- Further background is in `docs/understand/image-processing.md#architecture`.
