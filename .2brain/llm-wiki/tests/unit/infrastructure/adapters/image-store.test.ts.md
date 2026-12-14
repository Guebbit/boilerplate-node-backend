---
source: tests/unit/infrastructure/adapters/image-store.test.ts
source_sha256: a84d870a4d9f7514f42d39fe9f1e3f2556e50fbd42f78f1c6162b6aa21ddda08
context_sha256: 14803e8454d5144003aef37c325f604d74b3c5a5f4a1ca82fdb2b9f07e191118
generated_at: 2026-12-14T08:58:29.709912+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/image-store.test.ts

## Purpose
Unit tests for `filesystemImageStore`, the only module allowed to translate an `imageUrl` into a filesystem path. The tests use real files in a real temp directory rather than mocking `fs`. The property under test is *which* file gets touched, not just that `unlink` was called.

## Key elements
- **`root` / `beforeEach` / `afterEach`**: each case creates a temp dir with an `images/` subdirectory. It points `NODE_PUBLIC_PATH` at the temp dir and `NODE_QUARANTINE_PATH` at `<root>/quarantine`, then deletes the dir afterward.
- **Helpers**:
  - `makeImage(name)` creates `<root>/images/<name>` and returns `{ file, imageUrl }`.
  - `makeThumbnail(stem)` creates `images/thumbs/v1/<stem>.webp`.
  - `stageUpload(name, contents)` creates a file in `<root>/staging`, outside the public root.
- **`quarantine`**: moves the staged file into the quarantine directory and returns its key (the filename). It consumes the staged file and creates the quarantine directory on demand.
- **`readQuarantined`**: returns the bytes that `quarantine()` moved, and rejects for an unknown key.
- **`removeQuarantined`**: returns `true` after deleting the file, and `false` for an unknown key.
- **`promote`**:
  - Writes under `images/` and returns a URL, never a path: it starts with `/` and has no backslashes.
  - Picks the extension from the mime type (`image/png` → `.png`, `image/jpeg` → `.jpg`, `image/webp` → `.webp`).
  - Creates the directory on demand.
  - Promoting the same stem twice overwrites the file instead of failing, so duplicate digest runs are harmless.
  - Leaves no temporary file behind.
- **`putDerivative`**: writes `images/thumbs/v1/<stem>.webp` (always `.webp`), creates the directory on demand, and returns the URL.
- **`remove`**:
  - Deletes the file a stored URL names, and returns `false` if it is already gone.
  - Also deletes the thumbnail that shares the image's stem.
  - Returns `false` for `undefined` or an empty string.
  - Refuses absolute and protocol-relative URLs (`https://`, `http://`, `//`) and leaves any local file untouched.
  - Refuses `..` traversal URLs that would escape the public directory and leaves a file outside the public root intact.
  - Does not delete a local-looking flat file named by a protocol-relative URL. This case pins the remote-URL check specifically, since the other remote cases would also be caught by the later images-directory guard.

## Relationships
- Tests `filesystemImageStore` and `applyImageWriteback`, both imported from `src/infrastructure/adapters/image-store.ts`. Only `filesystemImageStore` is visible in the shown portion of the file.
- Uses `setEnvironment` from `tests/support/environment.ts` (imported as `@tests/environment`). It sets `NODE_PUBLIC_PATH` and `NODE_QUARANTINE_PATH` so the store operates inside the temp dir.

## Notes
- The traversal test writes a file in the parent of the temp root and removes it in a `finally` block, since `afterEach` only cleans `root`.
- The comments explain why containment lives in the store. `imageUrl` is client-supplied and the contract declares it `uri-reference`, so an unguarded `publicPath + imageUrl` passed to unlink could delete arbitrary files.
- The thumbnail cleanup lives in `remove()` because it is the only call site that knows an image is going away. Otherwise `thumbs/v1/` derivatives would leak.
- The comments say absolute URLs will become a normal stored shape once an S3-backed store exists.
