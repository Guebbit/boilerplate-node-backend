---
source: tests/unit/kernel/permissions.test.ts
source_sha256: 1f5d31b2337cc158b87860c8015dae22a007ebcc05e58d9448e2f6456c4bfac6
context_sha256: b777b16569f6cabc97be9ac869116806a2415afc55a50085efe7fd9f6d92170b
generated_at: 2026-12-24T23:43:06.304344+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/permissions.test.ts

## Purpose
Unit tests for `src/kernel/permissions.ts`. They check that the Zod schemas for the generated shared YAML files (`authorization-keys.generated.yaml` and `authorization-roles.generated.yaml`) reject malformed input loudly. They also check invariants of the real, loaded permission model: admin coverage, audience separation, and version fingerprinting.

## Key elements
- **`validKeysDocument`**: a minimal valid keys document (actions, `implies`, scopes, one rule, one set). Each `keysDocumentSchema` test breaks exactly one field of it.
- **`describe('keysDocumentSchema')`**:
  - Accepts a well-formed document.
  - Refuses these:
    - an action outside the declared vocabulary, with the error naming `rules` and `action`;
    - an `implies` entry naming an undeclared action;
    - a rule with no `scope`;
    - an unknown `stepUp` tier;
    - non-object `conditions`.
  - Accepts the `credential` marks `false` and `{ notFor: [...] }` with `api_key` and/or `personal_token`.
  - Refuses `credential` marks of `true`, an empty `notFor`, the `session` kind, unknown kinds, a non-list `notFor` and unknown extra keys.
- **`validAudience`**: a valid `audience` block built from `AUDIENCE_NAMES`.
- **`describe('rolesDocumentSchema')`**:
  - Accepts a well-formed document.
  - Refuses these:
    - an unknown audience name (`visitor`), rather than dropping it;
    - a role with no `sets`;
    - an audience block missing `customer`.
- **`describe('the real shared authorization files')`**:
  - Asserts that `PERMISSION_RULES`, `PERMISSION_SETS` and `PRESET_ROLES` are non-empty. This proves the import-time parse succeeded.
  - `admin` lists every tenant-scope rule by name, except those the `customer` audience already grants. There is no wildcard.
  - No staff role lists a rule that belongs to an audience.
  - `admin` stays `unrestricted` even when `verified: false`, via `callerInScope`. `manager` is not unrestricted.
  - `admin` holds no platform-scope rule.
- **`describe('permissionModelVersion')`**: the fingerprint changes when a rule is swapped (same count) and when a rule is added or removed.
- **`describe('audience roles')`**:
  - `audienceOf` returns `guest`, `unverified` or `customer` from the session and its `verified` flag.
  - `isAudienceName` separates audiences from stored staff roles.
  - Customers (`unverified` and `customer`) lack `create:Note`; `editor` has it.
  - The customer audience includes every set whose name ends in `Own`, `Shopping` or `Storefront`. The visible part of the file ends partway through this test.
- **Also imported**: `staffRoleWithheld`, `SYSTEM_ACTOR`, `isSystemActor` and `systemCallerContext`. The visible portion does not show how they are used.

## Relationships
- **`src/kernel/permissions.ts`** (via `@kernel/permissions`): the module under test. It parses the YAML files against its schemas at import time, so a bad file would stop this test file from loading at all.
- **`tests/support/callers.ts`** (via `@tests/callers`): provides `callerAs(name)` and `asRole(name)`. These build caller contexts for the admin, manager, editor, `unverified` and `customer` checks.

## Notes
- Schema failures are checked with `z.prettifyError` so that error messages name the offending field or value.
- The version-fingerprint tests exist because a bare rule count cannot detect a rename or a rule-for-rule swap. A stale client cache would go unnoticed.
- The audience is computed per request and never stored. Staff roles therefore must not repeat audience rules.
