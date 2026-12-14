---
source: src/modules/notes/title-rule.ts
source_sha256: 4faf3eca930abad56f3d420a7c0b8dc83634ad515e42646b5f8e52217260561d
context_sha256: 1452e5e1f24058130539e1a5341dc06efcab4c162e3b4ef13f2ac76e440554b8
generated_at: 2026-12-14T08:19:38.523541+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/title-rule.ts

## Purpose
Defines the single validation/normalization rule for a note's title, so every entry point that accepts a title applies the same logic. The title is bounded as the API contract bounds it and trimmed first, so a whitespace-only title like `"   "` is rejected as a field-level 422 instead of being stored as a blank value.

## Key elements
- `trimmedNoteTitle` — the only export. Built by passing the unwrapped `title` field schema from the generated `UpdateNoteByIdBody` (`@api/schemas.zod`) into `trimmedInto` (`@infrastructure/http/schemas`). The result is the contract's title schema preceded by trimming.

## Relationships
- `src/infrastructure/http/schemas.ts` — supplies `trimmedInto`, which wraps the contract's title schema with the trimming step.
- `src/modules/notes/controllers/update-note.ts` and `src/modules/notes/model.ts` — listed as graph neighbors, but this file's content shows no direct interaction with them. The doc comment says the rule serves "the owner's own door and the generic translator's door", meaning two places that accept a title.

## Notes
- The bounds come from `UpdateNoteByIdBody.shape.title` (the `PATCH` contract), not from a separately written rule. `.unwrap()` is applied, so the field is treated as non-optional here. This implies the contract's field is wrapped (for example, optional), but the file doesn't say which wrapper.
- Changing the title's limits means changing the API contract schema, not this file.
