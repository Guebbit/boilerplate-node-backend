---
source: src/infrastructure/persistence/conditional-status.ts
source_sha256: ed8f2ab8cbd50e38a1b969d3116ddd17ad5c65711fe98f712a84bb9eef7ac31e
context_sha256: 77238eae700135cbb4cec5cbcf2780158880a63d35d328e5c32eaa7597050bdc
generated_at: 2026-12-14T08:00:07.311396+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/conditional-status.ts

## Purpose
Provides the single shared atomic "move to status X only if currently in one of Y" write used by every module lifecycle. The status condition is placed in the query filter itself, not checked in a prior read, so concurrent writers cannot both succeed. A copy that omits `status` from the filter would risk a silent double-ship or double-refund.

## Key elements
- `ConditionalStatusOptions` – optional extras for the write:
  - `set`: additional fields (e.g. `paidAt`, `committedAt`) written in the same statement as the status change.
  - `session`: a Mongoose `ClientSession`, so the write joins the caller's transaction (e.g. alongside an outbox row).
- `updateStatusIfIn(model, match, from, to, options?)` – runs `findOneAndUpdate` on `model` with filter `{ ...match, status: { $in: from } }` and update `{ $set: { ...set, status: to } }`. It uses `returnDocument: 'after'`, and passes `session` only when one is given. It returns a promise of the updated hydrated document, or `null` if no document matched or its status was not in `from`.

## Relationships
- `src/modules/notes/repository.ts` is a graph neighbor of this file.
- `tests/integration/persistence/conditional-status.test.ts` is the integration test neighbor for this helper.

## Notes
- `match` should identify the document (its `_id` or `orderId`) plus any scope filter. `status` is always added by the helper.
- Because of the filter-based condition, of two racing calls exactly one gets the document and the other gets `null`. Callers must handle `null` as "not in an allowed state or not found"; the two cases are not distinguished.
- `set` is spread before `status`, so a `status` key in `set` is overridden by `to`.
- Design rationale is linked in `docs/understand/tactical-ddd.md#deciding-and-enforcing-stay-separate`.
