---
source: tests/unit/scripts/contracts/permission-vocabulary-render.test.ts
source_sha256: 12c1b17affd534625485cb47ebe443c26aecc1984dceda9b984a6c902f83cb65
context_sha256: b951fd4f3523fac0b15681fbd96a36a1c2384f0ea5853a277d2913184ff65f3b
generated_at: 2026-12-14T09:23:03.066858+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/permission-vocabulary-render.test.ts

## Purpose
Unit tests for `readPermissionVocabulary` and `renderPermissionVocabulary` from `scripts/contracts/permission-vocabulary-render.ts`. They check that a YAML permission document is parsed into a normalized vocabulary, that malformed documents are refused with specific error messages, and that the TypeScript output is emitted in a stable format.

## Key elements
- `DOCUMENT`: a small valid fixture (actions `read`/`sweep`, scopes `tenant`/`platform`, stepUp `critical`, three rules, sets `OrderOwn`/`CartShopping`). Each refusal test breaks one part of it.
- `mapping(key, value)`: builds a YAML mapping block whose keys are the given names (used for `scopes` and `stepUp`).
- `yamlOf(overrides)`: serializes `DOCUMENT` with overrides into the YAML text the reader takes. `actions` and `rules` are written as lists, `scopes` and `stepUp` as mappings, and `sets` as `- name:` entries.
- `describe('readPermissionVocabulary')`:
  - Checks the full result shape: `actions`, `subjects` (first-seen order), `ruleIds` (`action:Subject`), `setNames`, `scopes`, `stepUpTiers`, and `pairs` (subject to actions).
  - Checks that a declared action no rule uses is dropped, so the action list follows the subjects.
  - Runs a table of refusals: empty or missing `actions`, `scopes`, `stepUp`, `sets` or `rules`; a repeated action, set or rule; and an undeclared action, scope or stepUp tier.
  - Also refuses an empty document, a non-string action (`list of strings`), and a rule missing `subject` (`lacks a \`subject\``).
- `describe('renderPermissionVocabulary')`:
  - Checks that each `export const` array is emitted `as const` in declared order, with its union type. The pairs are `PERMISSION_ACTIONS`/`PermissionAction`, `PERMISSION_SUBJECTS`/`PermissionSubject`, `PERMISSION_RULE_IDS`/`PermissionRuleId`, `PERMISSION_SET_NAMES`/`PermissionSetName`, `AUTHORIZATION_SCOPES`/`AuthorizationScope` and `STEP_UP_TIERS`/`StepUpTier`.
  - Checks the `PERMISSION_PAIRS` map and the `ActionOn<S>` type.
  - Checks that rendering is deterministic.

## Relationships
Tests only `scripts/contracts/permission-vocabulary-render.ts`, and imports just its two exports. The render tests feed the reader's output straight into the renderer.

## Notes
- The tests assert on exact generated text, including the indentation and line breaks in `"read",\n    "sweep"`. Formatting changes in the renderer will break them.
- Two refusal tests edit the YAML string directly (`replace`) instead of using `yamlOf` overrides, so they depend on the exact text `yamlOf` produces.
- The undeclared-stepUp message is matched as `` undeclared stepUp `"lunar"` ``, with the value quoted inside the backticks.
