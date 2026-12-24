---
source: tests/unit/kernel/ability-rows.test.ts
source_sha256: 14d7b318ac4b956edc8fc9ec11307c425a1abda85b970d60f561fceedcae0451
context_sha256: 4aa31c631a9ca664ef1faf7ab8204d8beedd0e76df80f20764151176161aa39d
generated_at: 2026-12-24T04:36:40.348019+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/ability-rows.test.ts

## Purpose
Unit tests for two helpers in `@kernel/ability`: `permitsOnRows`, which answers "may this caller update or delete THIS row?" per row, and `holdsSet`, which answers whether a caller holds every rule of a named permission set. The file's header says the `authorization.yaml` conditions (e.g. `userId: $caller.id`) are the only encoding of "own rows". `permitsOnRows` asks the same ability the query filter is compiled from, once per row. The file carries a `// requires-module: notes` marker.

## Key elements
- `rowOf(userId)`: test helper that builds a note-style row `{ userId, status: 'draft' }`.
- `describe('permitsOnRows')`:
  - An `editor` can update and delete its own row but not another author's.
  - An `admin` can act on anyone's row.
  - A `customer` has no rule for `Note`, so every action is `false`.
  - A row cannot choose its tenant. A row carrying `tenantId: 'someone-else'` is still permitted, because the caller's own tenant is used.
- `describe('holdsSet')`:
  - It returns `false` for an undeclared set (`NoSuchSet`), even for an admin.
  - It returns `true` for an unrestricted caller (admin on `NoteManagement`).
  - It requires every rule in the set. A `moderator` holds `NoteDisplay` (`readAll:Note`) but not `NoteManagement`, which adds `updateAll:Note` and `deleteAll:Note`.
  - It returns `false` for a caller holding none of the set (`customer` on `NoteDisplay`).

## Relationships
- `src/kernel/ability.ts`: the module under test. The tests import `permitsOnRows` and `holdsSet` from it.
- `tests/support/callers.ts`: supplies `callerAs(role, id)`, which builds the caller for the `editor`, `admin`, `customer` and `moderator` roles used here.

## Notes
- `permitsOnRows(caller, subject, actions)` returns a function. Calling it on a row gives an object keyed by the requested actions, such as `{ update, delete }`.
- The tests rely on the `Note` subject and the `NoteDisplay` and `NoteManagement` sets being declared in the authorization config. That is presumably why the file carries the `requires-module: notes` marker.
