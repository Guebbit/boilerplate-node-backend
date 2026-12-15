---
source: src/modules/notes/domain/lifecycle.ts
source_sha256: 47451946befc585fb3457534e6317319f28a3cd1fdf6e13d052666bcd58f21c3
context_sha256: 999e7d08c2e9e6ef3d8e1881945a87353532db425d0c16baafad0eaadbf91b30
generated_at: 2026-12-14T11:59:24.677160+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/domain/lifecycle.ts

## Purpose
Defines the note lifecycle (draft, published, archived) as pure domain rules with no I/O. It declares the allowed events and their status transitions in one `as const` table. It builds the lifecycle through the shared `defineLifecycle` primitive and exposes small predicates and helpers derived from it.

## Key elements
- `NoteEvent`: the union `'publish' | 'archive' | 'unarchive'`. Each event is named after the endpoint that triggers it (`POST /notes/{id}/<event>`).
- `NOTE_EVENTS`: the transition table.
  - `publish`: draft → published.
  - `archive`: draft or published → archived.
  - `unarchive`: archived → draft.
  - The table is checked with `satisfies Record<NoteEvent, LifecycleEvent<NoteStatus>>`.
- `initialNoteStatus`: the starting status for new notes, which is `draft`.
- `canApply(event, status)`: whether the lifecycle allows the event from that status.
- `statusAfter(event)`: the status the event leaves the note in.
- `noteActionsFor(status, permits)`: builds a `NoteActions` object. `publish`, `archive` and `unarchive` are true only if `permits.update` is true and the lifecycle allows the event. `update` and `delete` mirror the caller's permits.
- `isPublished(status)`: whether the status is `published`. Its doc comment ties this to who may read a note.
- `shouldStampPublishedAt(nextStatus, alreadyPublishedAt)`: true only when the note is becoming `published` and has no `publishedAt` yet.
- `fitsBodyLength(body, maximum)`: whether `body.length <= maximum`, for a deployment-specific limit.

## Relationships
- `src/domain-primitives/lifecycle.ts`: supplies `defineLifecycle` and the `LifecycleEvent` type. The table is validated once at module load.
- `src/types/index.ts`: supplies the `NoteStatus` enum and the `NoteActions` type.
- `src/modules/notes/domain/index.ts`: the domain barrel for this module.
- `src/modules/notes/services/*` (`actions`, `crud`, `present`, `transition`) and the unit tests (`domain.test.ts`, `lifecycle.property.test.ts`) are neighbors in the dependency graph. They are the places where these rules are used or tested.

## Notes
- Only an archived note can return to draft. A published note is withdrawn by archiving it, not by reverting it.
- `publishedAt` is stamped only on the first publish, so re-publishing after an unarchive keeps the original date.
- `noteActionsFor` gates all three lifecycle actions on the `update` permission. The lifecycle decides which moves are possible, and the caller's keys decide whether they may make them.
- The contract carries the status enum and the `actions` flags, but not the transition graph. Each verb endpoint names its "from" statuses separately.
