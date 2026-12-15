---
source: tests/unit/kernel/ability-rows.test.ts
source_sha256: e774788e4b89475d83d5cd2398b05cbcd8d8b801849edc8a816b8cb0e957c64a
context_sha256: 4aa31c631a9ca664ef1faf7ab8204d8beedd0e76df80f20764151176161aa39d
generated_at: 2026-12-14T13:59:38.504998+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/ability-rows.test.ts

## Purpose
Unit tests for the per-row authorization helpers `permitsOnRows` and `holdsSet` from `@kernel/ability`. `permitsOnRows` answers "may this caller update or delete THIS row?" by asking the same ability that the query filter is compiled from, once per row. The `userId: $caller.id` condition in `authorization.yaml` is the only encoding of "own rows". The file is marked `// requires-module: notes`, so it depends on the note module's rules.

## Key elements
- `rowOf(userId)`: test helper that builds a note-like row `{ userId, status: 'draft' }`.
- `describe('permitsOnRows')` has four cases:
  - An `editor` can update and delete their own row but not another author's.
  - An `admin` can act on anyone's row.
  - A `customer` has no rule for `Note`, so every action comes back `false`.
  - A row cannot choose its tenant. A `tenantId: 'someone-else'` on the row is ignored, and the caller's own tenant is used.
- `describe('holdsSet')` has four cases:
  - An undeclared set (`NoSuchSet`) returns `false`, even for an admin.
  - An unrestricted caller (`admin`) holds `NoteManagement`.
  - A set needs every one of its rules. A `moderator` holds `NoteDisplay` (`display:Note`) but not `NoteManagement`, which adds `admin:Note`.
  - A `customer` holds none of `NoteDisplay`.

## Relationships
- `src/kernel/ability.ts`: the module under test. The file imports `permitsOnRows` and `holdsSet` from it through the `@kernel/ability` alias.
- `tests/support/callers.ts`: supplies `callerAs(role, id)`, which builds the caller identities (`editor`, `admin`, `customer`, `moderator`) used in every test.

## Notes
- `permitsOnRows(caller, subject, actions)` returns a function from a row to an object of `{ action: boolean }`. It is built once and then applied per row.
- The set and role names (`NoteDisplay`, `NoteManagement`, the roles) come from the note module's authorization config, not from this file. If that config changes, these tests need to change too.
