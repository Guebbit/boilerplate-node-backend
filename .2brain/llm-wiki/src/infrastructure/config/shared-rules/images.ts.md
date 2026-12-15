---
source: src/infrastructure/config/shared-rules/images.ts
source_sha256: 2d6e74ccf7c67915aeb01c32b35fbbd4062f524f9843400a5c15fb155b4f45cd
context_sha256: f618544957dfde5821e1c9b775cfb10e9fb92d5294521a3fb3c5e28ce31b1ede
generated_at: 2026-12-14T10:38:27.004010+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/shared-rules/images.ts

## Purpose
Defines the Zod schema for `shared/rules/images.yaml`. That file lists the accepted image formats, each identified by its leading bytes ("magic numbers"), and the version segment under which thumbnails are filed. The schema validates the YAML and is also written into a shared JSON schema that a "twin" consumer reads (per a comment in the file).

## Key elements
- `imagesSchema` (exported): a strict object with a single `images` key. Inside `images`:
  - `thumbnailVersion`: string matching `^v[0-9]+$` (a `v` followed by digits).
  - `formats`: a non-empty array of `imageFormatSchema`.
- `imageFormatSchema` (internal): one accepted format. All objects are strict, so unknown keys are rejected.
  - `mime`: `image/<subtype>`, validated by regex.
  - `aliases`: optional non-empty list of other `image/...` `Content-Type` spellings.
  - `offset` and `bytes`: the main signature. The offset is an integer ≥ 0, and bytes are a non-empty array of integers 0–255.
  - `extension`: lowercase alphanumeric, with no dot.
  - `alsoRequires`: optional non-empty list of extra markers that must also match.
  - `reencodable`: boolean saying whether the digest job can re-encode the format.
- `markerSchema` (internal): an `{ offset, bytes }` pair used by `alsoRequires`.
- A `.refine` on `images` rejects the file if any MIME type or alias appears twice. The check runs across all formats, with each `mime` and its `aliases` pooled together. The error message is `a MIME type or alias is listed twice`.

## Relationships
- `registry.ts` is a neighbor in the same `shared-rules` directory. The file itself doesn't show how the registry uses this schema.
- `tests/unit/infrastructure/config/ops-rules-schemas.test.ts` is a neighbor and is presumably where the schema is tested. The file does not say what it covers.

## Notes
- The module doc says it uses relative imports only, with a pointer to `load.ts` in the same directory for the reason.
- Strictness is deliberate: per the comment, an extra key is "a typo, or a behaviour that belongs in code."
- The `thumbnailVersion` regex uses `[0-9]` instead of `\d` on purpose. An `eslint-disable` for `regexp/prefer-d` explains that the pattern is written into the shared JSON schema, so the explicit ASCII class is kept.
- The `refine` uses the deprecated `message` option. An `eslint-disable` notes that zod 4 still accepts it, and that moving every refine to `error` would be a separate sweep.
