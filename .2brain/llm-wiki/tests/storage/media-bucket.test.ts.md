---
source: tests/storage/media-bucket.test.ts
source_sha256: 1493021401247bcc03379e57b16f98d410bf00926ccd891f59c3bbacc5e8dac6
context_sha256: 8d6d7a3d41c3169041a6f9e425491de27d894233e3c632eeb4abb93c2fecce00
generated_at: 2026-12-14T13:22:03.656498+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/storage/media-bucket.test.ts

## Purpose
Integration test that exercises the media-bucket helpers against a real Garage (S3-compatible) server. It checks what the server actually does with the calls: the website endpoint is off until enabled, it then serves a fixture image with the stored headers, and a repeat sync uploads nothing. The logic itself is covered by the unit test in `tests/unit/infrastructure/adapters/media-bucket.test.ts`. This file runs outside `complete`, via `npm run test:storage`, because it starts a container.

## Key elements
- `beforeAll` / `afterAll`: start Garage with `startGarage()`, build an S3 client with `createS3Client`, and create a temp public root containing `images/seed/a.jpg`. Teardown stops Garage and removes the temp directory.
- `getFromWebsite(key)`: sends a GET to `garage.webEndpoint` with the `Host` header `<bucket>.web.garage`. It uses `node:http` because `fetch` can't set `Host`. It returns the status and headers.
- Test cases in the `a fresh media bucket` suite. They run in order and depend on each other:
  1. After `syncFixtureImages`, the website returns 404 because the website isn't enabled yet.
  2. After `serveBucketAsWebsite`, the fixture returns 200 with `content-type: image/jpeg` and `cache-control` equal to `IMMUTABLE_CACHE_CONTROL`.
  3. A missing key and a folder path (`/images/seed/`) both return 404, never a listing.
  4. A second `syncFixtureImages` returns `{ uploaded: 0, skipped: 1 }`.

## Relationships
- `src/infrastructure/adapters/image-store.ts`: supplies `createS3Client` and `IMMUTABLE_CACHE_CONTROL`, which the test uses to build the client and check the cache header.
- `src/infrastructure/adapters/media-bucket.ts`: supplies `syncFixtureImages` and `serveBucketAsWebsite`, the functions under test.
- `tests/storage/support/garage.ts`: supplies `startGarage` and the `TestGarage` type. The test reads `endpoint`, `webEndpoint`, `bucket`, `region`, `accessKeyId`, `secretAccessKey` and `stop()` from it.

## Notes
- The cases share one Garage instance and one bucket, and each relies on state left by the one before it (the first sync, then the website switch-on). Don't reorder them or run them in isolation.
- Needs a container runtime, so it isn't part of the regular `complete` run.
