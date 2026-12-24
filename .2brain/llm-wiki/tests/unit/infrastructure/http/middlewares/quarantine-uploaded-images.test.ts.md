---
source: tests/unit/infrastructure/http/middlewares/quarantine-uploaded-images.test.ts
source_sha256: 9383c2976afd9614b959c6686473895bcd1aec4f2418dff860909a9ea629c904
context_sha256: 28f2968787412ca56bdb4b9a9f463497d240e617762b3f8657cfc7a5dd922db8
generated_at: 2026-12-24T04:35:53.020442+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/quarantine-uploaded-images.test.ts

## Purpose
Unit tests for the `quarantineUploadedImages` middleware. The middleware sits between multer writing a staged file and the API holding an image. It quarantines the upload. Whenever the queue state isn't `ready`, it also digests the image inline. The tests cover each failure mode. The image store, filesystem, queue and digest pipeline are mocked, because the tests check how the middleware handles them, not where bytes land or how images are re-encoded.

## Key elements
- **Module mocks**: `jest.mock` replaces `@infrastructure/adapters/image-store` (`quarantine`, `removeQuarantined`, `remove`), `.../filesystem` (`deleteFile`, `moveFile`), `.../queue` (`queueState`, `publishToQueue`) and `.../image.worker` (`digestQuarantinedImage`). Handles to them are fetched with `jest.requireMock`.
- **`uploaded(path)`**: builds a stub uploaded-file object (typed as `Express.Multer.File`) using `asStub`.
- **`fakeResponse(statusCode)`**: an `EventEmitter` with a `statusCode`. It stands in for Node's response so tests can `emit('close')`.
- **`run(request, response)`**: calls the middleware and resolves with whatever it passed to `next`. Tests assert `toBeUndefined()` for success and the error itself (via `toBe` or `toBeInstanceOf(Error)`) for failure.
- **Test groups**:
  - *broker ready* (`queueState` = `ready`):
    - A single upload is quarantined and its key is recorded in `request.quarantinedImageKeys`. No digest runs.
    - A request with no file passes straight through.
    - A store rejection passes the error to `next` and deletes the staged file with `deleteFile`.
    - The error still reaches `next` when that cleanup also rejects.
  - *no broker ready* (`disabled`, `unavailable`, `connecting`):
    - The digest runs inline, and `request.storedImageUrls` and `storedThumbnailUrls` are set. No `quarantinedImageKeys` are recorded.
    - `digestQuarantinedImage` is called with the key and its stem. For `a.b.png` the stem is `a.b`, so only the final extension is stripped.
    - A digest rejection calls `removeQuarantined` and fails the request.
  - *unclaimed upload at close*:
    - With status 400, 422 or 500, the response `close` event deletes a pending upload through `removeQuarantined`.
    - An inline-digested upload is deleted through `imageStore.remove(imageUrl)` when the response closes with 409.
    - A 201 response keeps the upload.
    - A request with `uploadClaimed = true` keeps the upload even on a 500.

## Relationships
- **`src/infrastructure/http/middlewares/upload.ts`**: the module under test. The file imports `quarantineUploadedImages` from it.
- **`tests/support/stub.ts`**: provides `asStub` (imported as `@tests/stub`), which the file uses to build the partial uploaded-file objects.

## Notes
- The inline digest passes the key's stem as the owner. The test comments say `image-store.ts#promote` appends the digested mime's extension, so passing the whole key would double the extension (`<hex>.png-<hash>.png`). One test is regression coverage for this.
- `unavailable` and `connecting` are handled like `disabled`. The comments say handing out a pending key in those states would answer before the file exists, which risks a later deletion.
- A cleanup rejection must still reach `next()`. Otherwise the request would hang instead of returning a 500.
- The `close` hook is what lets controllers refuse a request without cleaning up the upload themselves. Setting `request.uploadClaimed` opts out of that cleanup.
