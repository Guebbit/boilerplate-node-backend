---
source: scripts/eslint/no-persistence-imports.ts
source_sha256: 9dd8d6092ac9bf4eb3e393514aa48f4a61a5746ac6d029be1c717871c85c35eb
context_sha256: ab3933c10e8014917809068031359d277d3d13b377deeea782e339bf7a0a0a8d
generated_at: 2026-12-24T23:21:57.814061+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/eslint/no-persistence-imports.ts

## Purpose
Defines an ESLint rule, `noPersistenceImports`, that keeps persistence behind the repository. A collection has one door (`repository.ts`), and any other file that imports a model or repository is treated as a second door. The rule flags those imports by imported name and by module path. It references `docs/understand/layers.md#persistence-behind-the-repository`.

## Key elements
- **`noPersistenceImports`**: the exported rule, built with `ESLintUtils.RuleCreator.withoutDocs`. Its type is `problem`. It visits `ImportDeclaration` nodes only.
- **`RuleOptions`**: the exported options interface. `bindings?: string[]` lists the name suffixes that count as persistence. `paths?: boolean` turns the path check on or off. The schema rejects additional properties, and `bindings` must be unique.
- **`DEFAULT_BINDINGS`**: `['Repository', 'Model']`. It is used when `bindings` is not set.
- **`PERSISTENCE_PATH`**: the regex `/(?:^|\/)(?:model|repository)$/`. It matches specifiers whose last segment is exactly `model` or `repository`, such as `../model` or `@modules/users/model`.
- **`specifierNames`**: returns an import specifier's local name. For an `ImportSpecifier` with an `Identifier` imported name, it also returns the imported name, so `userModel as Users` is still caught.
- **Messages**: `path` reports on the source string. `binding` reports on the individual specifier and includes the offending name.

## Relationships
- `scripts/eslint/index.ts` is a neighbor in the graph. The rule is presumably registered there, but that file's contents are not shown here.
- `tests/unit/scripts/eslint/no-persistence-imports.test.ts` is the unit test for this rule.

## Notes
- **Path hit wins.** If the path check matches, the rule reports once on the source and returns. It does not also run the name check, so `import { userModel } from './model'` produces one report.
- **Segment-anchored path regex.** `@infrastructure/persistence/base-repository` does not match, because it is a shared helper and not a collection's door.
- **Type imports count.** `import type` is not exempted, because the type is the schema. The `path` message says so.
- **Suffix matching.** The name check uses `endsWith` against the configured suffixes. It is case-sensitive and checks both the local and the imported name. `find` returns the first matching name, so each specifier produces at most one report.
- **Defaults.** With no options, both checks run: the default suffixes apply and `paths` is `true`. Options are per config block, so layers can use different settings.
