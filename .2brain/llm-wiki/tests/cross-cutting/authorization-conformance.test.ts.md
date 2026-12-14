---
source: tests/cross-cutting/authorization-conformance.test.ts
source_sha256: c286fe383eb6647a4b117be0c8fbafd28c4ad42b864bc23f3b07c804783949aa
context_sha256: 59a87fa80d03e928d2778ea7014dee1f06f499bbdbdb432e0388e039af7cab48
generated_at: 2026-12-14T08:27:02.030983+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/authorization-conformance.test.ts

## Purpose
Runs the shared `shared/cases/authorization.cases.yaml` file against this repository's CASL-based evaluator. The same YAML is committed byte-for-byte in the PHP twin backend (Laravel Gate and Policies), so each side checks its own implementation against one set of expected answers. It includes DENY cases, so a widened scope gets caught, which an allow-only check would not catch.

## Key elements
- `CaseCaller` (interface): a caller as written in the YAML. It has `id`, `scope`, `tenantId`, plus optional `role`, `audience`, and raw `permissions`.
- `ConformanceCase` (interface): one YAML row with `name`, `caller`, `action`, `subject`, `resource`, and `expect` (`'allow' | 'deny'`).
- `cases`: the YAML parsed with `yaml`, read synchronously from `shared/cases/authorization.cases.yaml`, resolved two directories up from the test file.
- `callerOf`: builds a `Caller` through `assembleCaller`. It merges, de-duplicated with a `Set`, the permissions of the caller's `role` (`permissionsOfRole`), the permissions of its `audience` (`AUDIENCE_ROLES[audience].permissions`), and any raw `permissions`.
- `MIN_CASES`, `MIN_DENY`, `MIN_ALLOW`: floors, each currently 1.
- Test "reads enough cases to be worth running": asserts the total, deny, and allow counts each meet their floor.
- `it.each` over all cases: titled `%s: %s` (expectation, name). It calls `buildAbility(callerOf(...)).can(action, subject(type, {...resource}))` and compares `allow` or `deny` with `expect`.

## Relationships
- `src/kernel/ability.ts`: supplies `buildAbility`, the evaluator under test.
- `src/kernel/permissions.ts`: supplies `AUDIENCE_ROLES`, `assembleCaller`, `permissionsOfRole`, and the `AudienceName` type. These expand roles and audiences from the roles file into permissions.
- `src/types/auth-context.ts` / `src/types/index.ts`: the `Caller` type is imported from `@types` (the index) and used as the return type of `callerOf` and in `CaseCaller`.

## Notes
- The floors guard against a silently empty suite. The comment says this is the same guard `check-references.ts` uses.
- The allow and deny floors are separate because an evaluator that refuses everything would pass every deny case.
- Resources are wrapped with `subject(type, {...})`, so the plain YAML attributes are treated as rows rather than class instances. This is the same shape a query filter takes.
- Because roles and audiences are expanded at test time, a change in the roles file reaches every case that names that role or audience.
- Neither side copies the YAML to the other. Edit it identically in both repositories.
