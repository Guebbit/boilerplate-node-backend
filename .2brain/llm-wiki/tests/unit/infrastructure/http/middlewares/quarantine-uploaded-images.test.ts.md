---
source: tests/unit/infrastructure/http/middlewares/quarantine-uploaded-images.test.ts
generated_at: 2026-12-14T13:48:36.610205+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/quarantine-uploaded-images.test.ts

## Purpose
Unit tests for the `quarantineUploadedImages` middleware. The middleware sits between multer writing a staged file and the API holding an image. It turns the staged upload into a quarantined one. Whenever the queue isn't `ready`, it also digests the image inline. The tests cover each failure mode. The image store, filesystem, queue and digest pipeline are all mocked, so the tests check how the middleware handles them, not where bytes land or how images are re-encoded.

## Key elements
- **Module mocks**: `image-store` (`quarantine`, `removeQuarantined`, `remove`), `filesystem` (`deleteFile`, `moveFile`), `queue` (`queueState`, `publishToQueue`) and `image.worker` (`digestQuarantinedImage`). The tests get handles to them through `jest.requireMock`.
- **`uploaded(path)`**: builds a stub `Express.Multer.File` with `asStub`.
- **`fakeResponse(statusCode)`**: an `EventEmitter` with a `statusCode`. Tests can emit `close` on it to simulate Node's `ServerResponse`.
- **`run(request, response?)`**: calls the middleware and resolves with whatever it passes to `next`. A resolved `undefined` means success, and an `Error` means failure.
- **Broker ready** (`queueState` = `ready`):
  - A single upload is quarantined and its key is recorded in `request.quarantinedImageKeys`. No digest runs.
  - A request with no file passes straight through.
  - If the store rejects, `next` receives the error and the staged file is deleted with `deleteFile`.
  - `next` is still reached if that cleanup also rejects.
- **No broker ready** (`disabled`, plus `unavailable` and `connecting` via `it.each`):
  - The upload is digested inline with `digestQuarantinedImage(key, stem)`. Here the stem is the key without its final extension.
  - `request.storedImageUrls` and `request.storedThumbnailUrls` are set, and `quarantinedImageKeys` is left unset.
  - A key with dots in its stem (for example `a.b.png`, a test fixture value rather than a repository file) yields the stem `a.b`.
  - If the digest rejects, `next` receives the error and `removeQuarantined` is called.
- **Unclaimed upload at close**:
  - When the response emits `close` with status 400, 422, 500 or 409, a pending upload is removed with `removeQuarantined`. An inline-digested upload is removed by its promoted URL with `remove`.
  - A 201 response leaves the upload in place.
  - If `request.uploadClaimed = true`, the upload is kept even when the status is 500.

## Relationships
- Tests `quarantineUploadedImages` from `src/infrastructure/http/middlewares/upload.ts`. This is the only module under test. Everything it depends on is replaced with mocks.
- Imports `asStub` from `tests/support/stub.ts` (via the `@tests/stub` alias) to build the partial multer file stub.

## Notes
- The inline-digest stem is passed rather than the whole key because the comments say `image-store.ts#promote` appends the digested mime's own extension. Passing the full key would double it, for example `<hex>.png-<hash>.png`. One test is a regression test for this.
- The comments say the middleware's outer chain needs its own `.catch()`. Without it, a rejecting cleanup would leave the request hanging instead of reaching `next()`.
- The `close` hook is what lets controllers refuse a request without cleaning up the upload themselves.
- In the "unclaimed upload at close" block, `beforeEach` does not set `queueState`. Each test sets it itself.
