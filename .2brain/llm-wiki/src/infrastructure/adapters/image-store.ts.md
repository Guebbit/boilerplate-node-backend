---
source: src/infrastructure/adapters/image-store.ts
source_sha256: 78fbfe22a9eeac095ff6a76765fa609be6c588936a138238e6ba9d5ddd0382d3
context_sha256: bfd95e148a121195d5835957218e851342b328b8a7690e0abf638676a652d5b8
generated_at: 2026-12-14T10:32:03.491218+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/image-store.ts

## Purpose
The single port through which the rest of the codebase reads, writes and deletes uploaded images. `imageUrl` is treated as an opaque handle: only this module knows whether it names a file under `public/`, a bucket object, or something it doesn't own. This keeps storage-backend changes (for example, moving uploads to a bucket) confined to one file. Two backends exist, selected by `NODE_MEDIA_DRIVER`: local filesystem under `NODE_PUBLIC_PATH/images/`, and an S3-compatible bucket.

## Key elements
- **`ImageStore` (interface)**: the storage contract.
  - `quarantine(stagedPath)`: moves a staged upload into durable storage outside `NODE_PUBLIC_PATH` and returns an opaque key. Throws on failure.
  - `readQuarantined(key)`: returns the raw bytes for the digest step. Throws if nothing is there.
  - `removeQuarantined(key)`: deletes a quarantined upload. Never rejects and returns whether something was deleted.
  - `promote(stem, digested, mime)`: publishes the re-encoded original under a name derived from its own bytes and returns the `imageUrl` to persist. Throws on failure.
  - `putDerivative(stem, thumbnail)`: publishes the WebP thumbnail under the same `stem`, at `thumbs/<version>/<stem>.webp`. Throws on failure.
  - `remove(imageUrl)`: deletes an image and its thumbnail. Never rejects. Anything the store doesn't own (absolute URLs, paths outside the root, undefined) is a no-op.
  - `reapUnreferenced(keep, minAgeMs)`: deletes promoted originals and thumbnails whose basename isn't in `keep`, skipping files younger than `minAgeMs`. It only sweeps directly under `images/` and `images/thumbs/<version>/`.
- **`ReapedImages`**: the sweep result, a `ReapResult` each for `originals` and `thumbnails`.
- **`IMAGES_SEGMENT`** (`'images'`): the local directory name, remote key prefix and URL segment. They must agree because `express.static` serves `NODE_PUBLIC_PATH` at the site root.
- **`publicRoot()`**: resolves `NODE_PUBLIC_PATH`.
- **`quarantineRoot()`**: resolves `NODE_QUARANTINE_PATH`.
- **`thumbnailsDirectory(root)`**: returns `<root>/images/thumbs/<version>`.
- **`filesystemImageStore`**: the local-disk `ImageStore` implementation. In the visible portion, `quarantine` takes the basename of the staged path as the key, creates the quarantine directory on demand, and moves the file in.
- Internal helpers:
  - `resolveUnderPublicRoot`: maps an `imageUrl` to a real path and returns `undefined` if it would escape the root.
  - `isRemoteUrl`: detects scheme URLs and protocol-relative `//` URLs.
  - `writeAtomically`: writes via a temp file and rename.
  - `thumbnailFilename`: maps a stem to `<stem>.webp`.
  - `EXTENSION_OF`: maps each accepted MIME type to its file extension.

The file also imports S3 client commands (`PutObjectCommand`, `DeleteObjectsCommand`, `ListObjectsV2Command` and others) for the bucket backend.

## Relationships
- **`src/infrastructure/adapters/filesystem.ts`**: supplies `moveFile`, `deleteFile`, `pruneUnreferenced`, `toPosixPath`, `writeFileAtomically` and the `ReapResult` type.
- **`src/infrastructure/adapters/config.ts`**: `imageConfig()` provides `NODE_PUBLIC_PATH` and `NODE_QUARANTINE_PATH`.
- **`src/infrastructure/adapters/image.ts`**: supplies the `ReencodableImageMime` type. The `promote` and `putDerivative` docs refer to its `digestImage` and `thumbnailImage` outputs.
- **`src/infrastructure/adapters/logger.ts`**: imported for logging.
- **`src/infrastructure/adapters/image.worker.ts`**: per the doc comments, it derives the `stem` once from the digested bytes and passes it to both `promote` and `putDerivative`. Its ack policy depends on those methods throwing.
- **`src/infrastructure/http/middlewares/upload.ts`**: stages the upload that `quarantine` takes. The doc comments describe its `uploadStagingPath` and `resolveUploadDestination` as the ephemeral counterparts to quarantine.
- **`src/infrastructure/adapters/media-bucket.ts`**, **`src/infrastructure/adapters/orphaned-images.ts`**, **`src/infrastructure/adapters/remote-image.ts`**, **`src/infrastructure/adapters/cache.ts`**, **`src/infrastructure/http/uploads.ts`**, **`src/app/jobs.ts`**, **`src/modules/account/services/oauth.ts`**, **`scripts/db/sync-media.ts`** and **`scripts/docs/generate-role-matrix.ts`** are graph neighbors. The visible portion doesn't show how they interact with this file.

## Notes
- Don't build filesystem paths from `imageUrl` outside this module.
- **Path traversal:** `imageUrl` is client-supplied, so `resolveUnderPublicRoot` rejects anything that resolves outside the public root, including the root itself.
- **Immutable caching:** URLs are served `immutable, 1y`, so promoted names are content-derived and writes are atomic to avoid caching a half-written file. To change thumbnail quality, bump the thumbnail version segment rather than overwriting files.
- **Content-addressed `promote`:** identical input converges on the same file, and different input can't collide. This makes a stale digest run's cleanup unable to delete a newer run's file.
- **Failure policy:** methods that write (`quarantine`, `promote`, `putDerivative`, `readQuarantined`) throw. The cleanup methods (`remove`, `removeQuarantined`) never reject.
- **Quarantine location:** it must be durable and outside the public path. The `tmp/quarantine` default is for local dev only, and deployments should mount `NODE_QUARANTINE_PATH`.
- `images/seed/` and `images/system/` hold committed fixtures and are never reaped.
