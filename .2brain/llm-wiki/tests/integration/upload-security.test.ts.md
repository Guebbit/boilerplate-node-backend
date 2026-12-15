---
source: tests/integration/upload-security.test.ts
source_sha256: 8685629cc0445003268dc04011c3b5b2ac5cc74df876b21106df7cf86b1af47d
context_sha256: 1fff7c76a83be559fdc3d1f0e165871bd019551335ee24493615adcafb72350a
generated_at: 2026-12-14T13:18:23.409594+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/upload-security.test.ts

## Purpose
Integration tests that drive the real `PATCH /account` route (avatar upload) and assert on what ends up on disk, not just on the API response. The `fileFilter` only checks the client-declared `Content-Type`, so these tests verify that disguised files are rejected, size limits apply, and the served upload directory can't be abused.

## Key elements
- `UPLOAD_DIRECTORY`: `<publicDirectory()>/images`. The sandbox setup file sets the path before this file's top-level code runs.
- `PNG_BYTES`: a genuinely decodable PNG, built in `beforeAll` via `decodablePng()`. A header-only stub would make sharp fail and the request return 500, because uploads are digested inline.
- `uploadedFiles()`: lists regular files in the upload directory. It skips the `thumbs/` subdirectory.
- `uploadAvatarWith(content, filename, contentType)`: authenticates as `user` and PATCHes `/account` with an `imageUpload` attachment that claims the given type.
- `setupTestDb()` and `afterEach(emptyFileSandbox)`: every test starts with a clean DB and an empty upload directory.
- `describe('upload content validation')`:
  - HTML, SVG-with-script and PHP payloads sent as `image/png` get 422 and nothing is stored.
  - A real PNG gets 200 and one stored file.
  - A real PNG declared as `application/pdf` gets 415 `UNSUPPORTED_MEDIA_TYPE`. `details.accepted` must equal `ACCEPTED_UPLOAD_TYPES`.
  - A file larger than `maxUploadBytes() + 1024` gets 413 and nothing is stored.
- `describe('serving the upload directory')`:
  - A stored image is served as `image/png`, with `cross-origin-resource-policy: cross-origin` and `x-content-type-options: nosniff`.
  - A file uploaded as `payload.html` is stored with a `.png` extension and never served as `text/html`.
  - A request for a dotfile at the site root returns 404, and `/images/` returns 404 (no directory listing).
  - Three path-traversal attempts (plain `..`, `..` nested under `/images/`, and percent-encoded `..`) aimed at the repository's root manifest return status >= 400.
- `describe('signup takes no upload')`: a multipart `POST /account/signup` with a file returns status >= 400 and writes nothing.

## Relationships
- `src/infrastructure/http/middlewares/upload.ts`: provides `maxUploadBytes()`. The size-limit test reads the cap from it instead of hardcoding a value. The file's `fileFilter` behavior is what the 415 test exercises.
- `tests/support/http.ts`: provides `api()` and `authenticateAs()`.
- `tests/support/file-sandbox.ts`: provides `emptyFileSandbox`, run after each test.
- `tests/support/images.ts`: provides `decodablePng()` and `publicDirectory()`.
- `tests/support/setup-test-db.ts`: provides `setupTestDb()`.
- `tests/support/api.ts`: not imported directly. The `@api/upload-types` import supplies `ACCEPTED_UPLOAD_TYPES`.

## Notes
- The key assertion in the rejection tests is that the disk is empty, not the status code.
- The stored extension comes from the declared type, not the client's filename. This is what blocks stored XSS via `.html` names.
- The file's comments say the upload directory is served via `express.static` in `app.ts`. This is why the validation tests matter.
