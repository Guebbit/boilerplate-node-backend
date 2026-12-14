---
source: src/infrastructure/adapters/media-bucket.ts
source_sha256: 5924aecc33b3d764891be239fc90c076f13e5ac57bfdaec12f9541a2e9d04b71
context_sha256: 9b324c9dee1a6f9f395c0eca758a858b6a50927ec66b7d97180e6bf9ba37a653
generated_at: 2026-12-14T07:44:27.734227+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/media-bucket.ts

## Purpose
One-time bucket preparation for stacks using the S3 storage driver. It switches on the bucket's website endpoint (which the edge reads `/images/*` from) and carries the committed fixture images (`public/images/seed/`, `public/images/system/`) into the bucket. Without this, seeded images would 404 because the app image ships the fixtures but the bucket is what serves `/images/*`.

## Key elements
- `syncFixtureImages(client, bucket, root)`: Walks the fixture folders and sends a `HeadObjectCommand` for each file. It uploads with `PutObjectCommand` only if the key is missing, and returns a `FixtureSyncResult`. It throws on unreadable files or on bucket errors other than "not found".
- `FixtureSyncResult`: `{ uploaded, skipped }` counts for one sync.
- `serveBucketAsWebsite(client, bucket)`: Sends `PutBucketWebsiteCommand` with `IndexDocument.Suffix = 'index.html'` and no error document. It is idempotent.
- `fixtureFiles` (internal): Recursively lists `seed` and `system` under `<root>/images/`. It keeps only `.jpg`, `.png` and `.webp` files and returns each as a `{ key, file }` pair. The key is root-relative with POSIX separators.
- `FIXTURE_FOLDERS` and `CONTENT_TYPE_OF` (internal): The fixture folder names, and the closed extension-to-MIME map.

## Relationships
- Imports `IMAGES_SEGMENT`, `IMMUTABLE_CACHE_CONTROL` and `isMissingObject` from `image-store.ts`. Fixtures therefore use the same key prefix, cache header and "missing object" detection as promoted uploads.
- `scripts/db/sync-media.ts` is a graph neighbor and is presumably the caller. The file's own text says the sync runs on `setup` and dev boot, but the call site is not visible here.
- Tests: `tests/unit/infrastructure/adapters/media-bucket.test.ts` and `tests/storage/media-bucket.test.ts` are related. The `Pick<S3Client, 'send'>` parameter is documented as the seam a unit test fakes.
- `logger.ts` and `tests/unit/scripts/mutation/ci/waves.test.ts` are listed as graph neighbors. This file does not use the logger, and nothing visible shows how the waves test relates to it.

## Notes
- Skip-existing, not overwrite. Fixtures are named once and never edited in place, so re-runs cost one HEAD per file. Editing a fixture in place will not update the bucket copy.
- Uploads use `Cache-Control: IMMUTABLE_CACHE_CONTROL` (documented as a year) and a content type taken from the extension.
- A missing fixture folder (`ENOENT`) is treated as empty, so forks without fixtures are fine. Other read errors are rethrown.
- Garage answers 404 to every key unless the website endpoint is enabled, so `serveBucketAsWebsite` is required there.
- Uploads run sequentially, one HEAD and at most one PUT per file.
