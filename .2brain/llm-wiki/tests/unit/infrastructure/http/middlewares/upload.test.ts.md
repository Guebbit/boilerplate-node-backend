---
source: tests/unit/infrastructure/http/middlewares/upload.test.ts
source_sha256: 0ae63c0f0cbb3f5d9ca63a4528d7c44e555b8ea36e8c63892e77d6cb865480ff
context_sha256: e377b4bf60ab840cb37da1ac9fd85d5e1328b2e1284e4ad68651f4e3da70e82a
generated_at: 2026-12-14T09:07:36.157123+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/upload.test.ts

## Purpose
Unit tests for the upload middleware's security callbacks in `@infrastructure/http/middlewares/upload`: the field whitelist, server-generated filenames, the MIME type filter, the size cap, the private staging directory, and the post-upload content check (`validateUploadedImages`). The tests assert guarantees a reviewer would want kept, not the current implementation lines. The callbacks were exported specifically so they could be tested.

## Key elements
- **Test helpers**
  - `fileOf(overrides)` builds a stub `Express.Multer.File`. It defaults to field `imageUpload`, an original name of a `.png` file and type `image/png`.
  - `request` is a bare `Request` stub.
  - `filtered(file)` runs `fileFilter` and returns the `{ error, accept }` it passed to multer's callback.
  - `accepted(file)` returns true only when the error is null and accept is true.
  - `capture` and `captureAsync` collect the `(error, value)` result of callback-style functions. The async version is needed because the destination resolver waits on a `mkdir`.
- **`maxUploadBytes`**
  - It is read at call time, not at import.
  - A blank value gives the default of 5 MiB.
  - `not-a-number`, `5mb`, `0` and `-1` throw an error mentioning `NODE_MAX_UPLOAD_BYTES`.
- **`resolveUploadDestination`**
  - It uses a temp directory that does not yet exist and checks that the resolver creates it.
  - With `NODE_UPLOAD_STAGING_PATH` unset, `uploadStagingPath()` must not fall inside the served public directory (`NODE_PUBLIC_PATH`, defaulting to `public`).
  - Unknown fields such as `pdfUpload`, `avatar`, an empty string and `../../etc` produce an error and an empty value.
- **`resolveUploadFilename`**
  - Names match `/^[\da-f]{32}\.png$/`, whatever the client-supplied `originalname` is (traversal, absolute path, null byte, ordinary name).
  - 50 generated names are all distinct.
  - An unrecognised MIME type such as `text/html` falls back to the extension `.bin`.
- **`fileFilter`**
  - It accepts `image/png`, `image/jpeg` and `image/jpg`.
  - It rejects `application/pdf`, `text/html`, `image/svg+xml` and `application/octet-stream`.
  - A rejection is an `Error` with `accept` left undefined, not a silent drop.
- **`validateUploadedImages` setup**
  - The middleware is documented in the comments as the content check that compares the file's bytes against the declared type. Rejected files are deleted.
  - `mockIdentifyImageFile` and `mockDeleteFile` are `jest.fn` stand-ins.
  - `requestWithFile(path, mimetype)` builds a `multer.single()`-shaped request with `request.file` and a `requestId`.
  - `runMiddleware(request)` resolves once the middleware settles, either by calling `next` or by answering through the response stub's JSON method. It returns `{ next, response }`.

## Relationships
- Tests `fileFilter`, `maxUploadBytes`, `resolveUploadDestination`, `resolveUploadFilename`, `uploadStagingPath` and `validateUploadedImages` from `src/infrastructure/http/middlewares/upload.ts`.
- Uses `setEnvironment` from `tests/support/environment.ts` to set `NODE_MAX_UPLOAD_BYTES` and `NODE_UPLOAD_STAGING_PATH`. It reads `currentEnvironment()` from `src/infrastructure/config/store.ts` to get `NODE_PUBLIC_PATH`.
- Uses `asStub` from `tests/support/stub.ts` and `makeResponseStub` from `tests/support/express.ts` to build request and response doubles.
- Replaces `@infrastructure/adapters/logger` (from `src/infrastructure/adapters/logger.ts`) with a mock `logger` exposing `info`, `warn`, `error` and `debug`.
- Also partially mocks `@infrastructure/adapters/image-signatures` (`identifyImageFile`) and `@infrastructure/adapters/filesystem` (`deleteFile`), keeping the rest of each real module.

## Notes
- The tests never use a real multer instance. They call the exported callbacks directly.
- `resolveUploadDestination` tests create a real temp directory under `os.tmpdir()` and remove it in `afterEach`.
- Comments reference an integration test that checks the upload chain answers rejected types with a 415.
- The `validateUploadedImages` cases are not visible in this excerpt; only their setup is.
