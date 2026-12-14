---
source: tests/integration/upload-claim.test.ts
source_sha256: 94bb389c0a0e6913a9cd6929a13e3f9320fc84946b7a5ee89c1e0a3bc8f48929
context_sha256: 8653e142c9724d39ff615c9e916fd61e76b85a45bb2bedddc7364aeadb9a5242
generated_at: 2026-12-14T08:42:43.481984+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/upload-claim.test.ts

## Purpose
Integration test for upload ownership after a request finishes. The upload middleware deletes an uploaded file when the response closes 4xx/5xx and no write has claimed it (`claimUpload`). A successful write claims the file and it stays. The test drives this through `PUT /notes/:id/cover`, which claims the upload by hand, and asserts on what is on disk, since that is where an orphan would show.

## Key elements
- `UPLOAD_DIRECTORY` — `<publicDirectory()>/images`, the directory inspected for uploaded files.
- `PNG_BYTES` — a decodable PNG built in `beforeAll` via `decodablePng()`. With no broker the upload is digested inline, so sharp has to decode it.
- `uploadedFiles()` — lists regular files in the upload directory and skips `thumbs/`. It returns `[]` if the directory doesn't exist.
- `settled(isDone)` — wraps `eventually(isDone, 1000)`. The close hook runs after the response is sent, so the delete trails the response.
- `IMAGE` — filename and content-type metadata for the multipart attachment.
- Tests in `describe('PUT /notes/:id/cover')`:
  - **Kept:** an editor uploads a cover to their own note. The response is 200 and exactly one file remains.
  - **Deleted:** an editor uploads to a note owned by another user. The response is 404 and the upload directory ends up empty.

## Relationships
- `@tests/http` (`tests/support/http.ts`) — supplies `api()` for requests and `authenticateAsRole('editor')`, which returns the `user` and a `bearer` token.
- `@modules/notes/tests/factories` — `createNote({ userId })` creates the note under test, owned by the caller or by a random `ObjectId`.
- `@tests/images` (`tests/support/images.ts`) — provides `decodablePng()` and `publicDirectory()`.
- `@tests/file-sandbox` (`tests/support/file-sandbox.ts`) — `emptyFileSandbox` runs in `afterEach` to clear uploaded files between tests.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`) — `setupTestDb()` sets up the database for the suite.
- `@tests/eventually` (`tests/support/eventually.ts`) — the polling helper behind `settled`.

## Notes
- In the "kept" test, `settled(() => false)` never becomes true, so it simply waits out the 1000 ms timeout. This gives a wrongful delete time to happen before the assertion. It relies on `eventually` not throwing on timeout, which this file doesn't confirm.
- A comment says `tests/support/setup-file-sandbox.ts` sets the upload directory before any test file's top-level code runs.
