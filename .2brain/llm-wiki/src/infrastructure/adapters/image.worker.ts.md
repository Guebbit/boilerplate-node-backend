---
source: src/infrastructure/adapters/image.worker.ts
source_sha256: ee8b5ed81f386ed80c56dd75ef80c7656dbaff7d2ec1c7567bc3f06254fd079f
context_sha256: 5f88929458b19091d0bbd162704b8c87831d3a25259fcbe3deed3e79541c801f
generated_at: 2026-12-14T07:42:04.987599+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/image.worker.ts

## Purpose
Turns a quarantined upload into a promoted original plus a thumbnail, then writes the resulting URLs back onto the waiting document. A single pipeline, `digestQuarantinedImage`, is shared by the queued worker path and the no-broker inline path. The file sits below `@kernel`/`@modules` and cannot import them, so the document writeback is an inverted port registered at boot.

## Key elements
- `IMAGE_QUEUE`: re-exported from `queue.ts` for the worker registry.
- `digestQuarantinedImage(key, owner)`: reads the quarantined file and identifies its format. It re-encodes the image, thumbnails the re-encoded bytes, then promotes the original and stores the thumbnail under a shared stem. It returns `{ imageUrl, thumbnailUrl }`. It leaves the quarantine file in place so a retry can read it again.
- `UnsupportedImageFormatError`: the permanent failure. It is thrown for a wrong signature, a format that is not re-encodable, or bytes that cannot be decoded.
- `QuarantineGoneError`: thrown only when reading the quarantined file hits `ENOENT`. The caller acknowledges it rather than retrying.
- `contentStem(owner, digested)` (private): `owner` plus the first 24 hex characters of the SHA-256 of the re-encoded bytes. It makes duplicate runs converge on the same file.
- `ImageWriteback` (type): `(documentId, key, urls) => Promise<boolean>`. It returns whether the document now holds the URLs.
- `DigestedImageUrls` (interface): the two URLs a finished digest produces.
- `registerImageWritebackResolver(resolver)`: installs the collection-to-writeback lookup. The resolver is `undefined` until this runs.
- `settleWriteback` (private): calls the writeback, then removes the quarantine file (best-effort) and handles the cache invalidation or cleanup for the outcome. The file shown to me ends partway through this function.
- `handleImageDigestJob` and `enqueueImageDigest`: the queued handler and the inline fallback. Both are referenced in the docs, but their bodies are not part of the visible content.

## Relationships
- `src/app/workers.ts`: calls `registerImageWritebackResolver` at boot, with a resolver built from the enabled modules' image targets. It also uses the worker and `IMAGE_QUEUE`.
- `src/infrastructure/adapters/image-store.ts`: `imageStore` provides `readQuarantined`, `promote`, `putDerivative` and `removeQuarantined`.
- `src/infrastructure/adapters/image.ts`: `digestImage` and `thumbnailImage` do the re-encode and thumbnail. `ReencodableImageMime` is the type used to narrow the mime.
- `src/infrastructure/adapters/image-signatures.ts`: `identifyImage` detects the format from the raw bytes.
- `src/infrastructure/adapters/queue.ts`: owns `IMAGE_QUEUE`.
- `src/infrastructure/adapters/job-dispatch.ts`: `dispatchJob` is imported here.
- `src/infrastructure/adapters/cache.ts`: `invalidateCacheTagsLogged` clears the collection cache tag once a writeback matches.
- `src/infrastructure/adapters/logger.ts`: the logger is imported.
- `src/infrastructure/http/middlewares/upload.ts`: the synchronous no-broker digest path calls `digestQuarantinedImage` with the quarantine key as `owner`.
- `src/types/index.ts`: supplies `ImageDigestJobPayload`.
- `src/infrastructure/persistence/image-writeback.ts`, `src/modules/notes/repository.ts` and `src/modules/notes/services/cover.ts`: these are graph neighbors, but the visible code does not show how they interact with this file.
- `tests/unit/infrastructure/adapters/image.worker.test.ts`: the unit tests for this module.

## Notes
- The set of re-encodable mimes comes from `imageRuleData.formats` (`images.generated`), filtered on `reencodable`. It is not hardcoded.
- Failures are split by type. Only decode and format errors are permanent. Storage and DB failures are plain throws, presumed transient, so `consumeFromQueue` retries them.
- The `owner` salt stops one document's stale-run cleanup from deleting a file that another document with byte-identical content is serving. Retries for the same document still land on the same file.
- A writeback that returns `false` makes the caller delete the promoted files. A duplicate run must therefore return `true`, because its files belong to the winning run.
- Cache invalidation happens after the digest completes. The original write cleared the tag earlier, so cached responses could still hold the placeholder with no URLs.
