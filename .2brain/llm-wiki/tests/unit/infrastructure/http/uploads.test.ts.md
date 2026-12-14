---
source: tests/unit/infrastructure/http/uploads.test.ts
source_sha256: 44abab4b1506deec16561c66faacbb76b6fb2614e1590648839046d7ccb107a1
context_sha256: ba0883f062279ef1e632130d3672c62a99f1945baccd8e0d1ace4c97168aa9a0
generated_at: 2026-12-14T09:09:13.997535+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/uploads.test.ts

## Purpose
Unit tests for the upload helpers in `src/infrastructure/http/uploads.ts`: `getFormFiles`, `readUploadedImage` and `writeWithUploadedImage`. They pin down the rule that controllers only see store-recorded URLs. No filesystem path from the upload pipeline ever becomes an `imageUrl`, and a failed request undoes only the upload it owns.

## Key elements
- **`uploaded(path)`**: builds a multer file stub via `asStub`. Only `path` is set.
- **`requestWith(parts)`**: builds a partial `Request` stub with `body` defaulting to `{}`.
- **`withUpload(parts)`**: extends `requestWith` with `storedThumbnailUrls: undefined`.
- **`promoted()`**: a request with a promoted upload (one stored image URL) and `uploadClaimed: false`.
- **`store`**: `jest.mocked(imageStore)`. The module mock exposes only `remove` and `removeQuarantined`.
- **`describe('getFormFiles')`**: a single `request.file` is wrapped in an array of its path. The result is `undefined` when nothing was uploaded.
- **`describe('readUploadedImage')`**:
  - Returns the first entry of `storedImageUrls` as `imageUrl`. Absolute URLs pass through unchanged, extras are ignored, and the result is `undefined` when nothing was uploaded.
  - A staged `request.file` path is never used as a fallback.
- **`describe('readUploadedImage — the pending and promoted paths')`**:
  - A pending upload (`quarantinedImageKeys`) yields the `uploadConfig()` placeholder image and thumbnail URLs plus `pendingImageKey`. Its `deleteUpload()` calls `removeQuarantined(key)` only.
  - A promoted upload yields the stored image and thumbnail URLs with no pending key. Its `deleteUpload()` removes the stored URL only.
  - A body string `imageUrl` is dropped, and its `deleteUpload()` resolves `false` without touching the store.
  - A body `null` is preserved as `imageUrl: null`.
  - An upload beats both a body string and a body `null`, and the undo targets the upload rather than the body URL.
  - A request with no body does not throw.
- **`describe('writeWithUploadedImage')`**:
  - A successful write is passed through, sets `request.uploadClaimed = true`, and receives the image record.
  - A refused result (`success: false`) is returned unchanged and leaves the upload unclaimed.
  - A thrown error rejects with the identical error object and leaves the upload unclaimed.
  - When nothing was uploaded, the write receives the supplied fill value `null` as `imageUrl`.
  - An upload, promoted or pending, beats the `null` fill. This is covered by `it.each`.

## Relationships
- Tests `src/infrastructure/http/uploads.ts`, which provides `getFormFiles`, `readUploadedImage` and `writeWithUploadedImage`.
- Mocks `src/infrastructure/adapters/image-store.ts` (its `imageStore` export) so undo behaviour is asserted by which of its removal methods is called, with no disk access.
- Reads `uploadConfig()` from `src/infrastructure/http/config.ts` for the expected pending placeholder URLs (`NODE_PENDING_IMAGE_URL`, `NODE_PENDING_THUMBNAIL_URL`).
- Uses `asStub` from `tests/support/stub.ts` to build partial request and multer file objects.

## Notes
- The request fields `storedImageUrls`, `storedThumbnailUrls`, `quarantinedImageKeys` and `uploadClaimed` are the upload middleware's record. The tests set them directly instead of running the middleware.
- Unclaimed uploads are left for a "close hook" to clean up, per the `writeWithUploadedImage` test titles. The hook itself is not tested here.
- `undefined` from `readUploadedImage` means "no image supplied". Callers rely on this, so an empty string would be wrong.
