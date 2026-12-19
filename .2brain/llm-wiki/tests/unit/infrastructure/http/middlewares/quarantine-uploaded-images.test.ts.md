---
source: tests/unit/infrastructure/http/middlewares/quarantine-uploaded-images.test.ts
generated_at: 2026-12-19T04:47:01.795913+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/quarantine-uploaded-images.test.ts

## Purpose
Unit tests for `quarantineUploadedImages`, the Express middleware that sits between multer writing a staged file and the API having an image. The middleware moves the upload into quarantine. When the queue isn't `ready`, it also digests the image inline. The tests cover each failure mode. The image store, filesystem, queue and digest pipeline are all mocked, because the tests check how the middleware handles them, not where bytes land or how images are re-encoded.

## Key elements
- **Module mocks**: `@infrastructure/adapters/image-store` (`quarantine`, `removeQuarantined`, `remove`), `.../filesystem` (`deleteFile`, `moveFile`), `.../queue` (`queueState`, `publishToQueue`) and `.../image.worker` (`digestQuarantinedImage`). They are retrieved with `jest.requireMock`.
- **`uploaded(path)`**: builds a stub `Express.Multer.File` using `asStub`.
- **`fakeResponse(statusCode)`**: an `EventEmitter` with a `statusCode`, standing in for Node's response so tests can emit `close`.
- **`run(request, response)`**: calls the middleware and resolves with whatever it passes to `next` (nothing on success, the error on failure).
- **Test groups**:
  - *Broker ready*:
    - A single upload is quarantined and its key is recorded in `request.quarantinedImageKeys`, with no inline digest.
    - A request with no file passes straight through.
    - A rejected quarantine fails the request and deletes the staged file.
    - `next()` is still reached if that cleanup also rejects.
  - *No broker ready*:
    - The queue state `disabled` makes the middleware digest inline and record `storedImageUrls` and `storedThumbnailUrls`, with no `quarantinedImageKeys`.
    - `unavailable` and `connecting` behave the same way.
    - The digest is called with the key's stem, stripping only the final extension (a key with dots in its stem, such as `a.b.png`, becomes `a.b`).
    - If the digest rejects, the quarantined file is removed and the error is passed to `next`.
  - *Unclaimed upload at close*:
    - On a 400, 422 or 500 close, a pending upload is removed with `removeQuarantined`.
    - A 409 close removes an inline-digested upload via `imageStore.remove` with its promoted URL.
    - Nothing is removed when the response closes with 201.
    - Nothing is removed when `request.uploadClaimed` is true, even on a 500.

## Relationships
- Tests `quarantineUploadedImages` from `src/infrastructure/http/middlewares/upload.ts` through the `@infrastructure/http/middlewares/upload` alias. It also reads and writes the request fields `quarantinedImageKeys`, `storedImageUrls`, `storedThumbnailUrls` and `uploadClaimed`.
- Uses `asStub` from `tests/support/stub.ts` (imported as `@tests/stub`) to build the typed multer file stub.

## Notes
- The stem passed to the digest, rather than the whole key, avoids doubling the extension, because the store's `promote` appends the digested mime's extension. A comment describes this as regression coverage.
- The test titled "still reaches next() when the cleanup itself rejects" guards against a hung request. The cleanup promise chain has no `.catch()` of its own, so the middleware's outer chain has to handle the rejection.
- A comment explains that a failed quarantine fails the request rather than continuing without an image, to avoid creating a product whose picture never existed.
- The `queueState` mock is set in each `describe`'s `beforeEach`. The close-hook tests set it inside each test.
