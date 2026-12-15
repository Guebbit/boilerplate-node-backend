---
source: src/modules/notes/tests/unit/lifecycle.property.test.ts
source_sha256: 2b15dd91b6c772441c31fc9cb070117760b627579ff95c6dad5ec250c9767e18
context_sha256: 7a3614ae3900c3dbd2ca8a360fdc9750f0c1180673332ffd06d20dfa12979dfe
generated_at: 2026-12-14T12:06:57.793180+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/unit/lifecycle.property.test.ts

## Purpose
Property-based tests (using `fast-check`) for the note lifecycle in `src/modules/notes/domain/lifecycle.ts`. The lifecycle's event table is private, so the tests exercise only the public surface (`canApply`, `noteActionsFor`, `statusAfter`). They pin invariants that clients depend on. Runs are seeded, so a counterexample can be copied into an ordinary `it()`.

## Key elements
- `RUN`: shared fast-check options with a fixed seed (`20_261_022`), `numRuns` taken from `PROPERTY_RUNS`, and `endOnFailure: true`. It is the single place to change the seed.
- `EVENTS`: the three lifecycle events: `publish`, `archive`, `unarchive`.
- `anyStatus()`: arbitrary drawn from every value of `NoteStatus`.
- `anyPermits()`: arbitrary `{ update, delete }` boolean record.
- The properties in the `describe` block cover five invariants:
  - Every event that `noteActionsFor` opens is legal under `canApply` for that status.
  - No opened event has a `statusAfter` equal to the current status.
  - With `update: false`, no event is offered, whatever `delete` is.
  - With `update: true`, each event's action equals `canApply(event, status)`.
  - `update` and `delete` in the result echo the input permits unchanged.

## Relationships
- `src/modules/notes/domain/index.ts` (imported as `../../domain`): the barrel the test imports `canApply`, `noteActionsFor`, `statusAfter` and the `NoteEvent` type from.
- `src/modules/notes/domain/lifecycle.ts`: the module under test. The barrel re-exports its functions, which the tests call.
- `src/types/index.ts` (imported as `@types`): provides `NoteStatus`, whose values drive `anyStatus()`.
- `tests/support/knobs.ts` (imported as `@tests/knobs`): provides `PROPERTY_RUNS`, the run count. A comment in the file says it is set by `TEST_PROPERTY_RUNS`.

## Notes
- `EVENTS` is hard-coded in the test. A new lifecycle event would not be covered until it is added to this list.
- The tests rely on the global `describe`, `it` and `expect`, which are not imported.
