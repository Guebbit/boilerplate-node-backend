---
source: tests/unit/infrastructure/http/uploads.test.ts
source_sha256: 44abab4b1506deec16561c66faacbb76b6fb2614e1590648839046d7ccb107a1
context_sha256: c3aeed9b44bc82869d9148381b66fc80395a147258faa1ad6cd44fda81f6660e
generated_at: 2026-12-14T13:52:32.091588+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/uploads.test.ts

## Purpose
Unit tests for the upload helpers in `src/infrastructure/http/uploads.ts`. They check how controllers read back what the upload middleware recorded on the request. They also check which image-store "door" is used to undo an upload, and when an upload is claimed by a successful write. The image store is mocked, so no test touches a disk.

## Key elements
- **`uploaded(path)` / `requestWith(parts)`**: stub builders. `requestWith` is a partial `Request` stub whose `body` defaults to `{}`.
- **`withUpload(parts)`**: extends `requestWith` with `storedThumbnailUrls: undefined`.
- **`promoted()`**: a request with a promoted upload (`storedImageUrls` holding one stored url) and `uploadClaimed: false`.
- **`jest.mock` of `image-store`**: replaces `imageStore` with `{ remove, removeQuarantined }` mocks. `store = jest.mocked(imageStore)`.
- **`describe('getFormFiles')`**:
  - Wraps `request.file` in an array, using its `path`.
  - Returns `undefined` when nothing was uploaded.
- **`describe('readUploadedImage')`** (basic cases):
  - Returns the first entry of `storedImageUrls` as `imageUrl`.
  - Leaves absolute URLs unchanged.
  - Ignores extra URLs.
  - Returns `undefined` when nothing was uploaded.
  - Does not fall back to a staged `request.file` path.
- **`describe('readUploadedImage — the pending and promoted paths')`**:
  - **Pending upload** (`quarantinedImageKeys`):
    - Returns the placeholder `imageUrl` and `thumbnailUrl` from `uploadConfig()` (`NODE_PENDING_IMAGE_URL` and `NODE_PENDING_THUMBNAIL_URL`).
    - Sets `pendingImageKey`.
    - `deleteUpload()` calls only `removeQuarantined(key)`.
  - **Promoted upload** (`storedImageUrls` and `storedThumbnailUrls`):
    - Returns the stored image and thumbnail URLs.
    - `pendingImageKey` is `undefined`.
    - `deleteUpload()` calls only `remove(url)`.
  - **Body `imageUrl`**:
    - A string is dropped, and its `deleteUpload()` resolves `false` and touches no store.
    - `null` is preserved (the caller removing the image).
    - An upload beats both a string and `null`. The undo targets the upload, never the body value.
    - A missing body does not throw.
- **`describe('writeWithUploadedImage')`**:
  - A successful write is passed through, and `request.uploadClaimed` becomes `true`.
  - A refused result (`success: false`) is returned unchanged (same reference), and the request stays unclaimed.
  - A thrown error is re-thrown unchanged, and the request stays unclaimed.
  - With no upload, the second argument (the PUT fill, `null`) is passed to the write as `imageUrl`.
  - A promoted or pending upload beats the `null` fill (`it.each`).

## Relationships
- **`src/infrastructure/http/uploads.ts`**: the module under test (`getFormFiles`, `readUploadedImage`, `writeWithUploadedImage`).
- **`src/infrastructure/adapters/image-store.ts`**: `imageStore` is mocked. Tests assert on `remove` and `removeQuarantined` calls.
- **`src/infrastructure/http/config.ts`**: `uploadConfig()` supplies the expected placeholder URLs.
- **`tests/support/stub.ts`**: `asStub` (imported as `@tests/stub`) builds the typed partial `Request` and multer file stub objects.

## Notes
- The tests treat `request.storedImageUrls`, `storedThumbnailUrls`, `quarantinedImageKeys` and `uploadClaimed` as the upload middleware's record. The helpers never derive URLs from multer paths.
- The security intent is explicit in the test names. A client-supplied body `imageUrl` string can never become the stored value or the deletion target, and a staged filesystem path must never be persisted.
- `readUploadedImage` returns `undefined` for no upload, not an empty string. An empty string would read as an image and would trigger cleanup.
- The file header comment says `upload.image()` populates only `request.file`. The `getFormFiles` tests cover only that single-file shape.
