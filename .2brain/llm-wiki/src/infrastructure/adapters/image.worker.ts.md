---
source: src/infrastructure/adapters/image.worker.ts
source_sha256: ee8b5ed81f386ed80c56dd75ef80c7656dbaff7d2ec1c7567bc3f06254fd079f
context_sha256: 5d3ade15d377c05279bb8d47aa0b52b261e3ddd96cce99f3d9b6935ab191db4a
generated_at: 2026-12-24T23:41:49.323338+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/image.worker.ts

## Purpose
Turns a quarantined upload into a promoted original plus a thumbnail, then writes the resulting URLs back onto the waiting document. A single pipeline, `digestQuarantinedImage`, backs both the queued worker (`handleImageDigestJob`) and the no-broker inline path (`enqueueImageDigest`). The file sits below `@kernel`/`@modules` and can't import them. The writeback is therefore an inverted port that `src/app/workers.ts` supplies at boot.

## Key elements
- `IMAGE_QUEUE`: re-exported from `queue.ts` for the worker registry.
- `UnsupportedImageFormatError`: the permanent failure. The bytes have a wrong signature or can't be decoded, so retrying won't help.
- `QuarantineGoneError`: thrown only when reading the quarantined file hits `ENOENT`. The job handler acknowledges it, since no retry can find the bytes.
- `contentStem(owner, digested)`: a private helper that builds the shared file identity for the original and thumbnail. It is `owner` plus the first 24 hex characters of the SHA-256 of the re-encoded bytes.
- `DigestedImageUrls`: `{ imageUrl, thumbnailUrl }`.
- `ImageWriteback`: the port type `(documentId, key, urls) => Promise<boolean>`. `true` means the document now holds the URLs, including when a duplicate run already wrote them. `false` makes the caller delete the promoted files.
- `registerImageWritebackResolver(resolver)`: installs, at boot, the lookup from a job's `collection` to a module's writeback. The resolver is `undefined` until it runs, which is also the state in tests.
- `digestQuarantinedImage(key, owner)`:
  - Reads the quarantined file, identifies its format, re-encodes it (`digestImage`), and thumbnails the re-encoded bytes.
  - Promotes the original and stores the thumbnail via `imageStore.promote` and `putDerivative`.
  - Leaves the quarantine file in place so a retry can read it again.
  - Decode failures become `UnsupportedImageFormatError`. Any other failure, such as a storage error, is a plain throw and gets retried.
- `settleWriteback(...)`: an internal helper shared by the job handler and the inline fallback.
  - It calls the writeback.
  - It then removes the quarantine file (best-effort) and, when the writeback matched, re-invalidates the collection's cache tag.
  - The visible part of the file cuts off partway through this function.
- `handleImageDigestJob` and `enqueueImageDigest`: described in the module docblock as the queued worker and the inline path. Their bodies are beyond the shown portion of the file.

## Relationships
- `src/app/workers.ts` calls `registerImageWritebackResolver` at boot, with a resolver built from `resolveImageTargets(enabledModules)`. It also uses the re-exported `IMAGE_QUEUE`.
- `image-store.ts` handles quarantine reads and removal, `promote`, and `putDerivative`.
- `image.ts` provides `digestImage`, `thumbnailImage`, and the `ReencodableImageMime` type.
- `image-signatures.ts` provides `identifyImage`, which detects the format from the bytes.
- `queue.ts` owns `IMAGE_QUEUE`. `job-dispatch.ts` supplies `dispatchJob`. The listed adapters `cache.ts` (`invalidateCacheTagsLogged`) and `logger.ts` are imported as well.
- `src/infrastructure/http/middlewares/upload.ts` is cited as the synchronous, no-broker caller. It passes the quarantine key as `owner`.
- Module writebacks, such as the one in `src/infrastructure/persistence/image-writeback.ts`, are what the registered resolver returns. The `ImageWriteback` type is kept structurally identical to the kernel registry's `ImageTarget`.

## Notes
- Retry semantics hinge on the error classes. `UnsupportedImageFormatError` is permanent (dead-letter or discard), `QuarantineGoneError` is acknowledged, and everything else is retried by `consumeFromQueue`.
- `owner` salts the stem so two documents uploading byte-identical images never share a file. That keeps one document's stale-run cleanup from deleting another document's live file. Retries for the same document still converge on the same file, which keeps them idempotent.
- A writeback must answer `true` for a duplicate run. Answering `false` would make the caller delete the winner's files.
- The post-digest cache invalidation is the only point where a finished digest becomes visible. The enqueuing write already cleared the tag, so without a second clear, cached responses could serve the placeholder for the tag's whole TTL.
- Which formats can be re-encoded comes from generated rule data, not hard-coded.
- Further detail: `docs/understand/image-processing.md#architecture`.
