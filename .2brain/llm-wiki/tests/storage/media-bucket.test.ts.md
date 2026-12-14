---
source: tests/storage/media-bucket.test.ts
source_sha256: 1493021401247bcc03379e57b16f98d410bf00926ccd891f59c3bbacc5e8dac6
context_sha256: 8d6d7a3d41c3169041a6f9e425491de27d894233e3c632eeb4abb93c2fecce00
generated_at: 2026-12-14T08:44:58.709035+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/storage/media-bucket.test.ts

## Purpose
Integration test that runs the media-bucket setup calls against a real Garage S3 server started in a container. It checks that the website endpoint serves nothing until it is switched on, that it then serves a fixture image with the stored headers, and that a second sync uploads nothing. The logic itself is covered by the unit test at `tests/unit/infrastructure/adapters/media-bucket.test.ts`. This file covers what the real server does with the same calls. It runs outside `complete`, via `npm run test:storage`.

## Key elements
- `beforeAll` / `afterAll`: start Garage, build an S3 client, and create a temp public root containing `images/seed/a.jpg`. Teardown stops Garage and removes the temp directory.
- `garage`, `client`, `root`: shared state for all cases (the server, the S3 client, the fixture root).
- `getFromWebsite(key)`: does a GET with `node:http` against `garage.webEndpoint`. It sets `Host: <bucket>.web.garage`, because `fetch` cannot set the Host header. It resolves to the status and headers.
- Test cases in `describe('a fresh media bucket')`:
  - After `syncFixtureImages`, the website returns 404 before it is enabled.
  - After `serveBucketAsWebsite`, the fixture returns 200 with `content-type: image/jpeg` and `cache-control` equal to `IMMUTABLE_CACHE_CONTROL`.
  - A missing key and a folder path (`/images/seed/`) both return 404, never a listing.
  - A second `syncFixtureImages` returns `{ uploaded: 0, skipped: 1 }`.

## Relationships
- `src/infrastructure/adapters/media-bucket.ts`: provides `syncFixtureImages` and `serveBucketAsWebsite`, the functions under test.
- `src/infrastructure/adapters/image-store.ts`: provides `createS3Client`, used to build the client the way the app does, and `IMMUTABLE_CACHE_CONTROL`, the expected cache header.
- `tests/storage/support/garage.ts`: provides `startGarage` and the `TestGarage` type. These give the endpoint, web endpoint, bucket, region, credentials and `stop()`.

## Notes
- The cases depend on order. The first syncs and expects 404, the second enables the website, and the later ones rely on that state and on the earlier upload.
- Requires a container runtime, since Garage is started per run. For that reason it is excluded from the `complete` run.
