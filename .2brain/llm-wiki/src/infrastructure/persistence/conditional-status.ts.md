---
source: src/infrastructure/persistence/conditional-status.ts
source_sha256: ed8f2ab8cbd50e38a1b969d3116ddd17ad5c65711fe98f712a84bb9eef7ac31e
context_sha256: 77238eae700135cbb4cec5cbcf2780158880a63d35d328e5c32eaa7597050bdc
generated_at: 2026-12-14T10:51:29.416196+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/conditional-status.ts

## Purpose
Provides the single shared atomic "move to status X only if currently in one of Y" write used by every module lifecycle. The status condition lives in the query filter rather than in a prior read, so two racing writers cannot both succeed (avoiding a double-ship or double-refund).

## Key elements
- `ConditionalStatusOptions` — optional extras for the write:
  - `set`: other fields (e.g. `paidAt`, `committedAt`) written in the same statement as the status change.
  - `session`: a Mongoose `ClientSession` that joins the write to the caller's transaction, so an outbox row can commit with it.
- `updateStatusIfIn(model, match, from, to, options?)` — runs `model.findOneAndUpdate` with the filter `{ ...match, status: { $in: from } }` and the update `{ $set: { ...set, status: to } }`. It returns the updated document (`returnDocument: 'after'`), or `null` if no document matched or its status was not in `from`. The `session` is passed only when provided.

## Relationships
- `src/modules/notes/repository.ts` is a neighbor in the dependency graph and is a caller-side consumer of this helper, which is shared across module lifecycles.
- `tests/integration/persistence/conditional-status.test.ts` is the integration test for this behavior.

## Notes
- `status` is applied after the spread of `set` in the update, so a `status` key inside `set` is overridden by `to`.
- `status` is applied after the spread of `match` in the filter, so a `status` key inside `match` is overridden by the `$in: from` condition.
- A `null` result is ambiguous by design: it covers both "lost the race or wrong state" and "no document matched". Callers cannot distinguish the two from the return value alone.
- Do not reimplement this with a read-then-write; the design rationale is in `docs/understand/tactical-ddd.md#deciding-and-enforcing-stay-separate`.
