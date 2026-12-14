---
source: tests/unit/kernel/permissions.test.ts
source_sha256: e8f5ee3ea31043f55481d6eff2d20d4d52ab8b537d7e8e3194f1fb8b8febd9d2
context_sha256: b777b16569f6cabc97be9ac869116806a2415afc55a50085efe7fd9f6d92170b
generated_at: 2026-12-14T09:16:45.198319+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/permissions.test.ts

## Purpose
Unit tests for the permission kernel (`@kernel/permissions`). They check that the shared YAML authorization files (keys and roles) are validated by Zod schemas rather than merely cast, and that the loaded permission model, preset roles and audience roles uphold their structural invariants. A malformed file must fail loudly instead of loading a rule that never matches.

## Key elements
- **`validKeysDocument`**: a minimal valid keys document (actions, implies, scopes, one rule, one set). Each `keysDocumentSchema` test breaks exactly one field of it.
- **`validAudience`**: a valid `audience` block built from `AUDIENCE_NAMES`, reused by the roles-schema tests.
- **`describe('keysDocumentSchema')`**: accepts a well-formed document. Refuses an unknown action, an `implies` entry naming an undeclared action, a rule with no scope, an unknown `stepUp` tier, and non-object `conditions`. Error messages are checked via `z.prettifyError`.
- **`describe('rolesDocumentSchema')`**: accepts a valid document. Refuses an unknown audience name, a role with no `sets`, and an audience block missing one of the three computed roles.
- **`describe('the real shared authorization files')`**:
  - The real files loaded at import, so `PERMISSION_RULES`, `PERMISSION_SETS` and `PRESET_ROLES` are non-empty.
  - `admin` holds every tenant rule by name, except those the `customer` audience already grants.
  - No staff role lists an audience rule.
  - `admin` stays `unrestricted` whether or not its address is verified.
  - `admin` holds no platform-scope rule.
- **`describe('permissionModelVersion')`**: the fingerprint changes when a rule is swapped (same count) or added/removed. It is unchanged by reordering and is a non-negative integer.
- **`describe('role management')`**: no preset role declares a `level`.
- **`describe('audience roles')`**:
  - `audienceOf` maps no session to `guest`, an unverified session to `unverified` and a verified one to `customer`.
  - `isAudienceName` tells audiences from stored staff roles.
  - Customers and unverified accounts lack `create:Note`; `editor` has it.
  - The customer audience includes every set whose name ends in `Own`, `Shopping` or `Storefront`.
  - The test file is cut off at this point in the source I was given, so later tests are not covered here.

## Relationships
- **`src/kernel/permissions.ts`** (imported as `@kernel/permissions`): the module under test. The tests use its schemas (`keysDocumentSchema`, `rolesDocumentSchema`), loaded data (`PERMISSION_RULES`, `PERMISSION_SETS`, `PRESET_ROLES`, `AUDIENCE_ROLES`, `AUDIENCE_NAMES`) and helpers (`audienceOf`, `isAudienceName`, `callerInScope`, `permissionModelVersion`). The imports also include `staffRoleWithheld`, `SYSTEM_ACTOR`, `isSystemActor` and `systemCallerContext`, which are used in the part of the file that is cut off.
- **`tests/support/callers.ts`** (imported as `@tests/callers`): supplies `callerAs(role)` and `asRole(role)`, which build caller contexts for the `unrestricted` and `permissions` assertions.

## Notes
- Because the real YAML files are parsed at import of `@kernel/permissions`, a schema failure breaks loading of the whole test file, not just one test. The "parsed without throwing" test is the visible confirmation that this did not happen.
- There is no wildcard in the model. `admin` is unrestricted only because it lists every tenant set, and the tests guard against a new set being forgotten.
- Audience rules are unioned into every account, so staff roles must not repeat them.
