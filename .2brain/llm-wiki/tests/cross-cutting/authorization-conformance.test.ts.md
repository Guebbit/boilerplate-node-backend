---
source: tests/cross-cutting/authorization-conformance.test.ts
generated_at: 2026-12-14T12:54:03.366112+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/authorization-conformance.test.ts

## Purpose
Runs the shared `shared/cases/authorization.cases.yaml` file against this repository's own evaluator (CASL via `buildAbility`). The YAML is committed byte-identical in both backends, and nothing copies it between them. The PHP twin runs the same cases against Laravel's Gate and Policies. The twins agree only as far as this file says they do, so it deliberately contains DENY cases. A widened scope would not fail a test that only checks the right thing is allowed.

## Key elements
- `CaseCaller`: a caller as the YAML writes it. It has `id`, `scope`, `tenantId`, and optionally `role`, `audience` and raw `permissions`.
- `ConformanceCase`: one YAML row with `name`, `caller`, `action`, `subject`, `resource` (a plain attributes object) and `expect` (`'allow' | 'deny'`).
- `cases`: the YAML file, read and parsed at module load from `shared/cases/authorization.cases.yaml`.
- `callerOf`: builds a `Caller` through `assembleCaller`. It unions the permissions from `permissionsOfRole(role)`, from `AUDIENCE_ROLES[audience].permissions` and from any raw `permissions`, de-duplicated with a `Set`. A change in the roles file therefore reaches every case that names that role.
- `MIN_CASES` (20), `MIN_DENY` (12) and `MIN_ALLOW` (6): floors on the number of cases.
- Floor test (`reads enough cases to be worth running`): asserts the three minimums. This stops an emptied or unread file from passing. The allow and deny counts are floored separately because an evaluator that refuses everything would pass every deny case.
- `it.each` block: one test per case, named `<expect>: <name>`. It evaluates `buildAbility(callerOf(caller)).can(action, subject(type, {...resource}))` and compares `allow` or `deny` with `expect`.

## Relationships
- `@kernel/ability` (`src/kernel/ability.ts`): supplies `buildAbility`, the CASL evaluator under test.
- `@kernel/permissions` (`src/kernel/permissions.ts`): supplies `AUDIENCE_ROLES`, `assembleCaller`, `permissionsOfRole` and the `AudienceName` type, which expand roles and audiences into permissions.
- `@types` (`src/types/index.ts`, with `Caller` defined via `src/types/auth-context.ts`): supplies the `Caller` type returned by `callerOf` and used to type `CaseCaller.scope`.
- `@casl/ability`: `subject()` tags the plain resource objects with their type.

## Notes
- The count floors use the same guard as `check-references.ts`. A suite that silently reads zero cases would report a clean model forever.
- Resources are plain attribute objects tagged with `subject()`, not class instances. This matches how a rule is actually about rows and how a query filter takes them.
- The YAML must not be edited on one side only. Both backends must hold identical bytes.
