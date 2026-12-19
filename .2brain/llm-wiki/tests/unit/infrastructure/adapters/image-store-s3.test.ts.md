---
source: tests/unit/infrastructure/adapters/image-store-s3.test.ts
source_sha256: a345cba2190f3af21583fa99076bc8535b934cf76e91a7ef08787cda01b50776
context_sha256: 8bb85791c113fa6ae7a7a991b6e886f85418e2ce4fdf862816c1c7793d2e6785
generated_at: 2026-12-19T04:46:30.036392+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/image-store-s3.test.ts

## Purpose
Unit tests for the S3 image store's own logic: listing pagination, the "delete only what exists" answer, grace-period reaping, and the driver switch. They run against an in-memory fake bucket instead of a real server. Behavior against a real S3 server is covered separately in `tests/storage/`.

## Key elements
- `PAGE` — listing page size (2), small so a few keys exercise paging.
- `fakeBucket()` — in-memory stand-in for `S3Client.send`. It handles Put, Head (404 `S3ServiceException` when the key is missing), Delete, DeleteObjects and ListObjectsV2.
  - It exposes `objects`, `sent` (every command received), `refused` (keys that `DeleteObjects` reports in `Errors` as `AccessDenied` and keeps) and `client`.
  - Listing honours `Prefix`, `Delimiter: '/'` and the continuation token. The token is the last key returned.
- `storeOver()` — builds `createS3ImageStore(client, 'media', filesystemImageStore)` over a fake bucket, with the local store as quarantine.
- `anObject()` — a fake object dated 1970, so no grace period spares it.
- `describe('createS3ImageStore')` covers:
  - Writes carry the mime type and `public, max-age=31536000, immutable`. `promote` writes a `.jpg` original under `images/`, and `putDerivative` writes a `.webp` thumbnail under `images/thumbs/`.
  - `remove` returns `false` and sends no delete for a missing image.
  - `remove` returns `false` and logs an error ("Could not delete a stored image.") when the server fails.
  - `reapUnreferenced` follows the continuation token to the end of the listing and reports `originals: { checked, reaped }`.
  - Objects younger than the grace period, or with no age, are spared.
  - A refused delete is not counted and is logged as a warning (`key`, `code`).
  - Listing with a delimiter keeps `images/seed/` and `images/system/` from being candidates.
  - `quarantine`, `readQuarantined` and `removeQuarantined` are delegated to the store passed in.
- `describe('imageStore, by driver')` covers:
  - The local driver delegates to `filesystemImageStore`.
  - Setting `NODE_MEDIA_DRIVER: 's3'` without `NODE_MEDIA_S3_ENDPOINT` throws an error naming that variable.

## Relationships
- `src/infrastructure/adapters/image-store.ts` — the code under test (`createS3ImageStore`, `filesystemImageStore`, `imageStore`, `ImageStore`).
- `src/infrastructure/adapters/logger.ts` — the `logger` is spied on (error and warn) to check failure reporting.
- `src/domain-primitives/time.ts` — `HOUR_MS` is the grace period passed to `reapUnreferenced`.
- `tests/support/environment.ts` — `setEnvironment` switches the media driver settings.
- `tests/support/stub.ts` — `asStub` types the partial `S3Client` fake.
- `src/infrastructure/adapters/cache.ts`, `tests/unit/scripts/ci/known-until.test.ts` and `tests/unit/scripts/docs/document-facts.test.ts` are graph neighbors. This file shows no direct interaction with them.

## Notes
- `anObject` is a `const` defined after the first `describe` block. This works because the tests only run later.
- The fake's listing filters by `key > after`, so a delete between pages shifts nothing. This mimics S3's key-based token.
- In the unreferenced-reap tests, the set passed to `reapUnreferenced` holds bare filenames, while the fake bucket stores the keys under `images/`.
- Spies are restored manually with `mockRestore()` at the end of each test.
