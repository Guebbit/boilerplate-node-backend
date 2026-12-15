---
source: src/infrastructure/adapters/image.worker.ts
source_sha256: ee8b5ed81f386ed80c56dd75ef80c7656dbaff7d2ec1c7567bc3f06254fd079f
context_sha256: 1ec913d79ef208064edffb4da14f5538afd6c6b79a0f064278ca374e2b66ecc8
generated_at: 2026-12-14T10:32:37.419245+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/image.worker.ts

## Purpose
Turns a quarantined image upload into a promoted original plus a thumbnail, then writes the resulting URLs back onto the waiting document. One pipeline, `digestQuarantinedImage`, is shared by the queued worker (`handleImageDigestJob`) and the no-broker inline path (`enqueueImageDigest`). The file sits below `@kernel`/`@modules` and can't import them, so the writeback is an inverted port that `src/app/workers.ts` registers at boot.

## Key elements
- `IMAGE_QUEUE`: re-exported from `queue.ts` for the worker registry.
- `digestQuarantinedImage(key, owner)`: reads the quarantined file, identifies its mime, and digests (re-encodes) it. It then thumbnails the digested bytes and promotes both the original and the thumbnail under a shared stem. It returns `DigestedImageUrls`. It leaves the quarantine file in place so a retry can read it again.
- `UnsupportedImageFormatError`: a permanent failure, thrown for a wrong signature or for bytes that fail to decode. Any other rejection is treated as transient and retried.
- `QuarantineGoneError`: thrown only when reading the quarantined file hits `ENOENT`. The job handler acknowledges it, since no retry can recover the bytes.
- `contentStem(owner, digested)`: builds `<owner>-<first 24 hex chars of the sha256 of the re-encoded bytes>`. Salting by `owner` makes retries of the same document converge on the same file. It also stops one document's stale-run cleanup from deleting another document's identical image.
- `DigestedImageUrls`: `{ imageUrl, thumbnailUrl }`.
- `ImageWriteback`: type of a module's writeback, `(documentId, key, urls) => Promise<boolean>`. `true` means the document now holds the urls, including when a duplicate run already wrote them. `false` makes the caller delete the promoted files.
- `registerImageWritebackResolver(resolver)`: installs the `collection -> ImageWriteback | undefined` lookup. It is called once at boot, and until then the resolver is `undefined`.
- `settleWriteback(...)`: calls the writeback, then removes the quarantine file (best-effort) and clears the collection's cache tag. It is shared by the worker and inline paths. The file continues beyond the visible portion, so the exact cleanup branch for an unmatched writeback isn't covered here.
- `REENCODABLE_MIMES` / `isReencodableMime`: the set of formats `digestImage` can re-encode, built from `imageRuleData.formats` entries with `reencodable: true`.

## Relationships
- `src/app/workers.ts`: supplies the writeback resolver at boot, built from `resolveImageTargets(enabledModules)`, and uses the `IMAGE_QUEUE` re-export.
- `src/infrastructure/adapters/image-store.ts`: provides `readQuarantined`, `promote`, `putDerivative` and `removeQuarantined`.
- `src/infrastructure/adapters/image.ts`: provides `digestImage`, `thumbnailImage` and the `ReencodableImageMime` type.
- `src/infrastructure/adapters/image-signatures.ts`: `identifyImage` detects the mime from the raw bytes.
- `src/infrastructure/adapters/queue.ts`: owns `IMAGE_QUEUE`.
- `src/infrastructure/adapters/job-dispatch.ts` (`dispatchJob`) and `src/infrastructure/adapters/cache.ts` (`invalidateCacheTagsLogged`) are imported here. `cache.ts` is used to clear the collection cache tag after a successful writeback.
- `src/infrastructure/adapters/logger.ts`: imported for logging.
- `src/infrastructure/http/middlewares/upload.ts`: calls the pipeline synchronously with the quarantine key as `owner` when there is no broker, before a document exists.

## Notes
- Error classification drives retry behavior. Decode failures are permanent, while storage and DB failures stay plain throws so `consumeFromQueue` retries them.
- The quarantine file is deliberately not removed by the digest itself. It is removed only after the writeback succeeds.
- A duplicate run must make the writeback return `true`. Returning `false` deletes files that the winning run is serving.
- A job that arrives before boot has registered the resolver sees no writeback resolver.
