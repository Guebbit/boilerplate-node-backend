---
source: src/modules/users/tests/integration/image-clear.test.ts
source_sha256: fd1c15e37c5eae92ddd9ae086bf216e80d0d46617ce75e48883e85a9d0dcf172
context_sha256: 500466d5156409a3b631d6ce4083e28e5f28e541f3904282064b23b101165d4c
generated_at: 2026-12-14T12:27:49.414357+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/image-clear.test.ts

## Purpose
Integration test for clearing a user's image via `userService.updateById(id, { imageUrl: null })`. It uses a real test database and real files in a temp directory (no mocked store), so it can verify which files are deleted and that the fields are unset in the stored document.

## Key elements
- `setupTestDb()`: called at module level to set up the test database.
- `root`: temp directory created in `beforeEach` (`mkdtemp`) and removed in `afterEach`.
- `AVATAR` and `THUMBNAIL`: string constants holding the public-relative avatar and thumbnail paths (an `avatar-abc` PNG and a `thumbs/v1` WebP). They are written under `root` before each test and also stored on the seeded user.
- `beforeEach`: creates the `images/thumbs/v1` directories under `root`, writes both files, and calls `setEnvironment({ NODE_PUBLIC_PATH: root })` so the service resolves files in the temp directory.
- `storedRow(id)`: reads the raw document with `userModel.findById(id).lean()`, so no Mongoose defaults are applied.
- Test cases in `describe('userService.updateById — imageUrl: null')`:
  - Clearing the image removes `imageUrl` and `thumbnailUrl` from the stored row, with no placeholder written.
  - Clearing the image deletes both the avatar file and the thumbnail file from disk after the save.
  - An update that doesn't mention the image (`{ username: 'renamed' }`) leaves the file and `imageUrl` untouched.
  - Clearing the image for a user who never had one succeeds (`result.success` is true) and leaves no `imageUrl`.

## Relationships
- `src/modules/users/services/index.ts`: provides `userService`, whose `updateById` is the unit under test.
- `src/modules/users/model.ts`: provides `userModel`, used to read the stored document.
- `src/modules/users/tests/factories.ts`: provides `createUser`, which seeds users with or without `imageUrl` and `thumbnailUrl`.
- `tests/support/callers.ts`: provides `callerContextAs('admin')`, the caller context passed to `updateById`.
- `tests/support/environment.ts`: provides `setEnvironment`, used to point `NODE_PUBLIC_PATH` at the temp directory.
- `tests/support/setup-test-db.ts`: provides `setupTestDb`, which handles database lifecycle for the suite.

## Notes
- The tests use `toHaveProperty` on the lean document to check that fields are absent, not just null or empty.
- Every test calls `updateById` as an `admin` caller, so no non-admin permission paths are covered here.
- Paths use the `@tests/` and `@modules/` aliases alongside relative imports for the service and model.
