---
source: src/modules/notes/services/present.ts
source_sha256: 175b801ec28ebeefe76b55bb04fb4f14c09a44a50cd3d3741cbdb0ba1bf334a7
context_sha256: a2a493e59b8078f990929fdef86939b4c8b1b501c12efcddac31c775ec0481b9
generated_at: 2026-12-14T08:17:10.819184+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/services/present.ts

## Purpose
Turns a stored note document into the contract's `Note` wire shape. It offers two presentations: one for a signed-in caller, which includes what that caller may do to the note, and one for anyone (the public read), where no actions are allowed. It asks no other module anything.

## Key elements
- `presentForCaller(document, context)`: builds the `Note` with `presentNote`. The `actions` come from `actionsForRows(context)` applied to `{ userId: String(document.userId), status: document.status }`.
- `presentPublic(document)`: builds the `Note` with `presentNote`. The `actions` come from `noteActionsFor(document.status, NO_KEYS)`, so every action is false.
- `NO_KEYS` (module-private): `{ update: false, delete: false }`. It stands for the keys a stranger holds on a note.

## Relationships
- `../presenter`: `presentNote` does the actual document-to-`Note` mapping. This file only supplies the `actions` argument.
- `../domain`: `noteActionsFor` computes the actions from the note's status and the caller's keys. It is used for the public case.
- `./actions`: `actionsForRows` takes the caller's `CallerContext` and returns a function that computes actions for a row. It is used for the caller case.
- `../model`: supplies the `NoteDocument` type.
- `@types`: supplies the `CallerContext` and `Note` types.

## Notes
- The public path passes explicit "no keys" to the domain's `noteActionsFor`, so the result still depends on the note's `status`. The file states that `actions` are all false.
- `document.userId` is converted with `String(...)` before it is passed to `actionsForRows`.
