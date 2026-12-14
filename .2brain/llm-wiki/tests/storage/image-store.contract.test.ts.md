---
source: tests/storage/image-store.contract.test.ts
source_sha256: 28689bbdf71136fceada76631636b881db719bc6eefc734d086299046a925115
context_sha256: 22538dc700a9acc9224dc5fd94a074dba6c04b173df32590595206d44dc82a02
generated_at: 2026-12-14T08:44:52.360417+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/storage/image-store.contract.test.ts

## Purpose
A single behavioural contract spec for `ImageStore`, run against both implementations: the filesystem store (over a temp directory) and the S3 store (over a real Garage container). Anything a caller may rely on, such as the url `promote` returns, what `remove` deletes and spares, and which files a sweep may touch, is asserted once and must hold for both. It starts a container, so it runs under `npm run test:storage` and not in `complete`.

## Key elements
- `Backend` interface: wraps a store plus three helpers the store itself cannot offer: `has(key)`, `put(key)` (writes a file behind the store's back, e.g. a fixture or orphan) and `read(key)`. Keys follow the store's layout, with originals under `images/` and thumbnails under `images/thumbs/v1/`.
- `filesystemBackend()`: creates a temp dir, points `NODE_PUBLIC_PATH` and `NODE_QUARANTINE_PATH` at it via `setEnvironment`, and returns `filesystemImageStore` with a `stop()` that deletes the dir.
- `s3Backend(garage)`: builds an `S3Client` (path-style, checksums only `WHEN_REQUIRED`) for direct inspection, and an `s3ImageStore` over the Garage bucket with `filesystemImageStore` passed as the second argument. `has` treats only a 404 as "absent" and rethrows other errors.
- `beforeAll` / `afterAll`: start Garage and build both backends, then stop both.
- `describe.each` over `filesystem` and `s3`, with a per-case unique `stem()`. It covers:
  - `promote` returns `/images/<name>.png` and keeps the bytes.
  - `putDerivative` returns `/images/thumbs/v1/<name>.webp`.
  - `remove` deletes the image and its thumbnail and returns `true`, or `false` if the image is absent.
  - `remove` leaves seed fixtures, `..` traversal paths, foreign urls and `undefined` alone, returning `false` for each.
  - `reapUnreferenced(keepSet, graceMs)`: removes unreferenced originals and thumbnails, keeps referenced ones, never touches `images/seed` or `images/system`, and spares files younger than the grace period.
- "on the wire" `describe` (S3 only): checks that promoted originals and thumbnails carry the right `ContentType` and `CacheControl: public, max-age=31536000, immutable`.

## Relationships
- `src/infrastructure/adapters/image-store.ts`: the code under test. It supplies `filesystemImageStore`, `s3ImageStore` and the `ImageStore` type.
- `tests/storage/support/garage.ts`: supplies `startGarage()` and the `TestGarage` type (endpoint, region, bucket, credentials, `stop`).
- `tests/support/environment.ts`: imported as `@tests/environment`. Its `setEnvironment` sets the filesystem store's public and quarantine paths.

## Notes
- Both stores are shared across all cases, so names are made unique with a counter plus a base-36 timestamp. Sweep assertions on counts use `>= 1` because other cases' files may also be swept.
- The sweep cases pass a grace period of `0`, except the young-file case, which uses `3_600_000` ms.
- Backends are accessed through thunks (`() => directory`) because they are only created in `beforeAll`.
