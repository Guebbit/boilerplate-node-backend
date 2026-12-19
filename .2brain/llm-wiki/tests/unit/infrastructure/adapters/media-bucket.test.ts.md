---
source: tests/unit/infrastructure/adapters/media-bucket.test.ts
generated_at: 2026-12-19T06:35:09.581859+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/media-bucket.test.ts

## Purpose
Unit tests for the media-bucket adapter. They check what a bucket is given once: its website configuration, and the committed fixture images. All tests run against an in-memory fake S3 bucket. Behavior against a real server is covered separately in `tests/storage/`.

## Key elements
- **`root` + `beforeEach`/`afterEach`**: create a temp directory as the public root, then remove it after each test. It holds three fixture images under `images/`: in the `seed` folder `a.jpg` and `thumbs/v1/a.webp`, and in the `system` folder `pending.png`. It also holds two decoys that must not be uploaded: a README in the `seed` folder (not an image) and a promoted `.webp` sitting directly under `images/` (a promoted upload, "the bucket's own business").
- **`fakeBucket(failHeadWith?)`**: an in-memory `Pick<S3Client, 'send'>` stub built with `asStub`.
  - `PutObjectCommand` records the key's `ContentType` and `CacheControl` in a map.
  - `HeadObjectCommand` resolves if the key exists, otherwise rejects with an `S3ServiceException` carrying status 404.
  - If `failHeadWith` is set, every head call rejects with that status.
  - Any other command rejects with `unexpected command`.
  - It returns `{ objects, client }`.
- **`syncFixtureImages` tests**:
  - Uploads all three fixture images under their relative keys. Content types are `image/jpeg`, `image/webp` and `image/png`, and the cache header is `IMMUTABLE_CACHE_CONTROL`. The result is `{ uploaded: 3, skipped: 0 }`.
  - A second run uploads nothing and returns `{ uploaded: 0, skipped: 3 }`.
  - A missing fixture folder (the `system` folder) is tolerated and gives `{ uploaded: 2, skipped: 0 }`.
  - A non-404 head error (503) rejects with `S3ServiceException`, and nothing is uploaded.
- **`serveBucketAsWebsite` test**: sends a `PutBucketWebsiteCommand` whose `Bucket` input is `'media'`.

## Relationships
- Imports `syncFixtureImages` and `serveBucketAsWebsite` from `src/infrastructure/adapters/media-bucket.ts`, the code under test.
- Imports `IMMUTABLE_CACHE_CONTROL` from `src/infrastructure/adapters/image-store.ts` to assert the upload cache header.
- Uses `asStub` from `tests/support/stub.ts` (imported as `@tests/stub`) to type the fake S3 client.

## Notes
- Sync decides whether to upload from a `HeadObject` call. Only a 404 means "upload"; any other error is rethrown.
- The temp directory is outside the repo, so the real committed fixtures are never read.
- Tests send real AWS SDK command classes to the fake and branch on `instanceof`.
