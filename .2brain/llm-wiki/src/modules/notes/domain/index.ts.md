---
source: src/modules/notes/domain/index.ts
source_sha256: 06a53fcf17bd7ba950ebcb91d096791038f317d0d64b2d569a39a2a8cb78db94
context_sha256: b65348dc1d51f236b313bf63c5dc2b2ee3b98e69ba883bda3fb4d0ac6ed0641d
generated_at: 2026-12-14T08:13:29.626938+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/domain/index.ts

## Purpose
Barrel file for the notes module's domain layer. The domain layer holds pure rules only. Lint guarantees it is free of Express, Mongoose and every tier. This file re-exports the status lifecycle and the two small facts that hang off it (published state and body length), so the rest of the module imports from `domain` instead of reaching into `lifecycle.ts`.

## Key elements
All items are re-exported from `./lifecycle`. The file defines no logic of its own.
- `canApply`: checks whether an event can be applied.
- `NOTE_EVENTS`: the closed set of lifecycle events.
- `NoteEvent` (type): the event type.
- `noteActionsFor`: gives the actions available for a note.
- `statusAfter`: gives the resulting status after an event.
- `initialNoteStatus`: gives the starting status of a note.
- `isPublished`: tells whether a note is published.
- `shouldStampPublishedAt`: decides whether a published-at stamp should be applied.
- `fitsBodyLength`: checks the body length rule.

The descriptions above are inferred from the export names. The file does not show the implementations.

## Relationships
- `src/modules/notes/domain/lifecycle.ts`: the only source of the re-exports. The implementations live there.
- `src/modules/notes/index.ts`, `src/modules/notes/services/actions.ts`, `src/modules/notes/services/crud.ts`, `src/modules/notes/services/present.ts` and `src/modules/notes/services/transition.ts`: graph neighbors that consume the domain vocabulary through this barrel.
- `src/modules/notes/tests/unit/domain.test.ts` and `src/modules/notes/tests/unit/lifecycle.property.test.ts`: unit and property tests covering the domain rules.

## Notes
- The module doc says a module gets a `domain/` folder once it has a closed vocabulary with rules of its own. It points to `docs/understand/domain-layer.md#_1-the-folder`.
- Keep this layer free of framework and persistence imports. Lint enforces that.
