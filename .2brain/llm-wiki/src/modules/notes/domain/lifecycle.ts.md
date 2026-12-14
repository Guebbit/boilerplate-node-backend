---
source: src/modules/notes/domain/lifecycle.ts
source_sha256: 47451946befc585fb3457534e6317319f28a3cd1fdf6e13d052666bcd58f21c3
context_sha256: 999e7d08c2e9e6ef3d8e1881945a87353532db425d0c16baafad0eaadbf91b30
generated_at: 2026-12-14T08:13:37.173855+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/domain/lifecycle.ts

## Purpose
Pure, I/O-free rules for a note's life: statuses draft, published and archived, the events that move between them, what actions a caller may take, and two small facts (when to stamp `publishedAt`, body-length check). The transition graph is declared once here as a table and fed to the generic `defineLifecycle` primitive, which checks it at load.

## Key elements
- `NoteEvent`: the union `'publish' | 'archive' | 'unarchive'`. Each name matches an endpoint, `POST /notes/{id}/<event>`.
- `NOTE_EVENTS`: the `as const` event table of `from` statuses and a `to` status per event:
  - `publish`: draft → published.
  - `archive`: draft or published → archived.
  - `unarchive`: archived → draft.
  - It is typed with `satisfies Record<NoteEvent, LifecycleEvent<NoteStatus>>`.
- `initialNoteStatus`: the status of every new note, which is `draft`.
- `canApply(event, status)`: whether the lifecycle allows the event from that status.
- `statusAfter(event)`: the status the event leaves the note in.
- `noteActionsFor(status, permits)`: builds a `NoteActions` object. The `publish`, `archive` and `unarchive` flags are `permits.update && canApply(...)`. `update` and `delete` pass straight through from `permits`.
- `isPublished(status)`: true when the status is `published`. This is the check for whether anyone, signed in or not, may read the note.
- `shouldStampPublishedAt(nextStatus, alreadyPublishedAt)`: true only when the next status is `published` and no stamp exists yet.
- `fitsBodyLength(body, maximum)`: true when `body.length <= maximum`.

## Relationships
- `src/domain-primitives/lifecycle.ts`: supplies `defineLifecycle` and the `LifecycleEvent` type. Its result gives `initial`, `allows` and `toOf`, which this file wraps.
- `src/types/index.ts`: supplies the `NoteStatus` enum and the `NoteActions` type.
- `src/modules/notes/domain/index.ts`: the domain barrel for this module (presumably re-exporting these helpers).
- `src/modules/notes/services/actions.ts`, `crud.ts`, `present.ts` and `transition.ts`: service-layer neighbors in the dependency graph. They are the consumers of these rules.
- `src/modules/notes/tests/unit/domain.test.ts` and `lifecycle.property.test.ts`: unit and property tests covering this file.

## Notes
- The contract carries only the status enum and the `actions` flags, never the graph. Each verb endpoint names its "from" statuses in one line.
- A published note is withdrawn by archiving it. Only an archived note can return to draft.
- `publishedAt` is stamped once, so re-publishing after an archive keeps the original date.
- Permission and lifecycle are separate concerns. The lifecycle decides which moves exist, and the `update` key decides whether this caller may make any of them.
- The body ceiling passed to `fitsBodyLength` is the deployment's own and may sit below the contract's.
