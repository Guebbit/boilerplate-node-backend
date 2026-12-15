---
source: src/modules/users/tests/unit/actions.test.ts
source_sha256: a702f8af639cb5958b0fdfab182f65e7b172611b8cd229be98a84b631527160a
context_sha256: b615451e25e0157fd06124275208ef6a56704ccc44c281c1128f211ab72f2c4b
generated_at: 2026-12-14T12:30:44.030644+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/unit/actions.test.ts

## Purpose
Unit tests for `userActionsFor`, treated as a pure table: caller role × account state → a set of action flags. The module doc says the same checks run over real routes in the users contract suite. Here each case names the permission key or account state that drives the result.

## Key elements
- `liveAccount` — an `ActionsSubject` (`{ id: 'owner' }`) with no `deletedAt` or `active` set. It's the default row for most cases.
- `callerOf(role, id = 'caller')` — returns `callerContextAs(role, id).caller`, the staff caller as it appears on `request.caller`.
- `describe('userActionsFor — the keys')` — checks flags against the caller's permissions:
  - A moderator gets `update`, `delete`, `hardDelete` and `deactivate`, but not the role moves, `restore` or `activate`.
  - Support gets only `update`.
  - `assignRole` needs `assign:Role` (tested with admin). It also applies on the caller's own account.
  - `revokeRole` is true only when the account has a role and that role is a tenant role. A platform role gives false.
  - On a deleted account, neither role move is offered.
  - A caller without `assign:Role` gets neither role move, even on itself.
- `describe('userActionsFor — the protection of staff accounts')`:
  - A staff account the caller can't manage gets every flag false.
  - The caller's own account is judged like any other. A moderator acting on their own staff account gets `update: false`.
- `describe('userActionsFor — the account's state')`:
  - `restore` is offered on a deleted account only until `purgeAt`. A `now` argument is passed to make this deterministic.
  - A deleted account gets `delete: false`, `restore: true` and `hardDelete: true`.
  - A deactivated account (`active: false`) offers `activate` and not `deactivate`.
  - A missing `active` is read as active.

## Relationships
- Imports `userActionsFor` and the `ActionsSubject` type from `src/modules/users/services/actions.ts`, which is the unit under test.
- Imports `callerContextAs` from `tests/support/callers.ts` (via the `@tests/callers` alias) to build role-specific callers.

## Notes
- The tests show the argument order of `userActionsFor`: `(subject, <boolean>, <boolean>, caller, now?)`. From the tests, the two booleans appear to mean "the account has a role" and "that role is a tenant role". The names are not visible in this file, so check the service before relying on this.
- The `now` argument is only used in the `purgeAt` test. A `purgeAt` equal to `now` counts as past, so `restore` is false.
