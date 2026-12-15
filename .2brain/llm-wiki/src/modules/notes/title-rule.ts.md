---
source: src/modules/notes/title-rule.ts
source_sha256: 4faf3eca930abad56f3d420a7c0b8dc83634ad515e42646b5f8e52217260561d
context_sha256: 1452e5e1f24058130539e1a5341dc06efcab4c162e3b4ef13f2ac76e440554b8
generated_at: 2026-12-14T12:07:48.479549+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/title-rule.ts

## Purpose
Defines the note title validation rule in one place. The rule is shared by the two code paths that accept a title: the owner's own endpoint and the generic translator's path. Both apply the same trimming and bounds.

## Key elements
- `trimmedNoteTitle`: the only export. It is built by passing the unwrapped `title` field schema from `UpdateNoteByIdBody` (the `PATCH` contract) to `trimmedInto`. Input is trimmed first, then checked against the contract's bounds. A whitespace-only title such as `"   "` fails with a field-level 422 and is never stored as a blank value.

## Relationships
- `src/infrastructure/http/schemas.ts`: supplies the `trimmedInto` helper that wraps the contract's title schema with trimming.
- `src/modules/notes/controllers/update-note.ts` and `src/modules/notes/model.ts`: listed as graph neighbors. This file's content doesn't show how they use the rule. The doc comment says it serves "both doors" that accept a title: the owner's door and the generic translator's door.

## Notes
- The rule derives from `UpdateNoteByIdBody.shape.title.unwrap()` (imported from `@api/schemas.zod`), so it follows the contract's bounds. `.unwrap()` implies the contract's `title` is optional or nullable, and this rule is the inner schema without that wrapper.
