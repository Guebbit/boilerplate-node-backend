---
source: src/modules/notes/tests/unit/lifecycle.property.test.ts
source_sha256: 2b15dd91b6c772441c31fc9cb070117760b627579ff95c6dad5ec250c9767e18
context_sha256: 7a3614ae3900c3dbd2ca8a360fdc9750f0c1180673332ffd06d20dfa12979dfe
generated_at: 2026-12-14T08:19:07.896923+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/unit/lifecycle.property.test.ts

## Purpose
Property-based tests (fast-check) for the note lifecycle in `src/modules/notes/domain/lifecycle.ts`. The event table is private, so the tests check only what callers see, `canApply` and `noteActionsFor`. They pin the invariants a client relies on: an open event is always legal, no open event leaves the note's status unchanged, and a caller who may not edit is offered no events. The runs use a fixed seed, so a counterexample can be copied into an ordinary `it()`.

## Key elements
- `RUN`: shared fast-check options. It sets seed `20_261_022`, `numRuns: PROPERTY_RUNS` and `endOnFailure: true`. Every `fc.assert` call receives it.
- `EVENTS`: the list `['publish', 'archive', 'unarchive']`, typed as `NoteEvent`.
- `anyStatus()`: an arbitrary that picks any value of `NoteStatus`.
- `anyPermits()`: an arbitrary that produces `{ update, delete }` booleans.
- Five properties in one `describe` block:
  - Opened events are all allowed by `canApply(event, status)`.
  - No opened event has `statusAfter(event) === status`.
  - With `update: false`, no event is offered, whatever `delete` is.
  - With `update: true`, each event's flag equals `canApply(event, status)`.
  - `actions.update` and `actions.delete` echo the input permits.

## Relationships
- `src/modules/notes/domain/lifecycle.ts`: the code under test. The test imports `canApply`, `noteActionsFor`, `statusAfter` and the `NoteEvent` type through the domain barrel `src/modules/notes/domain/index.ts`.
- `src/types/index.ts`: supplies the `NoteStatus` enum, whose values `anyStatus()` enumerates.
- `tests/support/knobs.ts`: supplies `PROPERTY_RUNS`, the run count. The file's comment says it is set by `TEST_PROPERTY_RUNS`.

## Notes
- The seed is fixed, so runs are reproducible. Change it in `RUN` only.
- The tests use globals (`describe`, `it`, `expect`) and import `fast-check` directly.
- The "may edit" properties use `fc.boolean()` for `delete`, which shows that `delete` does not affect which lifecycle events are offered.
