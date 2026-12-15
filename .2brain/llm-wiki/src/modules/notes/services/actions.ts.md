---
source: src/modules/notes/services/actions.ts
source_sha256: 4e7ef471bacf82fb2a29b2a343d3c9920bfca602799e8abaf7c12d4c4b5ebd12
context_sha256: 5ffa6a4eb68c151a2253918d14085a33f45593d0d2a3ecff0a313290a0535174
generated_at: 2026-12-14T12:02:44.608760+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/services/actions.ts

## Purpose
Computes, per note row, what the calling user may do (`NoteActions`), so clients don't re-derive permissions themselves. It asks the kernel which of the `update` and `delete` keys from `authorization.yaml` the caller holds on each row (own rows or all), then lets the domain lifecycle add its own allowed moves based on the note's status.

## Key elements
- `actionsForRows(context: CallerContext)`: the only export. It builds the ability once for the caller with `permitsOnRows(context.caller, 'Note', ['update', 'delete'])`. It returns a function `(row: ActionRow) => NoteActions`, so a page of rows costs one ability build, not one per row.
- `ActionRow` (internal interface): the slice of a row that is read.
  - `userId`: the owner, which the own-rows conditions compare to the caller.
  - `status`: the note's `NoteStatus`, i.e. where it is in its lifecycle.

## Relationships
- `src/kernel/ability.ts`: provides `permitsOnRows`, which answers the `update`/`delete` permission checks for `Note` rows.
- `src/modules/notes/domain/index.ts`: provides `noteActionsFor(status, permits)`, which combines the lifecycle status with the permission result into `NoteActions`. The lifecycle logic is presumably in the neighbor `src/modules/notes/domain/lifecycle.ts`, but this file does not import it directly.
- `src/types/auth-context.ts` and `src/types/index.ts`: supply the `CallerContext`, `NoteActions` and `NoteStatus` types, imported from `@types`.
- `src/modules/notes/services/crud.ts` and `src/modules/notes/services/present.ts` are graph neighbors, but this file does not import them. They are presumably where the returned function gets applied to rows.

## Notes
- Permission checks receive only `{ userId: row.userId }`, so any rule that depends on other row fields would not be seen here.
- The module header says the file can be deleted if the module has nothing a client must grey out per row. It points to `docs/understand/tactical-ddd.md#_2-capabilities-the-server-answers-what-a-client-may-do`.
