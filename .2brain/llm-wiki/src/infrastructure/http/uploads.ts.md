---
source: src/infrastructure/http/uploads.ts
source_sha256: c6a90c20e0de9ba650428d5f11e9048be52c671f6f1f3be4b28e39f5a0d3faff
context_sha256: 1321506ee7ef9d85c7fb5086ea46a694ee09b3abf9a1cb178c08468123fe1654
generated_at: 2026-12-29T05:19:44.032157+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/uploads.ts

## Purpose
Read-side helpers for file uploads. After the upload middleware (the write side, in `middlewares/upload`) has run multer and recorded what it stored, this module turns the request state into the image fields a write controller persists. It also provides the claim/cleanup protocol that decides whether an upload survives the request.

## Key elements
- **`getFormFiles(request)`** returns `string[] | undefined`. It returns a one-item array with the uploaded file's path, or `undefined` if there is no upload. It only reads `request.file`, because routes use `multer.single()`. The path is rebuilt from `NODE_UPLOAD_STAGING_PATH` plus `path.basename(...)` so CodeQL accepts it.
- **`RequestImage`** is the interface a write controller works with:
  - `imageUrl` is the url to persist: `string | null | undefined`.
  - `thumbnailUrl` is the thumbnail url to persist alongside it.
  - `pendingImageKey` is the quarantine key for a later digest job.
  - `deleteUpload()` removes what this request's upload left behind. It never rejects.
- **`readUploadedImage(request)`** builds a `RequestImage` from `storedImageUrls`, `storedThumbnailUrls`, `quarantinedImageKeys` and `body`. It checks three cases in order:
  1. **Promoted (digested inline).** It uses `storedImageUrls[0]` and the thumbnail. `deleteUpload` calls `imageStore.remove`.
  2. **Quarantined (broker will digest).** It uses the `NODE_PENDING_IMAGE_URL` and `NODE_PENDING_THUMBNAIL_URL` placeholders plus the `pendingImageKey`. `deleteUpload` calls `imageStore.removeQuarantined`.
  3. **No upload.** `imageUrl` is `null` only if the body has a literal `imageUrl: null`. Otherwise it is `undefined`, and `deleteUpload` resolves `false`.
- **`claimUpload(request)`** sets `request.uploadClaimed = true`. This tells the upload middleware's close hook (`releaseUnclaimedUpload`) to keep the upload.
- **`ImageChanges`** is the type `RequestImage` minus `deleteUpload`.
- **`writeWithUploadedImage(request, changedImageUrl, write)`** calls `write` with the merged image fields. It calls `claimUpload` only if the result has `success: true`, and returns the result. `changedImageUrl` is used only when no file was uploaded.

## Relationships
- `middlewares/upload` is the write side. It populates `storedImageUrls`, `storedThumbnailUrls`, `quarantinedImageKeys` and `uploadClaimed`, and its close hook honors `claimUpload`.
- `adapters/image-store` provides `imageStore.remove` and `imageStore.removeQuarantined`, which back `deleteUpload`.
- `http/config` provides `uploadConfig()`, giving the staging path and the pending image and thumbnail placeholder urls.
- `http/request` provides `bodyRecordOf`, which safely reads the body.
- `modules/notes/controllers/put-note-cover.ts` and `modules/notes/services/cover.ts` are the neighbors that handle note-cover uploads. This file is part of the shared upload flow, so they sit in its graph neighborhood.
- `tests/unit/infrastructure/http/uploads.test.ts` is the unit test file.

## Notes
- **Upload wins over body.** An uploaded file takes precedence over a body `imageUrl: null`. `undefined` means "no change" and `null` means "remove".
- **Body url strings are dropped.** A string `imageUrl` from the body is never trusted or passed on. Trusting a client-named path would let one record delete another's file.
- **Stored urls come from the middleware.** Urls are read back from what the middleware recorded, never derived from multer's path. The store constructs them, so no filesystem separator ends up in a persisted value, and the same code works with local paths or CDN urls.
- **Only the first item is read.** Only index `[0]` of each array is read, since endpoints accept a single image.
- **Unclaimed uploads are deleted.** A request that never calls `claimUpload` and ends 4xx/5xx has its upload deleted by the close hook.
- **No-body guard.** `bodyRecordOf` covers the case where Express 5 leaves `request.body` unset when no parser matched the content-type. Every image-accepting controller gets this guard through `readUploadedImage`.
