---
source: src/infrastructure/http/middlewares/upload.ts
source_sha256: 6379acc7a155f660486db1e2cfc69df407128c0958484052bdaaaa14366ea68a
context_sha256: 223f22c44adec51a9a94aee6dcdf16b2cd4b02bb44596ed148bbea884c19bf61
generated_at: 2026-12-14T07:53:19.597522+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/upload.ts

## Purpose
Configures multer-based `multipart/form-data` handling for image uploads. It defines where uploads are staged, how stored files are named, which declared MIME types are accepted, and the size and part limits. The result is attached per-route as middleware. Reading back an uploaded image is done by `readUploadedImage` in `../uploads`, not here.

## Key elements
- `uploadStagingPath()` returns `NODE_UPLOAD_STAGING_PATH` from `uploadConfig()`. Uploads are written to this staging directory, not to a public one, until `quarantineUploadedImages` commits them.
- `resolveUploadDestination` is the multer `destination` callback.
  - It rejects any field name other than `imageUpload` with a `MulterError('LIMIT_UNEXPECTED_FILE')`.
  - It creates the staging directory on demand with `mkdir -p`.
  - It is exported so tests can exercise the field whitelist directly.
- `resolveUploadFilename` is the multer `filename` callback. It builds the name from 16 random bytes as hex plus an extension. The extension comes from the declared MIME type (via `normaliseDeclaredImageMime` and `extensionForImage`, falling back to `bin`). The client's `originalname` is never used.
- `fileFilter` is the first gate. It accepts only MIME types in `ACCEPTED_UPLOAD_MIMETYPES`. Otherwise it errors with the private `UnsupportedUploadTypeError`; it does not use `callback(null, false)`, which would silently drop the file.
- `maxUploadBytes()` returns `NODE_MAX_UPLOAD_BYTES`, read at call time.
- `rawUpload()` lazily builds and memoises a single shared multer instance (`configuredUpload`). Its limits are:
  - `fileSize` taken from `maxUploadBytes()`
  - `files: 1`
  - `fields: 32`
  - `fieldSize: 100 KiB`
  - `parts: 64`
- `withLocaleRestored(middleware)` wraps a multer handler. It re-enters the request's locale with `runWithLocale` after multer consumes the stream, then routes any error through `answerUploadError`.
- `isMalformedMultipart(error)` identifies busboy parse errors. These are plain `Error`s that are not a `MulterError` and have no `syscall`.
- `answerUploadError` handles request-caused errors, running inside the restored locale:
  - `UnsupportedUploadTypeError` is answered directly as a 415, with the accepted types in `details.accepted`.
  - A malformed multipart body becomes a 400 client error, using the `status`/`expose` contract.
  - Anything else goes to the central error handler.

The visible part of the file ends partway through `answerUploadError`. The file also imports `validateUploadedImages`-related adapters (`identifyImageFile`, `digestQuarantinedImage`, `imageStore`, `queueState`, `deleteFile`, `getFormFiles`, `readUploadedImage`, `rejectResponse`, `logger`), which are used in parts not shown here.

## Relationships
- `src/infrastructure/http/config.ts` (`uploadConfig`) supplies the staging path and the max upload size.
- `src/infrastructure/adapters/image-signatures.ts` supplies the accepted MIME set, MIME normalisation, extension lookup and byte-level image identification.
- `src/infrastructure/i18n/index.ts` (`runWithLocale`, `t`) is used to restore and use the request locale. `src/infrastructure/i18n/context.ts` is a related neighbor in the i18n layer.
- `src/infrastructure/http/uploads.ts` supplies `getFormFiles` and `readUploadedImage`.
- `src/infrastructure/http/response.ts` supplies `rejectResponse`.
- `@api/error-codes` and `@api/upload-types` supply `ERROR_CODES` and `ACCEPTED_UPLOAD_TYPES`.
- The adapters `src/infrastructure/adapters/filesystem.ts` (`deleteFile`), `src/infrastructure/adapters/image-store.ts`, `src/infrastructure/adapters/queue.ts` (`queueState`) and `src/infrastructure/adapters/logger.ts` are imported for the post-upload quarantine and validation steps, which are outside the visible portion. `digestQuarantinedImage` is imported from the image worker module in the same way.
- `src/modules/notes/routes.ts` and `tests/support/routes.ts` are graph neighbors that mount routes using this middleware.
- `tests/integration/upload-security.test.ts` covers this file.

## Notes
- Staging is separate from the public directory, so nothing is reachable until it is committed.
- The declared MIME type is client-supplied. The file's comments say the bytes are checked after the write by `validateUploadedImages`.
- Multer's `limits` are frozen at construction, so the instance is built lazily to let `.env` load first.
- Every route must go through `withLocaleRestored`. Otherwise `AsyncLocalStorage` loses the locale after the multipart stream is consumed, and `t` falls back to the boot language.
