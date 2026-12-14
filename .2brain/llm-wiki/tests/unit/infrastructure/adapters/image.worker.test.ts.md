---
source: tests/unit/infrastructure/adapters/image.worker.test.ts
source_sha256: 40694269f6081168123af48c6a5ff076720a8e8393343b538e01722db338e21d
context_sha256: 20cb993e81abc53615b965afb44668ac6e5df5bf9699cee6db17299d9f5af7aa
generated_at: 2026-12-14T08:58:54.796204+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/image.worker.test.ts

## Purpose
Unit tests for the image digest pipeline in `image.worker.ts`: `digestQuarantinedImage` (the shared pipeline), `handleImageDigestJob` (the queue consumer) and `enqueueImageDigest`/`enqueueIfImagePending`. It checks the pipeline's decisions: ack, dead-letter, requeue, plus a writeback that matches no document. Sharp, the store and the queue are all mocked, so image encoding and persistence are not under test.

## Key elements
- **`contentStemOf(owner, digested)`**: recomputes the expected file stem as `owner-` plus the first 24 hex chars of the SHA-256 of the digested bytes. It is derived rather than hardcoded, so a change to the hash or its length moves the expectation with it.
- **Module mocks**: mock `image-store` (`readQuarantined`, `promote`, `putDerivative`, `removeQuarantined`, `remove`), `image` (`digestImage`, `thumbnailImage`), `image-signatures` (`identifyImage`), `queue` (`IMAGE_QUEUE`), `job-dispatch` (`dispatchJob`) and `cache` (`invalidateCacheTagsLogged`).
- **`mocked*` constants**: typed `jest.Mock` handles on each mocked function.
- **`primeSuccessfulDigest()`**: sets up a happy path. The image identifies as PNG, digest and thumbnail succeed, and `promote` and `putDerivative` resolve with the image and thumbnail URLs the tests then expect.
- **`beforeEach` / `afterAll`**: clear mocks, silence the logger methods (`warn`, `error`, `info`, `debug`), default `remove` and cache invalidation to resolved, and restore all mocks at the end.
- **`describe('digestQuarantinedImage')`**:
  - The happy path reads, identifies, digests, thumbnails from the digested bytes, then promotes both. It does not remove quarantine.
  - Bytes that do not identify as an accepted format are rejected before `digestImage` is called.
- **`describe('a body that will not decode')`**: a `digestImage` failure becomes `UnsupportedImageFormatError`, a permanent failure with nothing promoted. The job handler returns `false` and removes the quarantine file.
- **`describe('handleImageDigestJob')`**: uses a `writeback` mock registered through `registerImageWritebackResolver`, which resolves only for the `products` collection. Cases covered:
  - A matching writeback returns `true`, passes the URLs to the writeback and leaves `remove` uncalled.
  - The quarantine file is cleared after the writeback lands, and kept if the writeback throws.
  - An ENOENT from `promote` or `putDerivative` still rejects, since it is a storage failure to retry.
  - A job whose quarantine file is already gone (ENOENT on read) is acked without a writeback.
  - A matching writeback invalidates the `['products']` cache tag.
  - A writeback that matches nothing removes the promoted image via `remove`, still acks, and skips cache invalidation.
  - Malformed jobs (missing `collection`, `documentId` or `key`, an empty job, `null`, `undefined`) are refused without digesting.

## Relationships
- **`image.worker.ts`**: the module under test. It supplies `digestQuarantinedImage`, `enqueueIfImagePending`, `enqueueImageDigest`, `handleImageDigestJob`, `registerImageWritebackResolver`, `UnsupportedImageFormatError` and the `ImageWriteback` type.
- **`image-store.ts`, `image.ts`, `image-signatures.ts`, `job-dispatch.ts`, `cache.ts`**: fully replaced by Jest mock stubs. The tests assert how the worker calls them.
- **`logger.ts`**: the real `logger` is imported and its methods are spied on and silenced.
- **`@infrastructure/adapters/queue`**: mocked to supply only `IMAGE_QUEUE`.

## Notes
- The header says this file mirrors `email.worker.test.ts`'s three-outcome contract (ack / dead-letter / requeue) and adds a fourth case, a writeback matching no document. That case must clean up promoted files on both the queued and the inline path (see `settleWriteback`).
- The quarantine file is deleted only after the writeback succeeds, so a transient database failure can be retried.
- Cache invalidation after the writeback is needed because the enqueuing write already cleared the tag before the digest ran. A response re-warmed in between would otherwise keep the placeholder image for the whole TTL.
