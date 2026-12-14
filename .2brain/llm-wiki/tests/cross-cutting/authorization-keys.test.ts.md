---
source: tests/cross-cutting/authorization-keys.test.ts
source_sha256: af27857faff5c79c13d2020ea2fa03bc4f3941600c104df5cda68c7a01b96144
context_sha256: 2289283f1a79b8ec52986deae1396bb8617ac6445ecf3f24171cfcb88db07981
generated_at: 2026-12-14T08:27:16.604915+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/authorization-keys.test.ts

## Purpose
Consistency tests for the shared authorization artefacts: the declared permission rules, permission sets, and preset roles. It verifies the files both backends read are well-formed and that every preset role is expressible, catching a role that "looks populated and grants nothing" before anything runs. It is the static counterpart to the runtime `assertDeclared` check, which refuses the mistake at grant time.

## Key elements
- `declared` — set of all rule ids from `PERMISSION_RULES`.
- `audiences` — one `RoleLookup` per `AUDIENCE_NAMES` entry (scope `tenant`, permissions from `AUDIENCE_ROLES`).
- `roles` — `PRESET_ROLES` plus `audiences`; the roles whose permission keys must all be declared.
- `describe('the declared rules')` — checks that:
  - ids are unique and equal `action:subject`;
  - subjects are PascalCase and actions lower-case (ids are stored in credentials);
  - ids never contain `self` or `any`;
  - every `deniedCode` exists in `ERROR_CODES`;
  - `IMPLIED_ACTIONS` keys are lower-case and each maps to a non-empty list.
- `describe('the permission sets')` — checks that:
  - set names are unique and PascalCase;
  - each bundled rule exists and belongs to the set's own module;
  - no declared rule is left outside every set.
- `describe('the preset roles')` — for each role (via `it.each`), checks that:
  - every permission passes `assertDeclared`;
  - every permission's rule scope matches the role's scope.

  It also pins the unrestricted tenant roles to exactly `['admin', 'system']`, and asserts there are zero declared platform rules.
- `describe('assertDeclared')` — throws `/not declared/` for an unknown rule and for a near-miss (`read:Products`); returns the rule for `read:Note`.

## Relationships
- Imports from `@kernel/permissions` (`src/kernel/permissions.ts`): `PERMISSION_RULES`, `PERMISSION_SETS`, `PRESET_ROLES`, `AUDIENCE_NAMES`, `AUDIENCE_ROLES`, `IMPLIED_ACTIONS`, `findRule`, `ruleId`, `isUnrestrictedRole`, `assertDeclared`, and the `RoleLookup` type. All assertions run against that module's data and helpers.
- Imports `ERROR_CODES` from `@api/error-codes` to validate `deniedCode` values.
- Comments refer to a sibling conformance suite (proving the two backends agree). The tests themselves only touch the data exposed through `src/kernel/permissions.ts`.

## Notes
- `system` is expected to be unrestricted because it aliases `admin`'s sets in the YAML. The comment points to `SYSTEM_ACTOR` in `src/kernel/permissions.ts`.
- The platform-rule test asserts `toHaveLength(0)` ("no platform rule on this tier"). Its comment describes `read:ObservabilitySnapshot` as the one declared platform rule. The assertion expects none, so the comment and test disagree. Check which is current before changing either.
- The test titled "unrestricted" is a derived property (holds every rule in its scope). The comment warns it can be trivially true where a scope declares few rules, so it is not evidence of a "super-admin".
