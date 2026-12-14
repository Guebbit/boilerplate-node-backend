---
source: src/modules/notes/services/actions.ts
source_sha256: 4e7ef471bacf82fb2a29b2a343d3c9920bfca602799e8abaf7c12d4c4b5ebd12
context_sha256: 5ffa6a4eb68c151a2253918d14085a33f45593d0d2a3ecff0a313290a0535174
generated_at: 2026-12-14T08:16:12.688883+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/services/actions.ts

## Purpose
Computes, on the server, what a caller may do to each note row, so clients don't re-derive it. It asks the kernel which of the keys stated in `authorization.yaml` (`update`, `delete`, own rows or all) the caller holds per row, then lets the domain layer add the lifecycle's moves. The module doc notes it can be deleted if the module has nothing a client must grey out per row.

## Key elements
- `actionsForRows(context: CallerContext): (row: ActionRow) => NoteActions` — the only export. It builds the ability once for the caller, then returns a per-row function, so a page of rows costs one ability rather than one per row.
  - Inside, it calls `permitsOnRows(context.caller, 'Note', ['update', 'delete'])`.
  - Per row, it returns `noteActionsFor(row.status, permits({ userId: row.userId }))`.
- `ActionRow` (not exported) — the slice of a row that is read: `userId` (the owner, compared to the caller by own-rows conditions) and `status` (`NoteStatus`, the lifecycle position).

## Relationships
- `src/kernel/ability.ts` — provides `permitsOnRows`, which does the permission checks for the `Note` subject on `update` and `delete`.
- `src/modules/notes/domain/index.ts` — provides `noteActionsFor`, which combines the note's status with the permission result to produce the final actions. Per the module doc, the domain contributes the lifecycle's moves.
- `src/types/auth-context.ts` / `src/types/index.ts` — supply the `CallerContext`, `NoteActions` and `NoteStatus` types, imported from `@types`.

## Notes
- Only `userId` and `status` are passed to the permission and lifecycle checks, so any other conditions would need those fields on `ActionRow`.
- Build the returned function once per request or page and reuse it across rows. Calling `actionsForRows` per row defeats the single-ability design.
