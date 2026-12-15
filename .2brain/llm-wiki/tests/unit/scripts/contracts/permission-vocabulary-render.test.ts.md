---
source: tests/unit/scripts/contracts/permission-vocabulary-render.test.ts
source_sha256: 12c1b17affd534625485cb47ebe443c26aecc1984dceda9b984a6c902f83cb65
context_sha256: b951fd4f3523fac0b15681fbd96a36a1c2384f0ea5853a277d2913184ff65f3b
generated_at: 2026-12-14T14:08:31.552797+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/permission-vocabulary-render.test.ts

## Purpose
Unit tests for `readPermissionVocabulary` and `renderPermissionVocabulary` from `scripts/contracts/permission-vocabulary-render`. They check that a YAML permission document is parsed into a normalized vocabulary, that malformed documents are refused with specific error messages, and that the rendered TypeScript source has the expected constants, union types and ordering.

## Key elements
- `DOCUMENT`: a small valid fixture (actions `read`/`sweep`, scopes `tenant`/`platform`, stepUp `critical`, three rules, sets `OrderOwn`/`CartShopping`). Each refusal test breaks one aspect of it.
- `mapping(key, value)`: builds a YAML mapping block whose keys are the given names (used for `scopes` and `stepUp`).
- `yamlOf(overrides)`: serializes `DOCUMENT` merged with overrides into the YAML text the reader accepts. Actions and rules are written as lists, scopes and stepUp as mappings, and sets as `- name:` entries.
- `describe('readPermissionVocabulary')`:
  - Checks the full result: `actions`, `subjects` (first-seen order), `ruleIds` (`action:Subject`), `setNames`, `scopes`, `stepUpTiers` and `pairs`.
  - A declared action that no rule uses is dropped, and `pairs` follows only the subjects that have rules.
  - A table of refusals (`it.each`): empty or repeated actions, scopes, stepUp, sets or rules, and rules using an undeclared action, scope or stepUp tier.
  - Further refusals: an empty document, a non-string entry in the action list (`list of strings`), and a rule missing `subject` (`lacks a \`subject\``).
- `describe('renderPermissionVocabulary')`:
  - For each of `PERMISSION_ACTIONS`, `PERMISSION_SUBJECTS`, `PERMISSION_RULE_IDS`, `PERMISSION_SET_NAMES`, `AUTHORIZATION_SCOPES` and `STEP_UP_TIERS`, checks the `export const X = [...] as const;` block and the matching `export type ... = (typeof X)[number];`.
  - Checks the `PERMISSION_PAIRS` map and the `ActionOn<S extends PermissionSubject>` type.
  - Checks that rendering is deterministic.

## Relationships
Tests only the two exports of `scripts/contracts/permission-vocabulary-render.ts`. The reader's output feeds the renderer directly, and nothing else is imported or mocked.

## Notes
- Several error tests use string replacement on the generated YAML (for example `subjct` instead of `subject`, or `3` in place of `sweep`). They depend on the exact layout `yamlOf` produces.
- Assertions on rendered output match exact whitespace: 4-space indentation and `,\n    ` separators.
