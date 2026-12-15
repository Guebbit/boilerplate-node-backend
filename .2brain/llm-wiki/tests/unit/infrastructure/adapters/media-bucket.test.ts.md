---
source: tests/unit/infrastructure/adapters/media-bucket.test.ts
generated_at: 2026-12-14T13:43:19.479315+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/media-bucket.test.ts

## Purpose
Unit tests for the media-bucket adapter. They cover what a media bucket is given once: its website configuration and the committed fixture images. The tests run against an in-memory fake S3 bucket. The module doc says that what a real server does with the same calls is covered in `tests/storage/`.

## Key elements
- **`root` / `beforeEach` / `afterEach`**: create a temp directory (`media-bucket-` prefix) as the public root, then remove it after each test. The setup writes placeholder files under it:
  - three fixture images: an `a.jpg` and a `thumbs/v1/a.webp` under a `seed` folder, and a `pending.png` under a `system` folder (all inside an `images` folder).
  - a README inside the `seed` folder, which is not an image.
  - a promoted `.webp` upload placed directly in `images`, beside the fixture folders. The test comments call it the bucket's own business.
- **`fakeBucket(failHeadWith?)`**: returns `{ objects, client }`. The client is an `S3Client` stub, built with `asStub`, that handles only `PutObjectCommand` and `HeadObjectCommand`.
  - `PutObjectCommand` records each key with its `ContentType` and `CacheControl`.
  - `HeadObjectCommand` resolves if the key exists. Otherwise it rejects with an `S3ServiceException` carrying status 404.
  - If `failHeadWith` is set, every head call rejects with that status.
  - Any other command rejects with `unexpected command`.
- **`describe('syncFixtureImages')`** has four tests:
  - It uploads the three fixture images under their bucket keys. Content types are `image/jpeg`, `image/webp` and `image/png`, and cache control is `IMMUTABLE_CACHE_CONTROL`. The result is `{ uploaded: 3, skipped: 0 }`. The README and the promoted upload are not uploaded.
  - A second run uploads nothing and returns `{ uploaded: 0, skipped: 3 }`.
  - A missing fixture folder (the `system` folder removed) is tolerated and gives `{ uploaded: 2, skipped: 0 }`.
  - A non-404 head error (503) makes the call reject with `S3ServiceException`, and nothing is uploaded.
- **`describe('serveBucketAsWebsite')`**: checks that it sends a `PutBucketWebsiteCommand` whose `Bucket` input is the bucket name it was given (`'media'`).

## Relationships
- **`src/infrastructure/adapters/media-bucket.ts`**: the module under test. It supplies `syncFixtureImages(client, bucket, root)` and `serveBucketAsWebsite(client, bucket)`.
- **`src/infrastructure/adapters/image-store.ts`**: supplies `IMMUTABLE_CACHE_CONTROL`, which the tests expect on uploaded objects.
- **`tests/support/stub.ts`**: supplies `asStub`, imported as `@tests/stub`. It casts the partial `send`-only client to `Pick<S3Client, 'send'>`.

## Notes
- The fake distinguishes commands with `instanceof` against the real AWS SDK command classes.
- Not-found is modelled as an `S3ServiceException` with HTTP status 404. The error test uses 503 to confirm that only a not-found result leads to an upload.
- The tests only assert on the fixture folders actually created in the temp root. They don't say how the module chooses which folders to scan.
