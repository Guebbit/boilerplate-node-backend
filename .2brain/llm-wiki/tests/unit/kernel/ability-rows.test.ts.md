---
source: tests/unit/kernel/ability-rows.test.ts
source_sha256: e774788e4b89475d83d5cd2398b05cbcd8d8b801849edc8a816b8cb0e957c64a
context_sha256: 4aa31c631a9ca664ef1faf7ab8204d8beedd0e76df80f20764151176161aa39d
generated_at: 2026-12-14T09:15:32.275487+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/ability-rows.test.ts

## Purpose
Unit tests for two functions from `@kernel/ability`: `permitsOnRows` (the per-row answer to "may this caller update or delete THIS row?") and `holdsSet` (whether a caller holds every rule of a named set). The header comment notes that the only encoding of "own rows" is the `userId: $caller.id` condition in `authorization.yaml`. `permitsOnRows` asks the same ability that the query filter is compiled from, once per row. The file is tagged `// requires-module: notes`.

## Key elements
- `rowOf(userId)`: test helper that builds a note-shaped row `{ userId, status: 'draft' }`.
- `describe('permitsOnRows')`:
  - An `editor` can update and delete their own row but not another author's.
  - An `admin` can act on anyone's row.
  - A `customer` has no rule for `Note`, so every action is `false`.
  - A row's `tenantId` is ignored. The caller's own tenant is used, so a row with `tenantId: 'someone-else'` still gets `{ update: true }`.
- `describe('holdsSet')`:
  - Returns `false` for an undeclared set (`NoSuchSet`), even for an admin.
  - Returns `true` for an unrestricted caller (`admin`) on `NoteManagement`.
  - A set needs every rule. A `moderator` holds `NoteDisplay` but not `NoteManagement`, which adds `admin:Note`.
  - Returns `false` for a `customer` on `NoteDisplay`.

## Relationships
- `src/kernel/ability.ts`: provides the `permitsOnRows` and `holdsSet` functions under test, imported through the `@kernel/ability` alias.
- `tests/support/callers.ts`: provides `callerAs(role, id)`, which builds the caller objects (`editor`, `admin`, `customer`, `moderator`) passed to both functions.

## Notes
- `permitsOnRows(caller, subject, actions)` returns a function. That function maps a row to an object of booleans keyed by the requested actions, so the result only has the actions you asked for.
- The tests depend on the `notes` module's `authorization.yaml` rules. The sets `NoteDisplay` (`display:Note`) and `NoteManagement` (adds `admin:Note`) come from that configuration, not from this file.
