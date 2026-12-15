---
source: src/infrastructure/http/middlewares/upload.ts
source_sha256: 6379acc7a155f660486db1e2cfc69df407128c0958484052bdaaaa14366ea68a
context_sha256: a70d914fdd733abd33d5a049a1d048b777db4dac9d515bdbc8de57d4ce16f98e
generated_at: 2026-12-14T10:44:09.473392+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/upload.ts

## Purpose
Multer-based file upload middleware for Express. It defines where uploads are staged, what they are renamed to, which declared MIME types are accepted, and the size and part limits. It also wraps multer so the request's locale survives the multipart parse and upload errors are answered correctly. The resulting `upload` middleware is attached per route. The read side (`readUploadedImage`) lives in `../uploads`, not here.

## Key elements
- `uploadStagingPath()`: returns `uploadConfig().NODE_UPLOAD_STAGING_PATH`. Files are written to a staging directory rather than the public one, so nothing is reachable until `quarantineUploadedImages` commits it.
- `resolveUploadDestination`: multer `destination` callback. It only accepts the field name `imageUpload` (`IMAGE_UPLOAD_FIELD`) and otherwise rejects with `MulterError('LIMIT_UNEXPECTED_FILE')`. It creates the staging directory on demand with `mkdir -p`. Exported so tests can exercise the field whitelist.
- `resolveUploadFilename`: multer `filename` callback. It generates `randomBytes(16).hex + '.' + ext`. The extension comes from the declared MIME via `normaliseDeclaredImageMime` and `extensionForImage`, falling back to `bin`. It never uses the client's `originalname`.
- `fileFilter`: first gate. It accepts only MIME types in `ACCEPTED_UPLOAD_MIMETYPES` and otherwise raises `UnsupportedUploadTypeError`. It does not use `callback(null, false)`, which would silently drop the file.
- `maxUploadBytes()`: returns `uploadConfig().NODE_MAX_UPLOAD_BYTES`, read at call time.
- `rawUpload()`: lazily builds and memoises one shared multer instance (`configuredUpload`) using `diskStorage`. Limits are `fileSize` (`maxUploadBytes()`), `files: 1`, `fields: 32`, `fieldSize: 100 KiB` and `parts: 64`.
- `withLocaleRestored(middleware)`: wraps a multer handler. After the parse it re-enters `runWithLocale(request.locale, …)` and then either calls `next()` or routes the error to `answerUploadError`.
- `isMalformedMultipart`: identifies busboy parse errors. These are plain `Error`s that are not `MulterError` and have no `syscall`.
- `answerUploadError`: runs inside the restored locale context.
  - `UnsupportedUploadTypeError` gets a 415 whose `details.accepted` lists the accepted types.
  - A malformed multipart body becomes a 400 client error.
  - Anything else goes to the central handler.
- The file also imports `quarantineUploadedImages`-related pieces (`identifyImageFile`, `digestQuarantinedImage`, `imageStore`, `queueState`, `deleteFile`, `getFormFiles`, `readUploadedImage`) and references `validateUploadedImages`. That logic is beyond the visible portion of the file, so this page does not describe it.

## Relationships
- `@infrastructure/http/config`: `uploadConfig()` supplies the staging path and max upload bytes.
- `@infrastructure/adapters/image-signatures`: supplies `ACCEPTED_UPLOAD_MIMETYPES`, `extensionForImage`, `normaliseDeclaredImageMime` and `identifyImageFile`.
- `@infrastructure/i18n` (`runWithLocale`, `t`): restores the locale after multer consumes the stream, and translates error messages.
- `@infrastructure/http/response` (`rejectResponse`): imported for answering rejections.
- `@infrastructure/http/uploads`: imports `getFormFiles` and `readUploadedImage`. The read side lives there.
- Adapters imported for the quarantine and validation steps: `filesystem` (`deleteFile`), `image-store`, `queue` (`queueState`) and `logger`.
- `src/modules/account/routes.ts`, `src/modules/notes/routes.ts` and `src/modules/users/routes.ts` are listed as graph neighbors and attach the upload middleware per route. The visible portion does not show those call sites.

## Notes
- Security choices are documented in the code. The filename and extension are never client-controlled, which avoids path traversal and stored XSS via a served extension such as `.html`. Multer's default of unlimited upload size is overridden. Field, part and file counts are capped.
- The declared MIME type is only a first gate. Bytes are checked after the write by `validateUploadedImages`.
- Limits are frozen at multer construction, so the instance is built lazily after `.env` has loaded.
- A route that forgets `withLocaleRestored` would lose the request locale, and `t` would fall back to the boot language.
- `NODE_UPLOAD_STAGING_PATH` can override the default staging location. The default is in the system temp directory, which a reboot empties.
- The `@see` doc reference for the pipeline is `docs/understand/defences/files-and-uploads.md#the-upload-pipeline`.
