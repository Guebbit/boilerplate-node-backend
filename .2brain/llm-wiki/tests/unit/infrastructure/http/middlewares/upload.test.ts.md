---
source: tests/unit/infrastructure/http/middlewares/upload.test.ts
source_sha256: 0ae63c0f0cbb3f5d9ca63a4528d7c44e555b8ea36e8c63892e77d6cb865480ff
context_sha256: e377b4bf60ab840cb37da1ac9fd85d5e1328b2e1284e4ad68651f4e3da70e82a
generated_at: 2026-12-19T06:36:28.092512+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/upload.test.ts

## Purpose
Unit tests for the upload middleware's security callbacks in `src/infrastructure/http/middlewares/upload.ts`. These are the field whitelist, the server-generated filename, the type filter, the size cap and the post-upload content check. The callbacks were exported so they could be tested directly, because multer's storage engine otherwise keeps them private. The tests assert the guarantees a reviewer would want, not the current implementation lines.

## Key elements
- **Helpers**
  - `fileOf` builds an `Express.Multer.File` stub that defaults to field `imageUpload`, a `.png` original name and type `image/png`.
  - `request` is a bare `Request` stub.
  - `filtered` and `accepted` run `fileFilter` and report its callback outcome.
  - `capture` and `captureAsync` turn `(error, value)` callbacks into return values or promises.
- **`maxUploadBytes`**
  - It reads `NODE_MAX_UPLOAD_BYTES` at call time, not at import.
  - A blank value gives the default of 5 MiB.
  - Non-numeric, `5mb`, `0` and negative values throw an error that names the variable.
- **`resolveUploadDestination`**
  - It uses a temp directory that does not exist yet, and expects the resolver to create it.
  - A known field resolves to `NODE_UPLOAD_STAGING_PATH`.
  - `uploadStagingPath()` must never fall inside the served public directory.
  - Unknown fields (`pdfUpload`, `avatar`, empty, `../../etc`) produce an error and an empty value.
- **`resolveUploadFilename`**
  - The name matches `/^[\da-f]{32}\.png$/`, whatever `originalname` is (traversal, absolute path, null byte or ordinary).
  - Fifty generated names are all distinct.
  - An unrecognised mimetype falls back to the `.bin` extension.
- **`fileFilter`**
  - It accepts `image/png`, `image/jpeg` and `image/jpg`.
  - It rejects PDF, HTML, SVG and octet-stream.
  - A rejected file passes an `Error` to the callback, with `accept` undefined, rather than being silently dropped.
- **`validateUploadedImages`**
  - The visible part sets up the mocks for the content check.
  - `mockIdentifyImageFile` and `mockDeleteFile` replace `identifyImageFile` and `deleteFile`.
  - `requestWithFile` builds a `multer.single()`-style request.
  - `runMiddleware` resolves when the middleware calls `next` or answers through the response stub's `json` method.
  - The header comment says the middleware rejects non-images and images whose bytes do not match the declared type, and that it deletes rejected files.

## Relationships
- **`src/infrastructure/http/middlewares/upload.ts`**: the module under test. It supplies `fileFilter`, `maxUploadBytes`, `resolveUploadDestination`, `resolveUploadFilename`, `uploadStagingPath` and `validateUploadedImages`.
- **`src/infrastructure/config/store.ts`**: `currentEnvironment()` supplies `NODE_PUBLIC_PATH` for the public-directory check.
- **`tests/support/environment.ts`**: `setEnvironment` sets `NODE_MAX_UPLOAD_BYTES` and `NODE_UPLOAD_STAGING_PATH` per case.
- **`tests/support/stub.ts`**: `asStub` builds the typed stubs.
- **`tests/support/express.ts`**: `makeResponseStub` provides the response double for the middleware tests.
- **`src/infrastructure/adapters/logger.ts`**: mocked so the logger's `info`, `warn`, `error` and `debug` are no-op mocks.
- **`@infrastructure/adapters/image-signatures` and `@infrastructure/adapters/filesystem`**: partially mocked. They keep their real exports, except `identifyImageFile` and `deleteFile`.

## Notes
- The filesystem-touching tests use a `mkdtemp` directory under the OS temp dir. `afterEach` removes it.
- The `fileFilter` tests note that the 415 response for a rejected type is produced by the upload chain and covered in an integration test, not here.
- The destination callback is async because it waits on a `mkdir`, so those tests use `captureAsync`. The filename and field-whitelist tests use the synchronous `capture`.
