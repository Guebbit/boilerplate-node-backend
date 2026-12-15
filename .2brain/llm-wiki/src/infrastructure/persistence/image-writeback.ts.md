---
source: src/infrastructure/persistence/image-writeback.ts
source_sha256: 7baefd96b3c0a9e123dd1786591da0b723de74172a13bbc987aad07346aec4ff
context_sha256: 367c4c3bb1e5dfaf1b73420027b7c432f06806b9b9e87531b691ac56202c5c74
generated_at: 2026-12-14T10:52:05.275878+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/image-writeback.ts

## Purpose
Provides the single writeback used by the image digest pipeline for every collection that holds a picture. The pipeline (`image.worker.ts`) sits below the modules and cannot import a model, so each module passes it a writeback built over its own model, e.g. `writebackImage: imageWritebackFor(userModel)`.

## Key elements
- `imageWritebackFor(model)`: a curried factory that takes a Mongoose `Model<TDocument>` and returns an `ImageWriteback` function `(documentId, key, urls) => Promise<boolean>`. The model's documents are expected to carry `pendingImageKey`, `imageUrl` and `thumbnailUrl`.
  - It runs `updateOne` filtered on `_id` (converted with `toObjectId`) and `pendingImageKey: key`. On a match it sets `imageUrl` and `thumbnailUrl` and unsets `pendingImageKey`.
  - The update uses `{ timestamps: false }`.
  - It resolves `true` if `matchedCount > 0`.
  - On a miss it runs a follow-up `exists` check for the same `_id` with `imageUrl` equal to `urls.imageUrl`. It resolves `true` if that document exists and `false` otherwise.

## Relationships
- `src/infrastructure/adapters/image.worker.ts`: defines the `ImageWriteback` type that this file returns, and consumes the function the modules pass in.
- `src/infrastructure/persistence/create-repository.ts`: supplies `toObjectId`, used to convert the string document id for both queries.
- `src/modules/notes/repository.ts` and `src/modules/users/repository.ts`: the modules that supply their own model to `imageWritebackFor` and hand the result to the worker.

## Notes
- The `pendingImageKey` condition means a stale or duplicate job delivery cannot overwrite a later upload. A hard-deleted document produces a detectable miss rather than a write to nothing.
- A miss can be a duplicate run of the same job, whose twin already wrote these urls. The `exists` fallback treats that as "held" (`true`). Otherwise the caller would delete the live files.
- `timestamps: false` is deliberate: the digest finishing is not an edit anybody made, so `updatedAt` is left alone.
- Further rationale is in `docs/understand/image-processing.md#why-the-writeback-is-conditional`.
