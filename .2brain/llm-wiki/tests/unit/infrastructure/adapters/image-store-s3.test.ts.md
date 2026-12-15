---
source: tests/unit/infrastructure/adapters/image-store-s3.test.ts
source_sha256: a345cba2190f3af21583fa99076bc8535b934cf76e91a7ef08787cda01b50776
context_sha256: 664c3e93673d6143e7ccd7d396c10b94f466fbb244be5c0b4b9043a29ff8eca9
generated_at: 2026-12-14T13:40:06.091779+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/image-store-s3.test.ts

## Purpose
Unit tests for the S3 image store's own logic: listing pages, answering whether a delete actually removed something, reaping unreferenced objects, and choosing a driver. They run against an in-memory fake bucket instead of a real server. The module doc says what the real server does with the same calls is covered in `tests/storage/`.

## Key elements
- `PAGE` (2): the listing page size. It is small so a few keys exercise paging.
- `fakeBucket()`: an in-memory S3 stub whose `send` handles `PutObjectCommand`, `HeadObjectCommand`, `DeleteObjectCommand`, `DeleteObjectsCommand` and `ListObjectsV2Command`. Any other command rejects.
  - A head request on a missing key rejects with a 404 `S3ServiceException` (`NotFound`).
  - Listing honours `Prefix`, `Delimiter: '/'` (only the immediate level) and a continuation token. The token is the last key returned.
  - It exposes `objects`, `sent` (every command received) and `refused`. `DeleteObjects` reports keys in `refused` as `AccessDenied` in `Errors` and leaves them in the bucket.
- `storeOver()`: builds `createS3ImageStore(client, 'media', filesystemImageStore)`, so the local store handles quarantine.
- `anObject()`: an object dated 1970, so no grace period spares it.
- `describe('createS3ImageStore')` cases:
  - Writes carry the mime type and `public, max-age=31536000, immutable`. The tests check the stored keys for a promoted original and for a derivative.
  - `remove` of a missing image returns `false` and sends no `DeleteObjectCommand`.
  - `remove` returns `false` rather than rejecting when the server fails, and logs `Could not delete a stored image.` through the logger's error method.
  - `reapUnreferenced` follows continuation tokens across pages. Given 5 objects and a keep-set of one name, it returns `originals: { checked: 5, reaped: 4 }`.
  - It spares objects younger than the grace period and objects with no `LastModified`.
  - A delete the server refuses is not counted as reaped, and the logger's warn method is called with the key and code.
  - Listing uses a delimiter, so `images/seed/` and `images/system/` are never candidates.
  - The quarantine methods (`quarantine`, `readQuarantined`, `removeQuarantined`) are passed through to the store that was supplied.
- `describe('imageStore, by driver')` cases:
  - With the local driver, `imageStore.remove` delegates to `filesystemImageStore.remove`.
  - With `NODE_MEDIA_DRIVER: 's3'` and no `NODE_MEDIA_S3_ENDPOINT`, using `imageStore` throws an error naming that variable.

## Relationships
- `src/infrastructure/adapters/image-store.ts`: the code under test (`createS3ImageStore`, `filesystemImageStore`, `imageStore`, `ImageStore`).
- `src/infrastructure/adapters/logger.ts`: the `logger` export is spied on and its calls asserted.
- `src/domain-primitives/time.ts`: supplies `HOUR_MS` for the grace period.
- `tests/support/stub.ts`: `asStub` casts the fake `{ send }` to `Pick<S3Client, 'send'>`.
- `tests/support/environment.ts`: `setEnvironment` sets the driver and endpoint variables (imported as `@tests/environment`).
- `src/infrastructure/adapters/cache.ts`, `src/modules/audit-logs/tests/integration/repository.test.ts` and `tests/unit/scripts/docs/document-facts.test.ts` are graph neighbors, but this file does not import them or refer to them.

## Notes
- `anObject()` is a `const` declared after the first `describe` block. This is safe because the tests only run after the module has been evaluated.
- The driver tests rely on `imageStore` reading the environment lazily, since `setEnvironment` is called after import and the store is expected to throw on use.
- `jest.spyOn` mocks are restored by hand with `mockRestore()` and not in a hook.
