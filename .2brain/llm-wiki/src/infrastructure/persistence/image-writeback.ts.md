---
source: src/infrastructure/persistence/image-writeback.ts
source_sha256: 7baefd96b3c0a9e123dd1786591da0b723de74172a13bbc987aad07346aec4ff
context_sha256: e073698c693d89e41042b99ca1f039dc73e122e955592b03af6bbfc4dc4a70b4
generated_at: 2026-12-14T08:00:44.934511+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/image-writeback.ts

## Purpose
Provides the writeback step of the image digest pipeline, shared by every collection that stores a picture. The pipeline (`image.worker.ts`) sits below the modules and can't import a model, so each module passes it a writeback built over its own model, e.g. `writebackImage: imageWritebackFor(userModel)`.

## Key elements
- `imageWritebackFor(model)`: Takes a Mongoose `Model` and returns an `ImageWriteback` function `(documentId, key, urls) => Promise<boolean>`. The model's documents are expected to carry `pendingImageKey`, `imageUrl` and `thumbnailUrl`.
  - It runs `updateOne` filtered on `_id` and `pendingImageKey: key`. On a match it sets `imageUrl` and `thumbnailUrl`, and unsets `pendingImageKey`.
  - The update uses `timestamps: false`, so finishing the digest does not count as a user edit.
  - If the update matched a document, it resolves `true`.
  - If nothing matched, it checks whether a document with that `_id` already has `imageUrl` equal to `urls.imageUrl`. It resolves `true` if one exists and `false` otherwise.

## Relationships
- `src/infrastructure/adapters/image.worker.ts`: Defines the `ImageWriteback` type that this file returns. The worker calls the function it is handed and never imports a model.
- `src/infrastructure/persistence/create-repository.ts`: Provides `toObjectId`, which converts the string `documentId` into an `ObjectId` for both queries.
- `src/modules/notes/repository.ts`: Listed as a graph neighbor. The file content does not show the interaction. The module doc says each module passes in a writeback built over its own model.

## Notes
- The conditional on `pendingImageKey` means a stale or duplicate job delivery can't overwrite a later upload. A hard-deleted document shows up as a miss rather than a write to nothing.
- A miss isn't always a failure. A duplicate run of the same job may find its twin already wrote the same URLs, and the fallback `exists` check treats that as held. Otherwise the caller would delete the live files.
- Further rationale is in `docs/understand/image-processing.md#why-the-writeback-is-conditional`.
