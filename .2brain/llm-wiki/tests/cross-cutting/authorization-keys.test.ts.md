---
source: tests/cross-cutting/authorization-keys.test.ts
source_sha256: 77ba738f699b5769931d3eb1c66150074abfe21cdfae6415b014d1626e757659
context_sha256: 6a3d4c191e3dbdc97f67871ae3975e1b07834dd4be28c9288f6a9da3d9c3ed93
generated_at: 2026-12-25T00:43:43.130606+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/authorization-keys.test.ts

## Purpose
A consistency test for the shared authorization artefacts. It checks that the declared permission rules, permission sets and preset roles agree with each other, and that every preset role can be expressed in terms of declared rules. The neighboring conformance suite proves the two backends agree. This file proves the files they both read are valid. It catches the failure where a role names a set nobody declares, which gives a role that looks populated but grants nothing. It runs before anything is executed. `assertDeclared` enforces the same rule at runtime, at the point where a grant is made.

## Key elements
- **`declared`**: the set of every id in `PERMISSION_RULES`.
- **`audiences`**: one `RoleLookup` per name in `AUDIENCE_NAMES`. Each has tenant scope and the permissions from `AUDIENCE_ROLES`.
- **`roles`**: `PRESET_ROLES` plus `audiences`. Every role in this list must hold only declared keys.
- **`describe('the declared rules')`**: checks that:
  - ids are unique.
  - each id equals `action:subject`.
  - subjects are PascalCase.
  - actions are lower-case and may end in `All`.
  - `self` and `any` never appear in a name.
  - any `deniedCode` exists in `ERROR_CODES`.
  - the staff actions in `IMPLIED_ACTIONS` (every action except `write`) end in `All` and each implies its plain counterpart.
- **`WriteCheckRule`, `STAFF_READ_SUBJECTS`, `refusedKinds`**: the fixture shape, the subjects whose plain `read` is a staff check, and a helper that returns the credential kinds a rule refuses.
  - `credential: false` refuses all of `BEARER_CREDENTIAL_KINDS`.
  - `{ notFor }` refuses the kinds it names.
  - An unmarked rule refuses none.
- **`brokenWriteRules`**: returns the ids of `write` rules that break the verb's contract. A rule is broken if any of these holds:
  - There is no sibling `read:<subject>`.
  - The `read` has different conditions.
  - The conditions lack `userId: '$caller.id'`.
  - The subject is in `STAFF_READ_SUBJECTS`.
  - The `write` refuses fewer credential kinds than its `read`.
- **`describe('a write rule')`**: runs `brokenWriteRules` against the real rules and expects no offenders. A second test is a canary. It runs the check on fixtures that break each condition and asserts the exact list of offenders, so the real check cannot pass vacuously.
- **`describe('the permission sets')`**: checks that:
  - set names are unique and PascalCase.
  - every bundled rule exists and belongs to the set's own module.
  - no declared rule is left outside every set.
- **`describe('the preset roles')`**: uses `it.each` over `roles` to check that each role holds only rules `assertDeclared` accepts, and that each rule's scope matches the role's scope. It also checks that exactly two tenant roles are unrestricted, `admin` and `system`. The visible part of the file ends partway through a test about `operator`.

## Relationships
- **`src/kernel/permissions.ts`**: the main subject under test. The file imports the rule, set and role data (`PERMISSION_RULES`, `PERMISSION_SETS`, `PRESET_ROLES`, `AUDIENCE_ROLES`, `AUDIENCE_NAMES`, `IMPLIED_ACTIONS`). It also imports the helpers `assertDeclared`, `findRule`, `isUnrestrictedRole`, `ruleId` and the `RoleLookup` type. A comment points to its `SYSTEM_ACTOR`.
- **`src/kernel/authentication.ts`**: supplies `BEARER_CREDENTIAL_KINDS` and the `BearerCredentialKind` type. These feed the credential-refusal logic in the `write` invariant.

## Notes
- `ERROR_CODES` comes from `@api/error-codes`. `deniedCode` values are checked against it.
- Role definitions live in `authorization-roles.generated.yaml`, as described in the file's comments. `system` aliases `admin`'s sets there.
- "Unrestricted" is derived, not a token: a role holds every rule its own scope declares. For `operator` this is trivially true while platform scope has a single rule, `read:ObservabilitySnapshot`. It does not make `operator` a super-admin, because `operator` holds no tenant rules. A test pins this so a second platform rule is a deliberate change.
- `system` is unrestricted because it aliases `admin`'s sets, so the two cannot drift apart.
