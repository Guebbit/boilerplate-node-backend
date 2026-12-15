---
source: scripts/contracts/permission-vocabulary-render.ts
source_sha256: 7cc4c948d9044c5695c139e099d49882f75f929a646973b8a752338c16f99675
context_sha256: a57900c645aa7f2e41f9764a7243a30db5a98677f1d39b79df98e69f2f3a25ed
generated_at: 2026-12-14T10:03:20.406629+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/permission-vocabulary-render.ts

## Purpose
The pure half of the permission-vocabulary generator. It parses the shared authorization YAML document (`authorization-keys.generated.yaml`), validates it, extracts the closed lists of actions, subjects, rule ids, set names, scopes and step-up tiers, and renders them as a generated TypeScript module. It does no filesystem I/O, so tests can run it directly. The file is a hand-synchronized shared script, kept identical in both repos of the pair. It is deliberately not in `SHARED_FILES`.

## Key elements
- `PermissionVocabulary` (interface): the extracted lists (`actions`, `subjects`, `ruleIds`, `setNames`, `scopes`, `stepUpTiers`) plus `pairs`, a map of subject to the actions some rule carries on it.
- `readPermissionVocabulary(yamlText)`: parses the YAML and validates it. It throws on a missing or empty list, duplicate `actions` / `sets` names / rule ids, or a rule that uses an undeclared action, scope or `stepUp` tier. It returns the lists in declared order. Subjects are listed in first-seen order.
- `renderPermissionVocabulary(vocabulary)`: returns the full text of the generated module. It starts with a "DO NOT EDIT" header naming `npm run gen:api` and the YAML source. It then emits these exports:
  - `PERMISSION_ACTIONS` / `PermissionAction`
  - `PERMISSION_SUBJECTS` / `PermissionSubject`
  - `PERMISSION_RULE_IDS` / `PermissionRuleId`
  - `PERMISSION_SET_NAMES` / `PermissionSetName`
  - `AUTHORIZATION_SCOPES` / `AuthorizationScope`
  - `STEP_UP_TIERS` / `StepUpTier`
  - `PERMISSION_PAIRS`
  - the `ActionOn<S>` type
- Private helpers:
  - `stringList`, `mappingKeys` and `fieldOfEach` read and validate parts of the parsed document.
  - `assertUnique` rejects repeated entries.
  - `renderList` emits one `as const` array plus its union type.

## Relationships
- `scripts/contracts/generate-permission-vocabulary.ts` is the impure half. Going by the "pure half" description and the `gen:api` header, it reads the YAML and writes the output using these two functions.
- `src/infrastructure/object-guards.ts` supplies `isPlainObject`, which `mappingKeys` uses to check that `scopes` and `stepUp` are mappings.
- `tests/unit/scripts/contracts/permission-vocabulary-render.test.ts` tests this file. Being pure is what makes that possible.
- It depends on the `yaml` package's `parse`.

## Notes
- The emitted `actions` are only those that at least one rule carries. A declared action no rule uses is dropped from `PERMISSION_ACTIONS`, so the action union, the subject union and the pair map stay consistent. Duplicates are still checked against the full declared list.
- Rule order drives the output: `ruleIds` and each subject's action list follow the order of `rules:`.
- A rule's `stepUp` is optional. Its `scope` is required and must be a declared scope key.
- Error messages all name `authorization-keys.generated.yaml`.
- Edit the file in both repos, since it is synchronized by hand.
