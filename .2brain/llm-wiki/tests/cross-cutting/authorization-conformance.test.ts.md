---
source: tests/cross-cutting/authorization-conformance.test.ts
source_sha256: 6180269ec610353fb1f9999f607596ff2044d3511dccce11829d480ddf5b0868
context_sha256: 59a87fa80d03e928d2778ea7014dee1f06f499bbdbdb432e0388e039af7cab48
generated_at: 2026-12-19T06:28:44.710735+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/authorization-conformance.test.ts

## Purpose
Runs the shared authorization cases file (`shared/cases/authorization.cases.yaml`) against this repository's own evaluator (CASL). The same YAML is committed byte-identically in the PHP twin backend, which runs it against Laravel's Gate and Policies. The two backends match only as far as this file says they do, so it deliberately includes DENY cases, because a widened scope would not fail a test that only checks allowed paths.

## Key elements
- `CaseCaller` / `ConformanceCase` — types for a YAML row: caller (id, scope, tenantId, plus optional `role`, `audience` or raw `permissions`), `action`, `subject`, `resource` attributes, and `expect` (`'allow' | 'deny'`).
- `cases` — parsed from `shared/cases/authorization.cases.yaml` with `yaml`.
- `callerOf` — builds a `Caller` through `assembleCaller`. It takes the union (deduplicated with a `Set`) of the role's expansion (`permissionsOfRole`), the audience's permissions (`AUDIENCE_ROLES[audience].permissions`) and any raw permissions. Role changes in the roles file therefore reach every case that names that role.
- `MIN_CASES` (20), `MIN_DENY` (12), `MIN_ALLOW` (6) — floors on the case counts.
- Floor test (`reads enough cases to be worth running`) — asserts the total, deny and allow counts meet those floors.
- Per-case `it.each` — for each case, calls `buildAbility(callerOf(caller)).can(action, subject(type, {...resource}))` and compares `allow`/`deny` to `expect`.

## Relationships
- `src/kernel/ability.ts` — `buildAbility` creates the CASL ability under test.
- `src/kernel/permissions.ts` — supplies `AUDIENCE_ROLES`, `assembleCaller`, `permissionsOfRole` and the `AudienceName` type for expanding roles and audiences.
- `src/types/index.ts` (imported as `@types`) — provides the `Caller` type; `src/types/auth-context.ts` is its related neighbor in the type graph.
- `@casl/ability` (external) — `subject()` tags the plain resource objects.

## Notes
- The floors guard against a silently empty suite reporting a clean model, the same guard `check-references.ts` uses. Allow and deny are floored separately because an evaluator that refuses everything would pass every deny case.
- Resources are plain objects wrapped with `subject()`, not class instances. This matches how a rule is actually evaluated and the shape a query filter takes, since the cases describe rows.
- The YAML file is read from disk and never copied between the backends. Edit it identically in both. No sync mechanism exists, so the byte-identical copies rely on discipline, as with the Spectral rulesets.
