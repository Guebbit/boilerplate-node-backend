---
source: tests/unit/infrastructure/adapters/image-store-s3.test.ts
source_sha256: a345cba2190f3af21583fa99076bc8535b934cf76e91a7ef08787cda01b50776
context_sha256: 1a1831660fe9129749da6626a3167303b56f0191760fab2c354a050cf9d4cb16
generated_at: 2026-12-14T08:58:12.940518+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/image-store-s3.test.ts

## Purpose
Unit tests for the S3 image store's own logic: listing pagination, reporting a delete only when something existed, handling refused or failed deletes, and the driver switch (`local` vs `s3`). They run against an in-memory fake bucket. How a real S3 server behaves with the same calls is covered separately in `tests/storage/`.

## Key elements
- `PAGE` — page size of 2 for the fake listing, so a few keys exercise paging.
- `fakeBucket()` — in-memory bucket exposing `objects`, `sent` (every command received), `refused` (keys that `DeleteObjects` rejects), and a `client` stubbed with only `send`. It handles `PutObjectCommand`, `HeadObjectCommand` (404 `S3ServiceException` when missing), `DeleteObjectCommand`, `DeleteObjectsCommand` (refused keys returned in `Errors` as `AccessDenied` and left in place), and `ListObjectsV2Command`. Listing honours `Prefix`, `Delimiter: '/'` and a continuation token that is the last key returned. Any other command rejects.
- `storeOver()` — builds `createS3ImageStore(client, 'media', filesystemImageStore)` over a fresh fake bucket, so the local store acts as the quarantine.
- `anObject()` — a fake object dated at epoch 0, so no grace period spares it. It is declared after the first `describe` but only used inside tests.
- `describe('createS3ImageStore')` covers:
  - Writes carry the mime type and `public, max-age=31536000, immutable`. Derivatives are stored at `images/thumbs/v1/<id>.webp` as `image/webp`.
  - `remove` returns `false` and sends no `DeleteObjectCommand` for a missing image.
  - `remove` returns `false`, and logs via the logger's `error` method ("Could not delete a stored image."), when the server fails.
  - `reapUnreferenced` follows the continuation token across pages (5 checked, 4 reaped, the referenced one kept).
  - `reapUnreferenced` spares objects younger than the grace period and objects with no age.
  - A refused delete is not counted as reaped and is reported through the logger's `warn` method with its key and code.
  - Listing with a delimiter keeps `images/seed/` and `images/system/` out of the candidates.
  - The three quarantine methods (`quarantine`, `readQuarantined`, `removeQuarantined`) are delegated to the store passed in.
- `describe('imageStore, by driver')` covers:
  - With the local driver, `imageStore.remove` delegates to `filesystemImageStore.remove`.
  - With `NODE_MEDIA_DRIVER: 's3'` and no `NODE_MEDIA_S3_ENDPOINT`, building the store throws an error mentioning that variable.

## Relationships
- `src/infrastructure/adapters/image-store.ts` — the unit under test (`createS3ImageStore`, `filesystemImageStore`, `imageStore`, the `ImageStore` type).
- `src/infrastructure/adapters/logger.ts` — the exported `logger` is spied on to check failure and refusal reporting.
- `src/domain-primitives/time.ts` — `HOUR_MS` is the grace period passed to `reapUnreferenced`.
- `tests/support/stub.ts` — `asStub` types the fake `send`-only S3 client.
- `tests/support/environment.ts` — `setEnvironment` sets the driver and endpoint variables for the driver-switch tests.
- `src/infrastructure/adapters/cache.ts` and `tests/unit/scripts/docs/document-facts.test.ts` — graph neighbors with no direct interaction visible in this file.

## Notes
- The fake's continuation token is the last key returned, as in S3, so deleting objects between pages does not shift the listing.
- The imports use `@tests/environment` and `@tests/stub`, which resolve to the files under `tests/support/`.
- The "server fails" test mocks the logger's `error` method and restores it manually. The refused-delete test does the same with `warn`.
