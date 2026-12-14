---
source: src/infrastructure/config/shared-rules/images.ts
source_sha256: 2d6e74ccf7c67915aeb01c32b35fbbd4062f524f9843400a5c15fb155b4f45cd
context_sha256: f618544957dfde5821e1c9b775cfb10e9fb92d5294521a3fb3c5e28ce31b1ede
generated_at: 2026-12-14T07:47:40.890438+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/shared-rules/images.ts

## Purpose
Defines the Zod schema for `shared/rules/images.yaml`. That file lists the accepted image formats, each identified by its leading bytes ("magic numbers"), and the version segment used in thumbnail paths. The schema is also written into a shared JSON schema that a "twin" (a counterpart consumer) reads, so some details are kept deliberately explicit.

## Key elements
- `imagesSchema` (exported): a strict object with a single `images` key. `images` holds:
  - `thumbnailVersion`: a string matching `^v[0-9]+$` (the letter `v` followed by digits).
  - `formats`: a non-empty array of image format entries.
- `imageFormatSchema` (internal, strict): one accepted format.
  - `mime`: must match `image/<token>`.
  - `aliases`: optional, non-empty list of other `image/...` `Content-Type` spellings.
  - `offset` and `bytes`: where the main signature starts, and its bytes. Bytes are integers 0–255 and the array is non-empty.
  - `extension`: lowercase alphanumeric, stored without the dot.
  - `alsoRequires`: optional, non-empty list of additional markers that must also match.
  - `reencodable`: boolean saying whether the digest job can re-encode the format.
- `markerSchema` (internal, strict): `{ offset, bytes }`, used by `alsoRequires`.
- A `.refine` on `images` rejects the file if any MIME type or alias appears twice across all formats. The error message is `a MIME type or alias is listed twice`.

## Relationships
- `registry.ts` is the neighbor in the same `shared-rules` folder. It is presumably where this schema is registered. The file itself does not show that link.
- `ops-rules-schemas.test.ts` is the unit test for the ops rules schemas, and it is a neighbor of this file in the dependency graph.

## Notes
- All objects are `strictObject`. An unknown key is treated as a typo, or as behavior that belongs in code rather than in the data file.
- The module comment says the file uses relative imports only.
- `thumbnailVersion` uses `[0-9]` rather than `\d` on purpose, with an eslint-disable comment. The explicit ASCII class is what ends up in the shared JSON schema.
- The `refine` uses the deprecated `message` option, with an eslint-disable comment noting that zod 4 still accepts it. Moving every refine to `error` is described as a separate sweep.
- Duplicate checking only covers `mime` and `aliases`. It does not cover extensions or signatures.
