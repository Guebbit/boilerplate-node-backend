---
source: tests/cross-cutting/permission-vocabulary.test.ts
source_sha256: 08d455c53c7543804b7777135252b5b74ae048c16e68160ad56bb47473d9315a
context_sha256: ffd37f0bd4339b440f6ef4e545d0fdb08b116829a95ed9f55a528a346790ada1
generated_at: 2026-12-14T08:31:25.320387+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/permission-vocabulary.test.ts

## Purpose
A cross-cutting test that guards the single-source-of-truth chain for the permission vocabulary. The vocabulary lives in `shared/authorization-keys.generated.yaml`. `scripts/contracts/generate-permission-vocabulary.ts` generates the `@api/permission-vocabulary` module from that file, and `src/kernel/permissions.ts` imports the generated result. The test checks both ends of this chain: the generated lists match the yaml, and the kernel's loaded rules, sets and tiers match the generated lists.

## Key elements
- `yaml` (module constant): the shared yaml, read from `shared/authorization-keys.generated.yaml` under `REPO_ROOT` and parsed. It is typed with `actions`, `scopes`, `stepUp`, `rules` and `sets`.
- Test "lists exactly what the shared yaml declares": compares each generated export to the yaml, in order.
  - `PERMISSION_ACTIONS` equals the yaml actions that at least one rule carries.
  - `AUTHORIZATION_SCOPES` equals the keys of `scopes`.
  - `STEP_UP_TIERS` equals the keys of `stepUp`.
  - `PERMISSION_SET_NAMES` equals the set names.
  - `PERMISSION_RULE_IDS` equals `action:subject` for each rule.
  - `PERMISSION_SUBJECTS` equals the unique rule subjects.
- Test "carries every rule, set and tier the kernel loaded":
  - The ids of `PERMISSION_RULES` equal `PERMISSION_RULE_IDS`.
  - The names of `PERMISSION_SETS` equal `PERMISSION_SET_NAMES`.
  - Every rule's action appears in the yaml actions.
  - No rule uses a `stepUp` value outside `STEP_UP_TIERS`.
- Test "maps each subject to the actions of the rules declared on it": `PERMISSION_PAIRS[subject]` contains each rule's action, and its keys equal `PERMISSION_SUBJECTS`.
- Test "refuses an undeclared pair at compile time, and still answers false at run time": uses `@ts-expect-error` to check that bad inputs fail type-checking, then checks run-time behavior.
  - `holds(anonymousCaller(), 'checkout', 'Order')` returns `false`.
  - `requirePermission('read', 'Ordr')` throws an error matching `/declare/i`.

## Relationships
- `@api/permission-vocabulary` (generated): the module under test. It supplies the vocabulary lists and `PERMISSION_PAIRS`.
- `src/kernel/permissions.ts`: provides `PERMISSION_RULES`, `PERMISSION_SETS` and `anonymousCaller`. These are compared against the generated lists and the yaml.
- `src/kernel/ability.ts`: provides `holds`, used in the compile-time and run-time check for an undeclared pair.
- `src/kernel/middlewares/authorizations.ts`: provides `requirePermission`, used in the check that an undeclared subject is rejected.
- `tests/support/paths.ts`: provides `REPO_ROOT`, used to locate the yaml.

## Notes
- `PERMISSION_ACTIONS` is filtered, not the full yaml `actions` list. An action that no rule carries (for example, `checkout` in a deployment without the module that owns it) is left out of the vocabulary. The yaml's declared order is kept.
- The `@ts-expect-error` lines are part of the assertion. If the types stop rejecting those pairs, the type-check fails.
- The file is imported through the aliases `@api`, `@kernel` and `@tests`.
