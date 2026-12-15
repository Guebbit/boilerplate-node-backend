---
source: tests/integration/orphaned-images.test.ts
source_sha256: 7640ce501ef9049a7e0323092b3ba7c55df5c17c5a4f91033edb15bca2b8ccea
context_sha256: 1ce4f360071b591918e6e6c9b1fbef41a5dd7d378780e2bc4715df042d11be90
generated_at: 2026-12-14T13:13:21.569443+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/orphaned-images.test.ts

## Purpose
Integration test for `reapOrphanedImages`. It runs the sweep against a real test database and a sandboxed public directory. It checks that an old file no document names is deleted, a file a document names is kept, and a file too young to have been saved is kept.

## Key elements
- `imagesDirectory()`: returns the originals directory, `publicRoot()` joined with `IMAGES_SEGMENT`.
- `imageAged(name, ageHours)`: creates the images directory if needed, writes a small file, and backdates its mtime with `utimes`. It returns the file path.
- `documentNaming(imageUrl)`: inserts a `{ imageUrl }` document into the `products` collection through the raw mongoose connection.
- `describe('reapOrphanedImages')` has five cases:
  - An old unreferenced file is removed, a referenced one is kept, and `sweep.originalsReaped` is `1`.
  - A file 0 hours old survives, because it may be promoted but not yet saved.
  - A `thumbnailUrl` of `/images/thumbs/<name>` counts as naming the original file.
  - With `mongoose.connection.db` replaced by `undefined`, the sweep rejects with `/database connection/` and the file stays. An empty list must not be read as "nothing is wanted".
  - Only the collections passed in are read. A reference in an unlisted `elsewhere` collection does not save the file.

## Relationships
- `src/infrastructure/adapters/orphaned-images.ts`: the unit under test, `reapOrphanedImages(collections)`.
- `src/infrastructure/adapters/image-store.ts`: supplies `publicRoot` and `IMAGES_SEGMENT`, so the test writes files where the sweep looks for them.
- `tests/support/setup-test-db.ts`: `setupTestDb()` provides the real database connection that the documents are inserted into.
- `tests/support/file-sandbox.ts`: `emptyFileSandbox` runs after each test to clean the public directory. `fileExists` is used for the assertions.

## Notes
- A second `afterEach` calls `jest.restoreAllMocks()`, so the replaced `connection.db` is restored even if an assertion fails.
- The "too young" threshold in the test is one hour. The test files are 5 hours old, or 0 hours for the fresh case.
- The test uses the `@tests/*` and `@infrastructure/*` path aliases.
