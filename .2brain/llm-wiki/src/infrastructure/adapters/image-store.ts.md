---
source: src/infrastructure/adapters/image-store.ts
source_sha256: 78fbfe22a9eeac095ff6a76765fa609be6c588936a138238e6ba9d5ddd0382d3
context_sha256: 371c371078f3979b63b1035cea6dc146f13853d35652d86aca80f972e300e79b
generated_at: 2026-12-14T07:41:31.236556+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/image-store.ts

## Purpose
The single port through which all code outside this module stores, reads, and deletes uploaded images. `imageUrl` is treated as an opaque handle, and only this file knows whether it names a file under `public/`, a bucket object, or something it doesn't own. Two backends exist, selected by `NODE_MEDIA_DRIVER`: local filesystem under `NODE_PUBLIC_PATH/images/`, and an S3-compatible bucket. Centralizing this means moving uploads to a bucket is a one-file change.

## Key elements
- **`ImageStore` (interface)**: the storage contract:
  - `quarantine(stagedPath)`: moves a staged upload to durable storage that is not publicly served. Returns an opaque key. Throws on failure.
  - `readQuarantined(key)`: returns the raw bytes for the digest step. Throws if the key is missing.
  - `removeQuarantined(key)`: deletes a quarantined upload. Never rejects.
  - `promote(stem, digested, mime)`: publishes a re-encoded original under a name derived from its own bytes and returns the `imageUrl` to persist. Throws on failure.
  - `putDerivative(stem, thumbnail)`: publishes a WebP thumbnail at `thumbs/<version>/<stem>.webp`, using the same `stem` as the original. Throws on failure.
  - `remove(imageUrl)`: deletes the image and its thumbnail. Never rejects. Returns a no-op for URLs the store doesn't own.
  - `reapUnreferenced(keep, minAgeMs)`: deletes promoted originals and thumbnails whose filename isn't in `keep` and which are older than `minAgeMs`.
- **`ReapedImages`**: sweep result, with a `ReapResult` each for `originals` and `thumbnails`.
- **`filesystemImageStore`**: the local implementation, which has `quarantine` visible in the provided portion. The S3 client and command imports indicate the bucket backend is also handled here.
- **`IMAGES_SEGMENT`** (`'images'`): the directory, key prefix, and URL segment. These must agree because `express.static` serves `NODE_PUBLIC_PATH` at the site root.
- **`publicRoot()`**: resolved `NODE_PUBLIC_PATH`.
- **`quarantineRoot()`**: resolved `NODE_QUARANTINE_PATH`. It is durable and outside the public path.
- **`thumbnailsDirectory(root)`**: `<root>/images/thumbs/<THUMBNAIL_VERSION>`.
- **Internal helpers**:
  - `resolveUnderPublicRoot`: maps an `imageUrl` to a path and rejects anything that escapes the root.
  - `isRemoteUrl`: detects absolute and protocol-relative URLs.
  - `writeAtomically`: wraps `writeFileAtomically`.
  - `thumbnailFilename`: derives the `.webp` name from a stem.
  - `EXTENSION_OF`: maps a MIME type to a file extension, built from the image rule data's `formats`.

## Relationships
- **Imports from `filesystem.ts`**: `deleteFile`, `moveFile`, `pruneUnreferenced`, `toPosixPath`, `writeFileAtomically`, and the `ReapResult` type.
- **Imports from `config.ts`**: `imageConfig()` supplies `NODE_PUBLIC_PATH` and `NODE_QUARANTINE_PATH`.
- **Imports from `logger.ts`**: `logger`.
- **Imports from `image.ts`**: the `ReencodableImageMime` type.
- **`image.worker.ts`**: per the doc comments, derives the `stem` from the digested bytes and passes it to both `promote` and `putDerivative`. Its ack policy relies on those methods throwing.
- **`src/infrastructure/http/middlewares/upload.ts`**: referenced in comments. Its ephemeral upload staging differs from the durable quarantine here, and it mirrors this file's on-demand directory creation.
- **Other neighbors** (`cache.ts`, `media-bucket.ts`, `orphaned-images.ts`, `remote-image.ts`, `uploads.ts`, `jobs.ts`, `cover.ts`, and the two scripts): they are graph neighbors, but their interactions fall outside the visible portion of the file.

## Notes
- `resolveUnderPublicRoot` is security-relevant. `imageUrl` is client-supplied and `uri-reference` allows `/../../etc/passwd`, so the resolved path must be strictly under the root. Equality with the root is rejected too.
- Leading-slash URLs are joined to the root rather than resolved absolutely, because `path.resolve(root, '/images/x')` would return `/images/x`.
- Promoted filenames are content-derived, so concurrent or stale digest runs can't delete each other's live files. They also bust caches, since the URL changes only when the content does.
- URLs are served `immutable, 1y`, so writes are atomic (temp file plus rename) to avoid caching a half-written file. To change thumbnail settings, bump the version segment rather than overwriting files.
- The `tmp/quarantine` default for `NODE_QUARANTINE_PATH` is for local dev only. Real deployments must mount a durable volume.
- `reapUnreferenced` never touches `images/seed/` or `images/system/`, which hold committed fixtures. `minAgeMs` exists because an upload is promoted a moment before its row is saved.
- Failure-path methods (`remove`, `removeQuarantined`) swallow errors by design. Write-path methods throw.
