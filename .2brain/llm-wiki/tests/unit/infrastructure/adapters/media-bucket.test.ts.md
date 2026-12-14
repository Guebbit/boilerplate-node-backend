---
source: tests/unit/infrastructure/adapters/media-bucket.test.ts
source_sha256: 2e6164b5257471d18868ccd4670f5dc250dbba3adb96fab4d5b29c1e045f2d90
context_sha256: f4defc152cc9a8dc1dea42966dd394d70e297cdd2ff78ad7dbbe05feb2e9930d
generated_at: 2026-12-14T09:01:04.097368+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/media-bucket.test.ts

## Purpose
Unit tests for the media-bucket adapter's two operations: uploading the committed fixture images to a bucket, and configuring the bucket as a website. They run against an in-memory fake S3 client. The module doc says that behavior against a real server is covered separately in `tests/storage/`.

## Key elements
- **`root` / `beforeEach` / `afterEach`**: build a temp directory holding fixture files and remove it after each test. The files are three fixture images (a seed JPEG, a seed WebP thumbnail nested under a `thumbs/v1` folder, and a system PNG), a non-image README inside the seed folder, and a promoted WebP upload placed beside the fixture folders.
- **`fakeBucket(failHeadWith?)`**: returns `{ objects, client }`. The client is a stubbed `S3Client` whose `send` handles only two commands.
  - `PutObjectCommand` records the key, `ContentType` and `CacheControl` in `objects`.
  - `HeadObjectCommand` resolves if the key exists. Otherwise, or if `failHeadWith` is set, it rejects with an `S3ServiceException` carrying that status, defaulting to 404.
  - Any other command rejects with `unexpected command`.
- **`describe('syncFixtureImages')`** covers four behaviors:
  - It uploads the 3 fixture images under their bucket keys. The content types are `image/jpeg`, `image/webp` and `image/png`, and the cache header is `IMMUTABLE_CACHE_CONTROL`. The result is `{ uploaded: 3, skipped: 0 }`.
  - A second run uploads nothing and returns `{ uploaded: 0, skipped: 3 }`.
  - A missing fixture folder (the system folder removed) is skipped without failing, giving `{ uploaded: 2, skipped: 0 }`.
  - A non-404 head error (503) rejects with `S3ServiceException` and nothing is uploaded.
- **`describe('serveBucketAsWebsite')`**: checks that the first command sent is a `PutBucketWebsiteCommand` with `Bucket` set to `'media'`.

## Relationships
- Exercises `syncFixtureImages` and `serveBucketAsWebsite` from `src/infrastructure/adapters/media-bucket.ts`.
- Imports `IMMUTABLE_CACHE_CONTROL` from `src/infrastructure/adapters/image-store.ts` and asserts that uploads use it.
- Uses `asStub` from `tests/support/stub.ts` (imported as `@tests/stub`) to type the partial `S3Client` fakes as `Pick<S3Client, 'send'>`.

## Notes
- Only the three fixture images are uploaded. The README and the promoted upload are never uploaded. The test comments call the README "not an image, not a fixture" and promoted uploads "the bucket's own business".
- Idempotence is based on `HeadObject`: only a 404 means "upload". Any other error is propagated.
