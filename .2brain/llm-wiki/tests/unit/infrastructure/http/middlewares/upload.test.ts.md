---
source: tests/unit/infrastructure/http/middlewares/upload.test.ts
generated_at: 2026-12-14T13:50:43.558233+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/upload.test.ts

## Purpose
Unit tests for the upload middleware module (`@infrastructure/http/middlewares/upload`). That module's callbacks make up the repo's upload security: a field whitelist, server-generated filenames, a declared-type filter, and a content check on the staged bytes. The tests assert the guarantees a reviewer would want kept, not the current implementation lines. They only became possible once the callbacks were exported.

## Key elements
- **Helpers**
  - `fileOf` builds a stub `Express.Multer.File`. The default is field `imageUpload`, an original name of `holiday.png`, and `image/png`. Each case overrides only the fields it tests.
  - `request` is a bare `Request` stub.
  - `filtered` and `accepted` run `fileFilter` and report the callback outcome and whether the file was accepted.
  - `capture` and `captureAsync` turn `(error, value)` callbacks into return values or promises.
  - `requestWithFile` builds a request carrying `file: { path, mimetype }` and a `requestId`.
  - `runMiddleware` runs `validateUploadedImages` and resolves when it calls `next` or answers through the response stub's `json` method.
- **`maxUploadBytes`**
  - It reads `NODE_MAX_UPLOAD_BYTES` at call time, not at import.
  - A blank value falls back to the default of 5 MiB.
  - `not-a-number`, `5mb`, `0` and `-1` throw an error that mentions the variable name.
- **`resolveUploadDestination`**
  - A known field is staged in `NODE_UPLOAD_STAGING_PATH`, and the directory is created if it is missing.
  - The default `uploadStagingPath()` must not fall inside the served public directory (`NODE_PUBLIC_PATH`, or `public` if unset).
  - Unknown fields (`pdfUpload`, `avatar`, an empty string, `../../etc`) produce an error and an empty value.
- **`resolveUploadFilename`**
  - Names are random 32-hex-character names ending in `.png`. Traversal paths, absolute paths and null bytes in the original name are discarded.
  - 50 generated names are all unique.
  - An unrecognised mimetype gets the `.bin` extension.
- **`fileFilter`**
  - It accepts `image/png`, `image/jpeg` and `image/jpg`.
  - It rejects PDF, HTML, SVG and octet-stream.
  - A rejection is an `Error` passed to the callback with `accept` undefined, not a silent drop.
- **`validateUploadedImages`**
  - The visible part of the file sets up its mocks and the `runMiddleware` harness.
  - Per the comments, it rejects bytes that are not a recognised image, and bytes that are an image of a different type than declared.
  - It deletes rejected files.

## Relationships
- **`src/infrastructure/http/middlewares/upload.ts`** is the module under test. It supplies `fileFilter`, `maxUploadBytes`, `resolveUploadDestination`, `resolveUploadFilename`, `uploadStagingPath` and `validateUploadedImages`.
- **`src/infrastructure/config/store.ts`** provides `currentEnvironment()`. The test uses it to read `NODE_PUBLIC_PATH`.
- **`tests/support/environment.ts`** provides `setEnvironment`, which sets env values such as `NODE_MAX_UPLOAD_BYTES` and `NODE_UPLOAD_STAGING_PATH` per test.
- **`tests/support/stub.ts`** provides `asStub`, used for the request, file and callback stubs.
- **`tests/support/express.ts`** provides `makeResponseStub`, the response stub for the middleware tests.
- **`src/infrastructure/adapters/logger.ts`** is replaced with a mock whose `logger` has no-op `info`, `warn`, `error` and `debug`.
- The `image-signatures` adapter (`identifyImageFile`) and the `filesystem` adapter (`deleteFile`) are also mocked. The actual module exports are spread in, and only those two functions are replaced.

## Notes
- The destination tests use a staging path that does not exist yet, because multer will not create its destination and the resolver has to. Each test's temp directory is removed in `afterEach`.
- A comment says rejected file types are answered as 415 by the upload chain, and that this is covered in an integration test, not here.
- `maxUploadBytes` is evaluated lazily because multer freezes its `limits` when the instance is constructed.
