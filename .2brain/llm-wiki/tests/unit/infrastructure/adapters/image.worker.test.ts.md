---
source: tests/unit/infrastructure/adapters/image.worker.test.ts
source_sha256: 40694269f6081168123af48c6a5ff076720a8e8393343b538e01722db338e21d
context_sha256: 20cb993e81abc53615b965afb44668ac6e5df5bf9699cee6db17299d9f5af7aa
generated_at: 2026-12-14T13:40:49.445938+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/image.worker.test.ts

## Purpose
Unit tests for the image digest pipeline in `image.worker.ts`. They cover `digestQuarantinedImage` (the shared pipeline), `handleImageDigestJob` (the queue consumer) and `enqueueImageDigest` (called after a module persists a document with a `pendingImageKey`). The tests check the pipeline's decisions, not image encoding or persistence. sharp, the image store, the queue, job dispatch and the cache are all mocked. The file follows the framing of `email.worker.test.ts`: ack, dead-letter or requeue. It adds a fourth case, a writeback that matches no document, which must clean up the files it just promoted.

## Key elements
- **`contentStemOf(owner, digested)`**: computes the expected file stem as `<owner>-<first 24 hex chars of sha256(digested)>`. It mirrors `image.worker.ts#contentStem` and is computed rather than hardcoded, so a change to the hash moves the expectation with it.
- **Module mocks**: `image-store` (`readQuarantined`, `promote`, `putDerivative`, `removeQuarantined`, `remove`), `image` (`digestImage`, `thumbnailImage`), `image-signatures` (`identifyImage`), `queue` (`IMAGE_QUEUE = 'worker.image.digest'`), `job-dispatch` (`dispatchJob`) and `cache` (`invalidateCacheTagsLogged`). Each mocked function has a typed handle named `mocked` plus the function name, such as `mockedPromote` and `mockedDigestImage`.
- **`primeSuccessfulDigest()`**: wires the mocks for a happy-path run. The image identifies as PNG, is digested and thumbnailed, both files are promoted, and quarantine is removed.
- **`beforeEach` / `afterAll`**: clear the mocks, silence the `logger` methods (`warn`, `error`, `info`, `debug`) with spies, and default `remove` and the cache invalidation to resolved. `afterAll` restores all mocks.
- **`describe('digestQuarantinedImage')`**:
  - The happy path reads, identifies, digests, thumbnails from the digested bytes, and promotes both files. It returns `{imageUrl, thumbnailUrl}` and does not remove quarantine.
  - Bytes that don't identify as an accepted format are rejected before `digestImage` runs.
- **`describe('a body that will not decode')`**:
  - A `digestImage` failure surfaces as `UnsupportedImageFormatError`, a permanent failure, and nothing is promoted.
  - `handleImageDigestJob` resolves `false` for such a job and removes the quarantine file.
- **`describe('handleImageDigestJob')`**: registers a writeback resolver that serves only the `products` collection. It tests:
  - A matching writeback acks (`true`), and the quarantine file is cleared afterwards.
  - A writeback that throws rejects and keeps the quarantine file, so a retry can still find the bytes.
  - An `ENOENT` from `promote` or `putDerivative` still rejects, since it is a storage failure to retry.
  - An `ENOENT` on reading quarantine acks without calling the writeback.
  - The collection cache tag (`['products']`) is invalidated after a matching writeback.
  - A writeback that matches nothing removes the promoted file, acks, and does not invalidate the cache.
  - Malformed jobs (missing `collection`, `documentId` or `key`, an empty object, `null`, `undefined`) are refused without digesting.
- The file also imports `enqueueIfImagePending`, `enqueueImageDigest` and `ImageWriteback`. The visible portion does not show tests for the enqueue functions.

## Relationships
- **`image.worker.ts`** is the unit under test. The tests import `digestQuarantinedImage`, `enqueueIfImagePending`, `enqueueImageDigest`, `handleImageDigestJob`, `registerImageWritebackResolver`, `UnsupportedImageFormatError` and `ImageWriteback` from it.
- **`image-store.ts`, `image.ts`, `image-signatures.ts`, `job-dispatch.ts`, `cache.ts`** are replaced with mock factories. The tests assert how the worker calls them.
- **`logger.ts`** is the real logger, with its level methods spied on and silenced.
- **`@infrastructure/adapters/queue`** is not a listed neighbor. It is mocked only to supply `IMAGE_QUEUE`.

## Notes
- The writeback and cache-invalidation behavior is tied to `settleWriteback` in the worker. The cache tag is cleared again after the digest because the enqueuing write already cleared it before the digest ran. Without this, the pre-digest placeholder would survive for the whole TTL.
- Quarantine removal is the caller's job, after a successful writeback. `digestQuarantinedImage` itself never removes it.
- `ENOENT` is treated differently by step. On reading quarantine it is an ack, because the file was reaped during a broker outage. On `promote` or `putDerivative` it is a retryable storage error.
