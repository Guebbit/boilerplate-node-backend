---
source: tests/unit/kernel/permissions.test.ts
source_sha256: e8f5ee3ea31043f55481d6eff2d20d4d52ab8b537d7e8e3194f1fb8b8febd9d2
context_sha256: b777b16569f6cabc97be9ac869116806a2415afc55a50085efe7fd9f6d92170b
generated_at: 2026-12-14T14:01:23.173190+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/permissions.test.ts

## Purpose
Unit tests for `@kernel/permissions`. They check that the generated authorization YAML files (`shared/authorization-keys.generated.yaml` and `shared/rules/authorization-roles.generated.yaml`) are validated against Zod schemas at import rather than just cast. A malformed file must fail loudly and name the problem. The tests also pin invariants of the real loaded rules, roles and audiences.

## Key elements
- **`validKeysDocument`**: a minimal valid keys document (actions, `implies`, scopes, one rule, one set). Each schema test breaks exactly one field of it.
- **`keysDocumentSchema` tests**: accepts a good document. Rejects an action outside the declared vocabulary, an `implies` entry naming an undeclared action, a rule with no scope, an unknown `stepUp` tier, and non-object `conditions`. Error text is checked via `z.prettifyError`.
- **`validAudience`**: a valid `audience` block built from `AUDIENCE_NAMES`.
- **`rolesDocumentSchema` tests**: accepts a good document. Rejects an unknown audience name (it is not silently dropped), a role with no `sets`, and an audience block missing one of the three computed roles.
- **"real shared authorization files" tests**:
  - Rules, sets and preset roles loaded non-empty.
  - `admin` holds every tenant rule by name, except those the `customer` audience already grants. There is no wildcard.
  - No staff role lists a rule that an audience already grants.
  - `admin` is `unrestricted`, and `manager` is not. `admin` stays unrestricted when `verified: false`.
  - `admin` holds no platform-scoped rule.
- **`permissionModelVersion` tests**: the version fingerprint changes when a rule is swapped (same count) or added or removed. It is unchanged by reordering, and it is a non-negative integer.
- **`role management`**: no preset role declares a `level`.
- **`audience roles`**:
  - `audienceOf` returns `guest`, `unverified` or `customer` from the session and its verified state.
  - `isAudienceName` separates audiences from stored staff roles.
  - Customers never get `create:Note`, but `editor` does.
  - The `customer` audience contains every rule from sets whose names end in `Own`, `Shopping` or `Storefront`.
  - The last visible test begins with "keeps the unverified audienc…", and the file is cut off there.
- Also imported: `callerInScope`, `staffRoleWithheld`, `SYSTEM_ACTOR`, `isSystemActor` and `systemCallerContext`. Their use is not visible in the shown portion.

## Relationships
- **`src/kernel/permissions.ts`**: the module under test. Importing it runs the YAML schema parsing, so a bad shared file would stop this test file from loading.
- **`tests/support/callers.ts`**: supplies `callerAs(name)` and `asRole(name)`, imported as `@tests/callers`. They build caller contexts whose `permissions` and `unrestricted` fields the tests inspect.

## Notes
- Schema-failure tests use `safeParse` and assert on `success` and on error text. They don't expect thrown errors.
- The design invariants in the comments are: audience rules are unioned into every account, so staff roles must not repeat them. Roles are lists of sets with no rank. `assign:Role` is the protection mechanism.
- The tenant/platform separation is enforced by a test: `admin` must never hold a platform rule.
