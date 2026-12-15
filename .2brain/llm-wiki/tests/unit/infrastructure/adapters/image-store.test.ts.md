---
source: tests/unit/infrastructure/adapters/image-store.test.ts
source_sha256: a84d870a4d9f7514f42d39fe9f1e3f2556e50fbd42f78f1c6162b6aa21ddda08
context_sha256: 14803e8454d5144003aef37c325f604d74b3c5a5f4a1ca82fdb2b9f07e191118
generated_at: 2026-12-14T13:40:21.816669+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/image-store.test.ts

## Purpose
Unit tests for `filesystemImageStore`, the only module allowed to translate an `imageUrl` into a filesystem path. The tests use real files in a per-test temp directory rather than mocking `fs`. What they check is *which* file gets touched or deleted, not just that `unlink` was called.

## Key elements
- **Setup (`beforeEach`/`afterEach`)**: creates a temp `root` with an `images/` subdirectory. It points `NODE_PUBLIC_PATH` at `root` and `NODE_QUARANTINE_PATH` at `root/quarantine` through `setEnvironment`. It deletes `root` after each case.
- **Helpers**:
  - `makeImage(name)` creates `images/<name>` and returns the real path and the stored `imageUrl`.
  - `makeThumbnail(stem)` creates `images/thumbs/v1/<stem>.webp`.
  - `stageUpload(name, contents)` creates a staged upload outside the public root.
- **`quarantine`**:
  - Moves the staged file into the quarantine directory and returns its key.
  - Consumes the staged file, so no copy is left behind.
  - Creates the quarantine directory on demand.
- **`readQuarantined`**: returns the bytes `quarantine()` moved, and rejects for an unknown key.
- **`removeQuarantined`**: returns `true` after deleting a quarantined file, and `false` for an unknown key.
- **`promote`**:
  - Writes digested bytes to `images/<stem><ext>`, with the extension chosen from the mime type (png → `.png`, jpeg → `.jpg`, webp → `.webp`).
  - Returns a `/`-prefixed url with no backslashes.
  - Creates `images/` on demand.
  - Two promotes of the same stem converge on one file, and the last write wins.
  - Leaves no temporary file behind.
- **`putDerivative`**: writes the thumbnail to `images/thumbs/v1/<stem>.webp`, always as `.webp`, creates the directory on demand, and returns the matching url.
- **`remove`**:
  - Deletes the file a stored url names and returns `true`. It returns `false` if the file is already gone.
  - Also deletes the thumbnail that shares the image's stem.
  - Returns `false` for `undefined` or an empty string.
  - Treats absolute and protocol-relative urls as non-local, so it never deletes for them.
  - Refuses `..` traversal that would escape the public directory, and leaves the outside file intact.
  - Includes a case that pins the protocol-relative half of the remote-url check. A protocol-relative url whose path, read as a local path, would match a flat file the store could have written must not delete that file.

The file also imports `applyImageWriteback`. Its tests fall beyond the visible portion of the file.

## Relationships
- **`src/infrastructure/adapters/image-store.ts`**: the module under test. It supplies `filesystemImageStore` and `applyImageWriteback`.
- **`tests/support/environment.ts`**: supplies `setEnvironment` (imported as `@tests/environment`), which redirects the public and quarantine paths to the temp directory.

## Notes
- The traversal tests write a decoy at `<root>/../outside.png`, so it lands outside `root`. They remove it in a `finally` block because the `afterEach` cleanup does not cover it.
- Comments in the file say containment is enforced here because `imageUrl` is client-supplied and its contract permits `uri-reference` values. The code this store replaced passed `publicPath + imageUrl` straight to unlink.
- The comments say a missing thumbnail must not stop the main image from being deleted.
