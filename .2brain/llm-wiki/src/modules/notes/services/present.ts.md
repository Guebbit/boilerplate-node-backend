---
source: src/modules/notes/services/present.ts
source_sha256: 175b801ec28ebeefe76b55bb04fb4f14c09a44a50cd3d3741cbdb0ba1bf334a7
context_sha256: a2a493e59b8078f990929fdef86939b4c8b1b501c12efcddac31c775ec0481b9
generated_at: 2026-12-14T12:03:49.493636+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/services/present.ts

## Purpose
Turns a stored note document into the contract's `Note` wire shape in two variants: one for a signed-in caller, with the actions that caller may take, and one for the public read, where no actions are allowed. It asks no other module anything.

## Key elements
- `presentForCaller(document, context)` builds a `Note` for a signed-in caller. It calls `actionsForRows(context)` with `{ userId: String(document.userId), status: document.status }` and passes the result to `presentNote`.
- `presentPublic(document)` builds a `Note` for anyone. It passes `noteActionsFor(document.status, NO_KEYS)` to `presentNote`, so `actions` come out all false.
- `NO_KEYS` (module-private) is `{ update: false, delete: false }`. It stands for the keys a stranger holds on a note.

## Relationships
- `../presenter`: `presentNote` does the actual document-to-`Note` mapping. This file only supplies the `actions` argument.
- `./actions`: `actionsForRows` computes the caller-specific actions from the caller context and a row of `userId` and `status`.
- `../domain` (`index.ts`): `noteActionsFor` computes actions from a note's status and a set of keys. The public path uses it with `NO_KEYS`.
- `../model`: supplies the `NoteDocument` type.
- `@types` (`src/types`): supplies the `CallerContext` and `Note` types.

## Notes
- The caller's own keys decide the actions that no document can carry. The public path gives no keys, so the status can still affect the outcome.
- `userId` is converted with `String(...)` before it goes to `actionsForRows`.
