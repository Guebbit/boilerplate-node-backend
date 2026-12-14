---
source: tests/unit/infrastructure/http/middlewares/quarantine-uploaded-images.test.ts
generated_at: 2026-12-14T09:05:54.208918+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/quarantine-uploaded-images.test.ts

## Purpose
Unit tests for the `quarantineUploadedImages` Express middleware in `upload.ts`. The middleware turns a multer-staged upload into a quarantined one. Whenever the queue isn't `ready`, it also digests the image inline. The tests assert each failure mode. The image store, filesystem, queue and digest pipeline are all mocked, because the subject under test is the middleware's handling of them.

## Key elements
- **Module mocks**: `jest.mock` replaces `image-store` (`quarantine`, `removeQuarantined`, `remove`), `filesystem` (`deleteFile`, `moveFile`), `queue` (`queueState`, `publishToQueue`) and `image.worker` (`digestQuarantinedImage`). The mocks are retrieved with `jest.requireMock`.
- **`uploaded(path)`**: builds a stub `Express.Multer.File` via `asStub`.
- **`fakeResponse(statusCode)`**: an `EventEmitter` with a `statusCode`, so tests can `emit('close')` the way Node's response does.
- **`run(request, response)`**: calls the middleware and resolves with whatever was passed to `next`. Tests assert that this is nothing (`toBeUndefined`) on success or the error on failure.
- **Test groups**:
  - *Broker ready* (`queueState` = `ready`):
    - A single upload is quarantined, and its key is recorded in `request.quarantinedImageKeys`.
    - A request with no file passes straight through.
    - A store rejection fails the request and deletes the staged file with `deleteFile`.
    - `next()` is still reached if that cleanup itself rejects.
  - *No broker ready* (`disabled`, `unavailable`, `connecting`):
    - The image is digested inline with `digestQuarantinedImage(key, stem)`.
    - `storedImageUrls` and `storedThumbnailUrls` are set, and `quarantinedImageKeys` is left unset.
    - Only the final extension is stripped from keys with dots in the stem (a multi-dot key such as `a.b.png` yields the stem `a.b`).
    - A digest rejection calls `removeQuarantined` and fails the request.
  - *Unclaimed upload at close*:
    - On a close with status 400, 422 or 500, a pending upload is removed with `removeQuarantined`.
    - An inline-digested upload is removed by its promoted URL with `remove`.
    - A 201 response keeps the upload.
    - A request with `uploadClaimed = true` keeps the upload even on a 500.

## Relationships
- Imports and exercises `quarantineUploadedImages` from `src/infrastructure/http/middlewares/upload.ts`. The tests read and write the request fields `quarantinedImageKeys`, `storedImageUrls`, `storedThumbnailUrls` and `uploadClaimed`.
- Uses `asStub` from `tests/support/stub.ts` (imported as `@tests/stub`) to build the typed file stub.
- All adapter modules the middleware depends on are mocked, so no real I/O occurs.

## Notes
- The inline-digest owner argument is the key's stem, not the whole key. Passing the whole key would double the extension, because `image-store.ts#promote` appends one. The multi-dot test is regression coverage for this.
- A broker that is configured but unreachable or still connecting is routed like no broker. Handing it a pending key would answer the request before the file exists.
- The `close` hook means controllers can refuse a request without remembering to clean up the upload.
- `deleteFile` is mocked to resolve `true` by default. The cleanup-rejection test overrides it once with `mockRejectedValueOnce`.
