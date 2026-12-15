---
source: tests/cross-cutting/authorization-keys.test.ts
source_sha256: 5d286e1b81241d14aa1f1e27ae57af974cc1b83c07700a5f66ac30dacba08400
context_sha256: 2289283f1a79b8ec52986deae1396bb8617ac6445ecf3f24171cfcb88db07981
generated_at: 2026-12-14T12:54:19.466452+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/authorization-keys.test.ts

## Purpose
A consistency test for the shared permission artefacts: the declared permission rules and sets, and the preset and audience roles built on them. It checks that these files are valid before anything runs. A preset role that names an undeclared rule would seed a shop whose staff look populated but can't do anything. The neighbouring conformance suite checks that the two backends agree. This file checks that the data they both read makes sense. It is the static counterpart to the runtime `assertDeclared` guard.

## Key elements
- **`declared`**: a set of every id in `PERMISSION_RULES`.
- **`audiences`**: one `RoleLookup` per name in `AUDIENCE_NAMES`, with scope `tenant` and the permissions from `AUDIENCE_ROLES`.
- **`roles`**: `PRESET_ROLES` plus `audiences`. These are the roles whose permission keys get validated.
- **`describe('the declared rules')`**:
  - Ids are unique.
  - Each id equals `action:subject`.
  - Subjects are PascalCase and actions are lower-case, because ids are stored in credentials.
  - No id contains the words `self` or `any`.
  - Any `deniedCode` exists in `ERROR_CODES`.
  - `IMPLIED_ACTIONS` has lower-case keys, each with a non-empty list of implied actions.
- **`describe('the permission sets')`**:
  - Set names are unique and PascalCase.
  - Each rule in a set resolves via `findRule` and belongs to the set's own module.
  - No declared rule is left out of every set, since an unbundled rule grants nothing.
- **`describe('the preset roles')`**:
  - Each role (via `it.each`) holds only declared rules, checked with `assertDeclared`.
  - Each role holds only rules from its own scope.
  - Exactly two unrestricted tenant presets exist, `admin` and `system`, in that order. `system` aliases `admin`'s sets through a YAML alias.
  - `operator` is unrestricted in platform scope, which currently has exactly one declared rule.
- **`describe('assertDeclared')`**:
  - It throws `/not declared/` for an unknown rule.
  - It also throws for a near-miss such as `read:Products`.
  - It returns the rule for a declared one, such as `read:Note`.

## Relationships
- Imports `PERMISSION_RULES`, `PERMISSION_SETS`, `PRESET_ROLES`, `AUDIENCE_NAMES`, `AUDIENCE_ROLES`, `IMPLIED_ACTIONS`, `findRule`, `ruleId`, `assertDeclared`, `isUnrestrictedRole` and the `RoleLookup` type from `src/kernel/permissions.ts` (`@kernel/permissions`). The tests only read and validate that module's exports.
- Imports `ERROR_CODES` from `@api/error-codes` to validate each rule's `deniedCode`.
- A comment refers to `SYSTEM_ACTOR` in the permissions kernel as the reason `system` aliases `admin`.

## Notes
- The operator test is meant to fail when a second platform rule is declared. "Unrestricted" means the role holds every rule in its scope, so it is only trivially true for `operator` today. It does not make `operator` a super-admin, because `operator` holds no tenant rules.
- `describe`, `it` and `expect` are used without imports, so the test runner must provide them as globals.
