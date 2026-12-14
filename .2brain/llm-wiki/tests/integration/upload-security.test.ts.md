---
source: tests/integration/upload-security.test.ts
source_sha256: 2674f08653d5e79225b996e9da27c362247a5db5bc39940b317d98c26fdbb628
context_sha256: b8bb1390862a7e467870cc226cb328ca257999c98723218d75128fb0343dff60
generated_at: 2026-12-14T08:43:00.423721+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/upload-security.test.ts

## Purpose
Integration tests that drive the real `PUT /notes/{id}/cover` route and assert on what ends up on disk, not just the HTTP response. They exist because the upload middleware's `fileFilter` only checks the client-declared `Content-Type`, which nothing verifies, so content validation, size limits, and static serving of the upload directory need to be pinned end to end.

## Key elements
- `UPLOAD_DIRECTORY` — `public/images` under `publicDirectory()`. The sandbox setup assigns it before the test file's top-level code runs.
- `PNG_BYTES` — a genuinely decodable PNG built in `beforeAll` via `decodablePng()`. A header-only stub no longer works because uploads are decoded inline by sharp in the digest pipeline.
- `uploadedFiles()` — lists regular files in the upload directory. It skips the `thumbs/` subdirectory.
- `uploadCoverWith(content, filename, contentType)` — authenticates as `admin`, creates a note, and PUTs the content as the `imageUpload` multipart part with the claimed filename and content type.
- `setupTestDb()` and `afterEach(emptyFileSandbox)` — give each test a clean database and an empty upload directory.
- `describe('upload content validation')`:
  - HTML, SVG-with-script, and PHP content disguised as PNG gets 422 and nothing is stored.
  - A real PNG gets 200 and one file is stored.
  - A real PNG declared as `application/pdf` gets 415 `UNSUPPORTED_MEDIA_TYPE`, with `details.accepted` equal to `ACCEPTED_UPLOAD_TYPES`.
  - A file over `maxUploadBytes()` gets 413 and nothing is stored.
- `describe('serving the upload directory')`:
  - A stored image is served as `image/png` with `cross-origin-resource-policy: cross-origin` and `x-content-type-options: nosniff`.
  - A file uploaded as `payload.html` is stored with a `.png` extension and never served as `text/html`.
  - Requests for a dotfile at the site root and for the `/images/` directory listing return 404.
  - Path-traversal attempts that try to reach a file above the public directory (plain `..`, nested `..`, and percent-encoded `%2e%2e` variants) return 4xx.
- `describe('a note create takes no upload')` — a multipart `POST /notes` with an image returns 4xx and writes nothing.

## Relationships
- `src/infrastructure/http/middlewares/upload.ts` — supplies `maxUploadBytes()`, which the oversize test uses instead of hard-coding the limit. The middleware's `fileFilter` and size cap are what the tests exercise.
- `tests/support/http.ts` — provides `api()` (HTTP client) and `authenticateAs()` (returns the bearer token and user).
- `src/modules/notes/tests/factories.ts` — `createNote()` creates the note that owns the cover.
- `tests/support/file-sandbox.ts` — `emptyFileSandbox` cleans the upload directory after each test.
- `tests/support/images.ts` — `decodablePng()` and `publicDirectory()`.
- `tests/support/setup-test-db.ts` — `setupTestDb()` handles database setup and teardown.
- Also imports `ACCEPTED_UPLOAD_TYPES` from `@api/upload-types`, which is not a listed neighbor.

## Notes
- The key assertion in most tests is on the filesystem (`uploadedFiles()` is empty), not on the status code.
- The stored file extension comes from the declared type, not the client's filename. This is what prevents stored XSS through a `.html` name.
- The file's comments say the static directory is served by `express.static` in `app.ts` and that helmet sets the global headers. The tests only check the resulting headers and status codes.
- The test globals (`describe`, `it`, `expect`, `beforeAll`, `afterEach`) are not imported, so they come from the test runner's global configuration.
