---
source: tests/cross-cutting/authorization-keys.test.ts
source_sha256: 31f3eb68e2b3ef483ecb952a2e1a9d41f64d808986f3f6555e3054b9dc24abf4
context_sha256: 6a3d4c191e3dbdc97f67871ae3975e1b07834dd4be28c9288f6a9da3d9c3ed93
generated_at: 2026-12-24T23:35:48.262225+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/authorization-keys.test.ts

## Purpose
Checks that the shared permission artefacts are internally consistent and that every preset role can be expressed in them. The conformance suite next door shows that the two backends agree. This file shows the files they both read are valid. It catches a preset role that names an undeclared permission set before anything runs. That mistake would otherwise produce a role that looks populated but grants nothing. `assertDeclared` enforces the same rule at runtime, where a grant is made.

## Key elements
- **`declared`**: the set of ids from `PERMISSION_RULES`.
- **`audiences` / `roles`**: one `RoleLookup` per name in `AUDIENCE_NAMES` (tenant scope, using `AUDIENCE_ROLES[name].permissions`). `roles` is `PRESET_ROLES` plus these audiences. Its roles are the ones whose keys must be declared.
- **`WriteCheckRule`, `refusedKinds`, `brokenWriteRules`**: the `write` invariant check. `refusedKinds` returns the credential kinds a rule refuses. That is all of `BEARER_CREDENTIAL_KINDS` when `credential === false`, the `notFor` list when set, and none when unmarked. `brokenWriteRules` returns the ids of `write` rules that break any of these conditions:
  - There is no `read:<subject>` rule.
  - The `read` has different conditions.
  - The `write` lacks `userId: '$caller.id'`.
  - The subject is in `STAFF_READ_SUBJECTS` (`Return`, `TaxRule`, `Translation`, `InvoicingSetting`).
  - The `write` does not refuse every credential kind its `read` refuses.
- **`describe('the declared rules')`**:
  - Ids are unique.
  - `id` equals `action:subject`.
  - Subjects are PascalCase, and actions are lower-case with an optional `All` suffix.
  - `self` and `any` never appear in ids.
  - Every `deniedCode` exists in `ERROR_CODES`.
  - Every `IMPLIED_ACTIONS` entry other than `write` is a staff action ending in `All` that implies its plain action (the same name without `All`).
- **`describe('a write rule')`**: runs `brokenWriteRules` on the real rules and expects no offenders. A canary fixture exercises each failure mode and expects the exact list of broken ids. This keeps the real check from passing vacuously.
- **`describe('the permission sets')`**:
  - Names are unique and PascalCase.
  - Each bundled rule exists and belongs to the set's own module.
  - No declared rule is left outside every set.
- **`describe('the preset roles')`**: runs against every role in `roles`.
  - `assertDeclared` must not throw for any permission the role holds.
  - Each permission's scope must match the role's scope.
  - The tenant-scope unrestricted roles must be exactly `['admin', 'system']`.
- **`describe('assertDeclared')`**: throws `/not declared/` for an unknown rule and for a near-miss (`read:Products`). It returns the rule for `read:Note`.

## Relationships
- **`src/kernel/permissions.ts`**: the main subject under test. The file imports the rules, sets, preset roles, audience data, `IMPLIED_ACTIONS`, `findRule`, `ruleId`, `assertDeclared`, `isUnrestrictedRole` and `RoleLookup` from it.
- **`src/kernel/authentication.ts`**: supplies `BEARER_CREDENTIAL_KINDS` and `BearerCredentialKind`. These let the `write` check compare which credential kinds a rule refuses.
- It also imports `ERROR_CODES` from `@api/error-codes` to validate `deniedCode`.

## Notes
- The `system` actor is expected to be unrestricted because it aliases `admin`'s sets in `authorization-roles.generated.yaml`, as the in-test comment explains. See `SYSTEM_ACTOR` in `src/kernel/permissions.ts`.
- Rule ids are stored in credentials, which is why the naming format is checked strictly.
- Role permission strings are split with `id.split(':', 2)` into action and subject.
