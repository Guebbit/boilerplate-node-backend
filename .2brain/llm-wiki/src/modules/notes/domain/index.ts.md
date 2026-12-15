---
source: src/modules/notes/domain/index.ts
source_sha256: 06a53fcf17bd7ba950ebcb91d096791038f317d0d64b2d569a39a2a8cb78db94
context_sha256: b65348dc1d51f236b313bf63c5dc2b2ee3b98e69ba883bda3fb4d0ac6ed0641d
generated_at: 2026-12-14T11:59:14.756238+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/domain/index.ts

## Purpose
Barrel file for the notes module's domain layer. The layer holds pure rules with no Express, Mongoose or tier dependencies, and the module comment says lint enforces this. The file re-exports the status lifecycle and the two small facts attached to it from `./lifecycle`. Other code imports from here instead of reaching into `lifecycle.ts`.

## Key elements
All of these are re-exports from `./lifecycle`. The file defines nothing itself.
- `canApply`: lifecycle rule check.
- `statusAfter`: the lifecycle's status-after-event rule.
- `NOTE_EVENTS` and the `NoteEvent` type: the closed vocabulary of lifecycle events.
- `noteActionsFor`: the actions available for a note.
- `initialNoteStatus`: the starting status of a note.
- `isPublished`: the published-status check.
- `shouldStampPublishedAt`: a rule about whether to stamp a published timestamp, going by its name.
- `fitsBodyLength`: body-length rule.

The descriptions come from the export names. The file doesn't show the implementations.

## Relationships
- `src/modules/notes/domain/lifecycle.ts` is the only source of the exports. This file only re-exports it.
- The files in `services/` (`src/modules/notes/services/actions.ts`, `crud.ts`, `present.ts`, `transition.ts`) and the module's `src/modules/notes/index.ts` are graph neighbors, so they likely consume the domain rules through this barrel.
- `src/modules/notes/tests/unit/domain.test.ts` and `src/modules/notes/tests/unit/lifecycle.property.test.ts` are the unit and property tests for the domain and lifecycle rules.

## Notes
- Add new domain exports here as well as in `lifecycle.ts`. Anything left out of this list isn't part of the layer's public surface.
- The `@see` tag points to `docs/understand/domain-layer.md#_1-the-folder`. That doc explains when a module gets a `domain/` folder.
