---
source: tests/integration/upload-claim.test.ts
source_sha256: aa4feda685995859fb1a82e466442706b65b1868c005291da7d2d4e42202b29c
context_sha256: a502aa76e4ed86af287b346f6f81e6254bc7ba053306981a081e5961e4668081
generated_at: 2026-12-14T13:18:06.964841+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/upload-claim.test.ts

## Purpose
Integration test that checks who owns an uploaded file once the request ends. The upload middleware deletes an upload if the response closed 4xx/5xx and no write claimed it (`claimUpload`). If a write succeeds, it claims the upload and the file stays. The tests drive two controllers that claim uploads by hand, `POST /users` and `PUT /notes/:id/cover`. They assert on the files on disk, since that is where an orphaned upload would show.

## Key elements
- `UPLOAD_DIRECTORY`: `images` under `publicDirectory()`. This is the directory the assertions inspect.
- `PNG_BYTES`: a decodable PNG built once in `beforeAll` via `decodablePng()`. With no broker the upload is digested inline, so sharp has to decode it.
- `uploadedFiles()`: lists regular files in the upload directory. It skips subdirectories such as `thumbs/` and returns `[]` if the directory doesn't exist.
- `settled(isDone)`: wraps `eventually(isDone, 1000)`. The close hook runs after the response is sent, so deletion trails the response slightly.
- `IMAGE`: file metadata (a filename and `image/png` content type) passed to `.attach('imageUpload', ...)`. The filename is only a label for the multipart upload, not a file in the repository.
- Setup and teardown: `setupTestDb()`, `givenLocale('en')` in `beforeEach`, and `emptyFileSandbox` in `afterEach`.
- Test cases:
  - `POST /users`, success (201): one file is kept.
  - `POST /users`, invalid email (422): the upload is deleted.
  - `PUT /notes/:id/cover`, own note (200): one file is kept.
  - `PUT /notes/:id/cover`, another user's note (404): the upload is deleted.

## Relationships
- `@tests/http` (`tests/support/http.ts`): provides `api()`, `authenticateAs('admin')` and `authenticateAsRole('editor')`, which return a bearer token for authenticated requests.
- `tests/support/setup-test-db.ts`: `setupTestDb()` prepares the test database.
- `tests/support/file-sandbox.ts`: `emptyFileSandbox` clears the sandboxed files after each test.
- `tests/support/images.ts`: `decodablePng()` and `publicDirectory()`.
- `tests/support/eventually.ts`: the polling helper behind `settled`.
- `src/modules/locales/tests/factories.ts`: `givenLocale` seeds the `en` locale.
- `src/modules/users/tests/factories.ts`: `createUser` creates the other user who owns the note in the 404 case.
- `src/modules/notes/tests/factories.ts`: `createNote` creates the notes whose covers are replaced.
- `tests/support/api.ts` and `src/modules/account/services/export-job.ts` are graph neighbors, but this file does not use them directly.

## Notes
- For the "keeps" cases, `settled(() => false)` never succeeds. It waits out the full 1000 ms timeout so a late deletion would show up before the assertion. This assumes `eventually` doesn't throw when it times out.
- For the "deletes" cases, `settled` polls until the directory is empty, then the test asserts on the result.
- A comment in the file says the upload directory is assigned by `tests/support/setup-file-sandbox.ts` before any test file's own code runs. It also mentions a `!` that doesn't appear in the code.
