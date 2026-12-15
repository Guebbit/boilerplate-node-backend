---
source: tests/storage/image-store.contract.test.ts
source_sha256: 28689bbdf71136fceada76631636b881db719bc6eefc734d086299046a925115
context_sha256: 22538dc700a9acc9224dc5fd94a074dba6c04b173df32590595206d44dc82a02
generated_at: 2026-12-14T13:21:57.353647+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/storage/image-store.contract.test.ts

## Purpose
A single behavioural spec run against both `ImageStore` implementations: the filesystem store (over a temp directory) and the S3 store (over a real Garage container). It asserts once what callers may rely on: the URLs `promote` and `putDerivative` return, what `remove` deletes and spares, and which files `reapUnreferenced` may touch. It starts a container, so it runs outside `complete`, via `npm run test:storage`.

## Key elements
- **`Backend` interface**: wraps a store with three helpers the store can't offer itself. `has(key)` checks existence, `put(key)` writes a file behind the store's back, and `read(key)` returns stored bytes. Keys use the store's layout, with an `images/` prefix (for example `images/<name>.png`).
- **`filesystemBackend()`**: creates a temp dir, points `NODE_PUBLIC_PATH` and `NODE_QUARANTINE_PATH` at it through `setEnvironment`, and returns `filesystemImageStore` with a `stop()` that deletes the dir.
- **`s3Backend(garage)`**: builds a path-style `S3Client` for the Garage endpoint and returns `s3ImageStore(config, filesystemImageStore)`. It also returns the raw `client` for inspection. `has` treats a bare 404 as "absent" and rethrows any other error.
- **`beforeAll` / `afterAll`**: start Garage and both backends, then stop the temp dir and Garage.
- **`describe.each` over `filesystem` and `s3`**, with a per-case `stem()` that generates unique names. The cases are:
  - `promote` returns `/images/<name>.png` and keeps the bytes.
  - `putDerivative` returns `/images/thumbs/v1/<name>.webp`.
  - `remove` deletes the image and its thumbnail and returns `true`.
  - `remove` returns `false` for a missing image.
  - `remove` leaves seed fixtures, path-traversal URLs, foreign URLs and `undefined` alone, returning `false`.
  - `reapUnreferenced` removes unreferenced files and keeps referenced ones, for originals and thumbnails, and reports counts in `originals.reaped` and `thumbnails.reaped`.
  - `reapUnreferenced` never touches `images/seed` or `images/system`.
  - `reapUnreferenced` spares files younger than the grace period.
- **"on the wire" suite (S3 only)**: checks that promoted images and thumbnails get the `image/webp` content type and `Cache-Control: public, max-age=31536000, immutable`.

## Relationships
- `src/infrastructure/adapters/image-store.ts`: the code under test. It supplies `filesystemImageStore`, `s3ImageStore` and the `ImageStore` type.
- `tests/storage/support/garage.ts`: `startGarage()` and `TestGarage` provide the container's endpoint, region, bucket, credentials and `stop()`.
- `tests/support/environment.ts`: `setEnvironment` sets the filesystem store's public and quarantine paths. It is imported as `@tests/environment`.

## Notes
- Stores and the Garage server are shared by every case, so names must be unique (`stem()`).
- The S3 store is constructed with `filesystemImageStore` as its second argument. The spec doesn't say what the S3 store uses it for.
- The client sets `requestChecksumCalculation` and `responseChecksumValidation` to `WHEN_REQUIRED`.
- The filesystem backend's environment is set once in `beforeAll`, so it applies to the whole file.
- `reapUnreferenced` counts are asserted with `>= 1`, because the store is shared with other cases.
