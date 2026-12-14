---
source: src/types/server-image.ts
source_sha256: 962aa56472bdc7383cdabf8cb3167cfce7b8660b4940899c7051c4c13430e65c
context_sha256: 883c16f2b661ea7fcff951948d3d23841f33a0e18b3a15d3019113172530f420
generated_at: 2026-12-14T08:22:02.334155+00:00
model: claude-code:claude-sonnet-5-5
---

# src/types/server-image.ts

## Purpose
Defines the types for the image portion of a write request as the server decides it, not as a client's body states it. Only the upload pipeline may set the image-related fields, so this file replaces a request type's client-supplied image fields with server-controlled ones.

## Key elements
- **`ServerImageFields`** (interface): the three image fields that change together and may only be set by the upload pipeline.
  - `imageUrl?: string | null`: the path produced by the upload pipeline. `null` removes the image, and absent leaves it unchanged.
  - `thumbnailUrl?: string`: the thumbnail's path. It is `readOnly` on the contract and set only by the server.
  - `pendingImageKey?: string`: set alongside a new pending-image placeholder (see `readUploadedImage`).
- **`WithServerImage<TRequest>`** (type): `Omit<TRequest, keyof ServerImageFields> & ServerImageFields`. It strips the request's own image fields and substitutes the server-decided ones.

## Relationships
- The neighbors `src/infrastructure/adapters/image-store.ts` and `src/types/index.ts` are listed in the dependency graph, but this file imports nothing, so no interaction is visible from its content.
- Comments refer to `readUploadedImage`, which validates the upload and supplies the path as a string. Its location isn't shown here.

## Notes
- On the wire, `imageUrl` is only `null` (remove) or absent. A string path reaches this type only after validation by the upload pipeline.
- The three fields are meant to change together, never independently.
- This is a types-only module with no runtime code.
