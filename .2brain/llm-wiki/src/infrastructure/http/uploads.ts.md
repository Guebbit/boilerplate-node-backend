---
source: src/infrastructure/http/uploads.ts
source_sha256: c6a90c20e0de9ba650428d5f11e9048be52c671f6f1f3be4b28e39f5a0d3faff
context_sha256: 5817104a88b28498a4dcfdadb3d1d281bd97c54423fe396aef56addd4545cd88
generated_at: 2026-12-29T06:08:08.138216+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/uploads.ts

## Purpose
Read-side helpers for file uploads. The write side (where files land and how they are named) lives in `middlewares/upload`. This module normalizes what multer and the upload middleware left on the Express request, so write controllers can persist image fields and clean up if the write fails.

## Key elements
- **`getFormFiles(request)`** returns `string[] | undefined`. It returns a one-item array holding the uploaded file's path, or `undefined` if there is no `request.file`. It rebuilds the path from `uploadConfig().NODE_UPLOAD_STAGING_PATH` and `path.basename(request.file.path)`. Only `request.file` is handled, because routes mount a single-file `upload.image()`.
- **`RequestImage`** is the interface a write controller gets back:
  - `imageUrl`: `string | null | undefined`.
  - `thumbnailUrl`.
  - `pendingImageKey`.
  - `deleteUpload()`: removes only what this request's upload created. It never rejects.
- **`readUploadedImage(request)`** resolves the request's image in this order:
  1. **Inline-digested upload** (`storedImageUrls[0]`). It returns the stored url and thumbnail. `deleteUpload` calls `imageStore.remove`.
  2. **Quarantined upload** (`quarantinedImageKeys[0]`). It returns the `NODE_PENDING_IMAGE_URL` and `NODE_PENDING_THUMBNAIL_URL` placeholders plus `pendingImageKey`. `deleteUpload` calls `imageStore.removeQuarantined`.
  3. **No upload.** It returns `imageUrl: null` only if the body's `imageUrl` is literally `null`. Otherwise `imageUrl` is `undefined`, which means "no change". `deleteUpload` resolves `false`.
- **`claimUpload(request)`** sets `request.uploadClaimed = true`, so the upload middleware's close hook (`releaseUnclaimedUpload`) keeps the file.
- **`ImageChanges`** is `RequestImage` without `deleteUpload`.
- **`writeWithUploadedImage(request, changedImageUrl, write)`** calls `write` with the image fields and claims the upload if `result.success` is true. It returns the write's result unchanged.

## Relationships
- `middlewares/upload` is the producer. It sets `storedImageUrls`, `storedThumbnailUrls`, `quarantinedImageKeys` and `uploadClaimed` on the request, and its close hook honours `claimUpload`.
- `adapters/image-store` provides `imageStore.remove` and `imageStore.removeQuarantined` for `deleteUpload`.
- `http/config` provides `uploadConfig()`, which supplies the staging path and the pending image and thumbnail placeholder urls.
- `http/request` provides `bodyRecordOf`, used to read the body's `imageUrl` safely.
- Consumers include the user, account and note-cover controllers: `post-user`, `update-user`, `update-account` and `put-note-cover`. `notes/services/cover` is also a neighbor. The unit tests are in `tests/unit/infrastructure/http/uploads.test.ts`.

## Notes
- An upload always beats a body `imageUrl: null`. In `writeWithUploadedImage`, `changedImageUrl` is used only when `readUploadedImage` returns `imageUrl === undefined`.
- Urls come from what the middleware recorded on the request, not from multer's path. The store constructs them, so no filesystem separator ends up in a persisted value.
- A string `imageUrl` in the body is never trusted or passed on. A client-named path could let one record delete another's file.
- Only index `[0]` is read, since these endpoints accept a single image.
- `getFormFiles` rebuilds the path with `path.join` and `path.basename`, which is written to satisfy CodeQL's taint tracking. The resulting path is the one multer already had.
- Unclaimed uploads are deleted when the request ends with an error, so a write must either succeed through `claimUpload` or leave the upload unclaimed.
