---
source: src/infrastructure/adapters/media-bucket.ts
source_sha256: 5924aecc33b3d764891be239fc90c076f13e5ac57bfdaec12f9541a2e9d04b71
context_sha256: 9b324c9dee1a6f9f395c0eca758a858b6a50927ec66b7d97180e6bf9ba37a653
generated_at: 2026-12-14T10:35:05.110231+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/media-bucket.ts

## Purpose
One-time bucket preparation for a stack using the S3 storage driver. It switches on the bucket's website endpoint (the edge reads `/images/*` from it) and uploads the committed fixture images (`public/images/seed/`, `public/images/system/`) into the bucket. Without this, seeded images would 404, because `/images/*` is served from the bucket rather than from the app image.

## Key elements
- `syncFixtureImages(client, bucket, root)` — uploads every fixture the bucket doesn't already hold and skips the rest. Returns a `FixtureSyncResult` (`{ uploaded, skipped }`). Does one `HeadObjectCommand` per file, then a `PutObjectCommand` only for missing keys. Uploads use the content type for the extension and `IMMUTABLE_CACHE_CONTROL`. Throws if a file can't be read or the bucket refuses a request other than "not found".
- `serveBucketAsWebsite(client, bucket)` — sends `PutBucketWebsiteCommand` with `IndexDocument.Suffix = 'index.html'` and no error document. It is idempotent and resolves to `void`.
- `FixtureSyncResult` — the exported result interface.
- `fixtureFiles(root)` (private) — recursively lists files under `<root>/images/seed` and `<root>/images/system` and maps each to a bucket key and file path. Only `.jpg`, `.png` and `.webp` files are included. A missing folder (`ENOENT`) counts as empty; any other error is rethrown.

## Relationships
- Imports `IMAGES_SEGMENT`, `IMMUTABLE_CACHE_CONTROL` and `isMissingObject` from `image-store.ts`. Fixture uploads therefore use the same key prefix and cache header as promoted uploads, and "missing object" detection is shared.
- `scripts/db/sync-media.ts` is a graph neighbor. This page doesn't show how it uses the module.
- The tests `tests/storage/media-bucket.test.ts` and `tests/unit/infrastructure/adapters/media-bucket.test.ts` cover this file. The unit test fakes the S3 client through the `Pick<S3Client, 'send'>` seam.
- `logger.ts` and `tests/unit/scripts/mutation/ci/waves.test.ts` are listed as neighbors. The file's own code shows no interaction with either.

## Notes
- Skip-existing, not overwrite: fixtures are named once and never edited in place. Re-runs (every `setup`, every dev boot) therefore cost one HEAD per file. Editing a fixture in place will not update the bucket copy.
- Keys are built with POSIX separators (`/`) whatever the host's path separator.
- Only the `seed` and `system` folders are synced. Promoted uploads and thumbnails are deliberately excluded.
- Other extensions, such as a README, are ignored.
- The website endpoint is required because Garage answers 404 for every key when it isn't enabled.
- Files are uploaded one at a time, sequentially.
