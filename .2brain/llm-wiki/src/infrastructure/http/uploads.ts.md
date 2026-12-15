---
source: src/infrastructure/http/uploads.ts
source_sha256: f40a384f642493758c9899b0683254319d1951a78658851b08bd12d62171bb24
context_sha256: 5817104a88b28498a4dcfdadb3d1d281bd97c54423fe396aef56addd4545cd88
generated_at: 2026-12-14T10:46:03.282691+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/uploads.ts

## Purpose
Read-side helpers for file uploads. The upload middleware (`middlewares/upload`) decides where files land and how they are named. This module normalizes what that middleware left on the Express request into the image fields a write controller persists, and handles cleanup/ownership of the upload.

## Key elements
- **`getFormFiles(request)`**: returns `[request.file.path]` or `undefined`. It handles only multer's `single()` mode (`request.files` is never used).
- **`RequestImage`** (interface): `imageUrl`, `thumbnailUrl`, `pendingImageKey`, and `deleteUpload()`, which removes only what this request's upload created and never rejects.
- **`readUploadedImage(request)`**: builds a `RequestImage`. Precedence:
  1. Inline-promoted upload (`storedImageUrls[0]`): uses that URL and `storedThumbnailUrls[0]`. `deleteUpload` removes the promoted image via the image store.
  2. Quarantined upload (`quarantinedImageKeys[0]`): uses the `NODE_PENDING_IMAGE_URL` and `NODE_PENDING_THUMBNAIL_URL` placeholders from `uploadConfig()`, plus `pendingImageKey`. `deleteUpload` removes the quarantined file via the image store.
  3. No upload: `imageUrl` is `null` only if the body's `imageUrl` is literally `null` (remove), otherwise `undefined` (no change). `deleteUpload` resolves `false`.
- **`claimUpload(request)`**: sets `request.uploadClaimed = true`, so the middleware's close hook (`releaseUnclaimedUpload`) keeps the file.
- **`ImageChanges`** (type): `RequestImage` without `deleteUpload`.
- **`writeWithUploadedImage(request, changedImageUrl, write)`**: calls `write` with the merged image fields. If the result has `success: true`, it claims the upload. It returns the write's result. `changedImageUrl` is used only when no file was uploaded.

## Relationships
- `middlewares/upload`: the write side. It populates `storedImageUrls`, `storedThumbnailUrls`, `quarantinedImageKeys` and `file`, and reads `uploadClaimed` in its close hook.
- `adapters/image-store`: its `imageStore` backs `deleteUpload`, removing promoted or quarantined files.
- `http/config`: `uploadConfig()` supplies the pending image and thumbnail placeholder URLs.
- `http/request`: `bodyRecordOf` reads the body safely.
- Controllers `update-account`, `put-note-cover`, `post-user` and `update-user`, and the notes `cover` service, are the image-accepting consumers.
- `tests/unit/infrastructure/http/uploads.test.ts`: unit tests for this module.

## Notes
- URLs come from what the store recorded on the request, never from multer's path. This keeps filesystem separators out of persisted values and works for both local and CDN stores.
- An upload beats a body `imageUrl: null`. A non-null body `imageUrl` is dropped rather than trusted, so a client cannot name another record's file for deletion.
- Only the first element of each stored array is used, because these endpoints take a single image.
- In `readUploadedImage`, the guard for a missing body (express 5 leaves `request.body` unset when no parser matches) lives in the shared `bodyRecordOf` call, so it covers every controller.
- A request that never calls `claimUpload` and ends in an error has its upload deleted by the middleware's close hook. `writeWithUploadedImage` claims it only when `result.success` is true.
