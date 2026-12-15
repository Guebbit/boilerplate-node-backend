---
source: tests/cross-cutting/permission-vocabulary.test.ts
source_sha256: 08d455c53c7543804b7777135252b5b74ae048c16e68160ad56bb47473d9315a
context_sha256: ffd37f0bd4339b440f6ef4e545d0fdb08b116829a95ed9f55a528a346790ada1
generated_at: 2026-12-14T12:59:08.973379+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/permission-vocabulary.test.ts

## Purpose
A cross-cutting test that checks the permission vocabulary has a single source of truth, `shared/authorization-keys.generated.yaml`. That yaml generates the `permission-vocabulary` module that the test imports through the `@api/permission-vocabulary` alias. `src/kernel/permissions.ts` imports the generated module, and the Zod schema that validates every key is built from it. The test covers both ends of that chain. Each generated list must match the yaml, and every rule, set and tier the kernel declares must appear in those lists.

## Key elements
- **`yaml` constant**: the shared yaml, read from `shared/authorization-keys.generated.yaml` under `REPO_ROOT` and parsed with `yaml`. It is typed with `actions`, `scopes`, `stepUp`, `rules` and `sets`.
- **Test "lists exactly what the shared yaml declares"**: compares each generated export to the yaml.
  - `PERMISSION_ACTIONS` is the yaml actions that at least one rule carries, in yaml order. An action no rule carries is left out. The comment's example is `checkout` in a deployment without the module that owns it.
  - `AUTHORIZATION_SCOPES` is the keys of `scopes`.
  - `STEP_UP_TIERS` is the keys of `stepUp`.
  - `PERMISSION_SET_NAMES` is the set names.
  - `PERMISSION_RULE_IDS` is `action:subject` for each rule.
  - `PERMISSION_SUBJECTS` is the unique rule subjects.
- **Test "carries every rule, set and tier the kernel loaded"**:
  - `PERMISSION_RULES` ids must equal `PERMISSION_RULE_IDS`.
  - `PERMISSION_SETS` names must equal `PERMISSION_SET_NAMES`.
  - Every rule's action must be in the yaml actions.
  - No rule may have a `stepUp` outside `STEP_UP_TIERS`.
- **Test "maps each subject to the actions of the rules declared on it"**: each rule's action must be in `PERMISSION_PAIRS[rule.subject]`. The keys of `PERMISSION_PAIRS` must equal `PERMISSION_SUBJECTS`.
- **Test "refuses an undeclared pair at compile time, and still answers false at run time"**: uses `@ts-expect-error` to assert two things.
  - `holds(anonymousCaller(), 'checkout', 'Order')` is a type error but returns `false` at run time.
  - `requirePermission('read', 'Ordr')` is a type error and throws an error matching `/declare/i`.

## Relationships
- `src/kernel/permissions.ts` supplies `PERMISSION_RULES`, `PERMISSION_SETS` and `anonymousCaller`. The test compares them to the generated vocabulary and the yaml.
- `src/kernel/ability.ts` supplies `holds`. The test calls it with an undeclared pair to check the compile-time rejection and the run-time `false`.
- `src/kernel/middlewares/authorizations.ts` supplies `requirePermission`. The test checks that an undeclared subject is rejected by the type system and throws at run time.
- `tests/support/paths.ts` supplies `REPO_ROOT`, which is used to locate the yaml. It is imported as `@tests/paths`.
- The test also imports the generated vocabulary through the `@api/permission-vocabulary` alias.

## Notes
- The `@ts-expect-error` lines are part of the test. If the types stop rejecting those calls, type-checking fails.
- Ordering matters. The lists are compared with `toEqual` against the yaml's declared order, not as sets.
