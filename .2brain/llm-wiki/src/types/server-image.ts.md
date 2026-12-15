---
source: src/types/server-image.ts
source_sha256: 962aa56472bdc7383cdabf8cb3167cfce7b8660b4940899c7051c4c13430e65c
context_sha256: f3f81ba2ef2321663af97147caf472361167c4d1f1bb88bb9547f6227ad29674
generated_at: 2026-12-14T12:47:27.251074+00:00
model: claude-code:claude-sonnet-5-5
---

# src/types/server-image.ts

## Purpose
Defines the types for the image part of a write request as the server decides it, not as the client's body states it. Only the upload pipeline may set the image fields. This file gives request types a way to swap their client-supplied image fields for server-decided ones.

## Key elements
- **`ServerImageFields`** (interface): the three image fields an editable image occupies. They change together, never independently.
  - `imageUrl?: string | null`: the path the upload pipeline produced. `null` removes the image, and absent leaves it unchanged.
  - `thumbnailUrl?: string`: the thumbnail's path. It is `readOnly` on the contract and set only by the server.
  - `pendingImageKey?: string`: set alongside a new pending-image placeholder (see `readUploadedImage`).
- **`WithServerImage<TRequest>`** (type): `Omit<TRequest, keyof ServerImageFields> & ServerImageFields`. It strips any image fields from a request type and replaces them with the server-decided versions.

## Relationships
The graph lists `src/infrastructure/adapters/image-store.ts`, `src/modules/users/services/create.ts`, `src/modules/users/services/update.ts` and `src/types/index.ts` as neighbors. The file's content shows no imports, so I can only infer how they connect:
- `src/types/index.ts` presumably re-exports these types.
- The user create and update services (`src/modules/users/services/create.ts`, `src/modules/users/services/update.ts`) and the image store (`src/infrastructure/adapters/image-store.ts`) are likely consumers of the types.
- The doc comments say the path reaches this type from `readUploadedImage`, after validation. That function is not defined in this file.

## Notes
- On the wire, `imageUrl` is only `null` (remove) or absent. A string path can appear only after the upload pipeline has validated it, so a client body can't set it.
- Because `WithServerImage` omits the three keys before re-adding them, the client's types for these fields never leak into the server-side type.
- The file contains only types and has no runtime code.
