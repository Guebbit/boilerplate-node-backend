---
source: src/infrastructure/http/uploads.ts
source_sha256: f40a384f642493758c9899b0683254319d1951a78658851b08bd12d62171bb24
context_sha256: 1321506ee7ef9d85c7fb5086ea46a694ee09b3abf9a1cb178c08468123fe1654
generated_at: 2026-12-14T07:54:53.647381+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/uploads.ts

## Purpose
Read-side helpers for file uploads. After the upload middleware (the write side, in `src/infrastructure/http/middlewares/upload.ts`) has run, this module normalizes what is on the request into the image fields a write controller needs. It also provides the undo for those fields and handles claiming an upload so it isn't cleaned up.

## Key elements
- **`getFormFiles(request)`**: returns `[request.file.path]`, or `undefined` if there is no file. It only handles multer's `single()` mode, not `request.files`.
- **`RequestImage`** (interface): `imageUrl`, `thumbnailUrl`, `pendingImageKey`, and `deleteUpload()`, which never rejects and only removes files this request created.
- **`readUploadedImage(request)`**: builds a `RequestImage` with this precedence:
  1. An inline-promoted upload (`storedImageUrls[0]`) gives the stored image and thumbnail URLs, with `deleteUpload` calling `imageStore.remove`.
  2. A quarantined upload (`quarantinedImageKeys[0]`) gives the pending image and thumbnail placeholder URLs from `uploadConfig()` plus `pendingImageKey`, with `deleteUpload` calling `imageStore.removeQuarantined`.
  3. Otherwise only a literal body `imageUrl: null` is honoured (remove). Anything else becomes `undefined`, and `deleteUpload` resolves `false`.
- **`claimUpload(request)`**: sets `request.uploadClaimed = true`, so the middleware's close hook (`releaseUnclaimedUpload`) keeps the upload.
- **`ImageChanges`** (type): `RequestImage` without `deleteUpload`.
- **`writeWithUploadedImage(request, changedImageUrl, write)`**: calls `write` with the image fields. It uses `changedImageUrl` only when `readUploadedImage` returns an `undefined` `imageUrl`. If the result has `success: true`, it calls `claimUpload`. It returns the write's result.

## Relationships
- **`src/infrastructure/adapters/image-store.ts`**: its `imageStore` export (`remove` and `removeQuarantined`) backs `deleteUpload`.
- **`src/infrastructure/http/config.ts`**: `uploadConfig()` supplies `NODE_PENDING_IMAGE_URL` and `NODE_PENDING_THUMBNAIL_URL`.
- **`src/infrastructure/http/request.ts`**: `bodyRecordOf` reads the body safely when it is unset.
- **`src/infrastructure/http/middlewares/upload.ts`**: the write side. It populates `storedImageUrls`, `storedThumbnailUrls`, `quarantinedImageKeys` and `uploadClaimed`, and its close hook deletes unclaimed uploads.
- **`src/modules/notes/controllers/put-note-cover.ts`** and **`src/modules/notes/services/cover.ts`**: part of the notes-cover flow that this file's helpers serve. This page doesn't show how they call it.
- **`tests/unit/infrastructure/http/uploads.test.ts`**: unit tests for this module.

## Notes
- URLs are read back from what the middleware recorded, never derived from multer's file path. The store constructs them, so no filesystem separator ends up in a persisted value and a local path or CDN URL both work.
- An upload always wins over a body `imageUrl: null`.
- Only the first entry of each recorded array is used.
- A string `imageUrl` in the body is deliberately dropped. A client-named path could make one record delete another's file.
- A request that ends 4xx/5xx without claiming has its upload deleted by the middleware. `writeWithUploadedImage` claims only when `result.success` is true.
- A pending (quarantined) image persists `pendingImageKey` so the later digest job can find the record.
