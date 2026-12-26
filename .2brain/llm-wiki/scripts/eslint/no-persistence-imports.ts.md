---
source: scripts/eslint/no-persistence-imports.ts
source_sha256: 9dd8d6092ac9bf4eb3e393514aa48f4a61a5746ac6d029be1c717871c85c35eb
context_sha256: ab3933c10e8014917809068031359d277d3d13b377deeea782e339bf7a0a0a8d
generated_at: 2026-12-24T23:32:48.277103+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/eslint/no-persistence-imports.ts

## Purpose
Defines an ESLint rule that keeps persistence behind a collection's repository. A collection has one door, `repository.ts`. Any other file that imports a model or repository handle is a second door, and the rule reports it. The rule exists so a query shape or schema change only has to be handled in one place.

## Key elements
- `noPersistenceImports`: the exported rule, built with `ESLintUtils.RuleCreator.withoutDocs`. Its type is `problem`, and it visits `ImportDeclaration` nodes.
- `RuleOptions`: the exported config block.
  - `bindings?: string[]` lists the name suffixes that count as persistence. The default is `['Repository', 'Model']`.
  - `paths?: boolean` turns the path check on or off. The default is `true`.
  - The schema is a single object, rejects extra properties, and requires unique `bindings`.
- `PERSISTENCE_PATH`: the regex `/(?:^|\/)(?:model|repository)$/`. It matches specifiers whose last segment is exactly `model` or `repository`, such as `../model` or `@modules/users/model`.
- `specifierNames`: returns the local name of an import specifier. For an `ImportSpecifier` with an `Identifier` imported name, it also returns the imported name. This catches renames like `userModel as Users`.
- Message IDs:
  - `binding` is reported on the specifier. It reports the offending name.
  - `path` is reported on the source string. It reports the source path.

## Relationships
- `scripts/eslint/index.ts` is the neighbor that would register or export this rule.
- `tests/unit/scripts/eslint/no-persistence-imports.test.ts` is the unit test for the rule.

## Notes
- **One report per declaration.** If the path check matches, the rule reports once and returns without running the name check. `import { userModel } from './model'` yields only the `path` message.
- **Path check boundary.** The regex is anchored on a segment boundary. `@infrastructure/persistence/base-repository` is not flagged, because it is the shared helper that repositories are built from.
- **Type imports count.** There is no special handling for `import type`. The rule reasons that the type is the schema, so the coupling survives erasure.
- **Suffix matching.** `bindings` uses `endsWith` on both the local and imported names. The first matching name is the one reported.
- **Defaults.** A config block that sets neither option gets the strict defaults. Options are meant to be set per layer.
