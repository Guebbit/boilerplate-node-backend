---
source: tests/integration/orphaned-images.test.ts
source_sha256: 7640ce501ef9049a7e0323092b3ba7c55df5c17c5a4f91033edb15bca2b8ccea
context_sha256: 1ce4f360071b591918e6e6c9b1fbef41a5dd7d378780e2bc4715df042d11be90
generated_at: 2026-12-14T08:39:50.524298+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/orphaned-images.test.ts

## Purpose
Integration test for `reapOrphanedImages`, the sweep that deletes image files no database document references. It runs against a real test database and a sandboxed public directory, and checks that unreferenced files are removed, referenced files are kept, and files too young to have been saved are kept.

## Key elements
- `setupTestDb()`: registers database setup and teardown for the suite.
- `afterEach(emptyFileSandbox)`: clears the sandboxed public directory after each test.
- `afterEach(() => jest.restoreAllMocks())`: restores mocks even if an assertion failed, so a replaced connection property doesn't leak.
- `imagesDirectory()`: returns `publicRoot()` joined with `IMAGES_SEGMENT`, where originals live.
- `imageAged(name, ageHours)`: creates the images directory if needed, writes a small file, and sets its atime and mtime to `ageHours` ago with `utimes`. It returns the file path.
- `documentNaming(imageUrl)`: inserts a document with an `imageUrl` into the `products` collection.
- Test cases:
  - An old unreferenced file is removed, a referenced one is kept, and `sweep.originalsReaped` is `1`.
  - A file with age 0 hours is spared, because it may have been promoted but not yet saved.
  - A `thumbnailUrl` of `/images/thumbs/<name>` counts as naming the original file.
  - With the connection's `db` property replaced by `undefined`, the sweep rejects with an error matching `/database connection/` and deletes nothing.
  - Only the collections passed to the sweep are read. A reference in `elsewhere` does not protect a file when only `['products']` is listed.

## Relationships
- `src/infrastructure/adapters/orphaned-images.ts`: provides `reapOrphanedImages`, the function under test. It takes a list of collection names and returns a result with `originalsReaped`.
- `src/infrastructure/adapters/image-store.ts`: provides `IMAGES_SEGMENT` and `publicRoot()`, which the test uses to find and write files where the sweep looks.
- `tests/support/file-sandbox.ts`: provides `emptyFileSandbox` (per-test cleanup) and `fileExists` (assertions on disk state).
- `tests/support/setup-test-db.ts`: provides `setupTestDb`, which sets up the real test database that the test's documents are inserted into.

## Notes
- The one-hour minimum age is exercised only at its extremes: 5 hours old is reaped and 0 hours old is kept. The exact threshold is not tested.
- The no-database case uses `jest.replaceProperty` on the mongoose connection. It guards against an unavailable database being read as "no images are wanted", which would delete everything.
- Imports use the `@tests/` and `@infrastructure/` path aliases.
