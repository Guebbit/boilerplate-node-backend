---
source: tests/unit/infrastructure/adapters/image-store-s3.test.ts
source_sha256: a345cba2190f3af21583fa99076bc8535b934cf76e91a7ef08787cda01b50776
context_sha256: 8bb85791c113fa6ae7a7a991b6e886f85418e2ce4fdf862816c1c7793d2e6785
generated_at: 2026-12-19T06:34:18.275988+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/image-store-s3.test.ts

## Purpose
Unit tests for the S3 image store's own logic: listing pagination, reporting only deletions that actually happened, grace-period reaping, and the driver switch. They run against an in-memory fake bucket rather than a real server. Behavior against a real S3 server is covered separately in `tests/storage/`.

## Key elements
- `PAGE` (= 2): the listing page size. It is small so that a few keys exercise paging.
- `fakeBucket()`: an in-memory stand-in for `S3Client.send`. It handles `PutObjectCommand`, `HeadObjectCommand`, `DeleteObjectCommand`, `DeleteObjectsCommand` and `ListObjectsV2Command`, and rejects any other command. It returns `objects`, `sent` (a record of every command), `refused` (keys that `DeleteObjects` reports as `AccessDenied` in `Errors` and leaves in the bucket) and `client`.
  - `HeadObjectCommand` on a missing key rejects with a 404 `NotFound` `S3ServiceException`.
  - Listing honours `Prefix`, `Delimiter: '/'` (flat keys only) and a continuation token. The token is the last key returned, as in S3.
- `storeOver()`: builds a store with `createS3ImageStore(client, 'media', filesystemImageStore)`, so the local store acts as the quarantine.
- `anObject()`: a fake object dated 1970, old enough that no grace period spares it. It is declared after the first `describe`.
- `describe('createS3ImageStore')` cases:
  - Writes carry the mime type and `public, max-age=31536000, immutable`. Keys include `images/abc.jpg` and a derivative key under `images/thumbs/`, with type `image/webp`.
  - `remove` returns `false` and sends no `DeleteObjectCommand` when the image is missing.
  - `remove` returns `false` and logs `Could not delete a stored image.` when the server fails, instead of rejecting.
  - `reapUnreferenced` follows continuation tokens through the whole listing.
  - `reapUnreferenced` spares objects younger than the grace period, and objects with no `LastModified`.
  - A delete the server refuses is not counted as reaped, and a warning is logged with the key and code.
  - Listing uses a delimiter, so `images/seed/` and `images/system/` are never reap candidates.
  - The three quarantine methods (`quarantine`, `readQuarantined`, `removeQuarantined`) are delegated to the store passed in.
- `describe('imageStore, by driver')`:
  - With the local driver, `imageStore` delegates to `filesystemImageStore`.
  - With `NODE_MEDIA_DRIVER=s3` and no `NODE_MEDIA_S3_ENDPOINT`, `imageStore.remove` throws an error naming that variable.

## Relationships
- `@infrastructure/adapters/image-store` (`src/infrastructure/adapters/image-store.ts`): the module under test. It supplies `createS3ImageStore`, `filesystemImageStore`, `imageStore` and the `ImageStore` type.
- `src/infrastructure/adapters/logger.ts`: the `logger` is spied on and silenced to assert the error and warning log calls.
- `src/domain-primitives/time.ts`: supplies `HOUR_MS`, used as the reaping grace period.
- `tests/support/environment.ts`: `setEnvironment` sets the driver and endpoint variables for the driver-switch test.
- `tests/support/stub.ts`: `asStub` casts partial objects to `Pick<S3Client, 'send'>`.
- `src/infrastructure/adapters/cache.ts`, `tests/unit/scripts/ci/known-until.test.ts` and `tests/unit/scripts/docs/document-facts.test.ts`: graph neighbors with no visible interaction in this file.

## Notes
- Real-server behavior lives in `tests/storage/`; this file only checks the store's own logic against the fake.
- Spies on `logger` and `filesystemImageStore.remove` are restored manually with `mockRestore()` at the end of each test.
