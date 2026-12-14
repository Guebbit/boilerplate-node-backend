---
source: eslint.config.ts
source_sha256: b1c814a8a25dc4b9d0a429fd7d966bd0bbec921e616a34618e8a6efdb5cf9fd0
context_sha256: baf65e8ef624d919a5c5011280aad1d0465d89eaa8f78e9f871f86855c29c327
generated_at: 2026-12-14T06:55:44.471711+00:00
model: claude-code:claude-sonnet-5-5
---

# eslint.config.ts

## Purpose
The project's ESLint flat configuration. It layers the ESLint and typescript-eslint type-checked presets, a set of plugins, and repo-specific rules, then scoped blocks for particular file groups. Prettier's off-switch is applied last. It also holds the shared constants and selectors that several blocks reuse.

## Key elements
- **Default export**: `defineConfig(...)` returns the whole flat-config array. The order is ignores, then shared presets, then scoped adjustments, then Prettier's off-switch. `defineConfig` replaces the deprecated `tseslint.config`.
- **`globalIgnores([...])`**: lists only generated or foreign files, such as `tests/load/**` (k6), `docker/mongo-init.js`, `node_modules`, `dist`, built docs, `tmp/**`, `api.generated/**`, a generated AsyncAPI types file under `src/types/`, `.prism`, `.dev`, `.claude/**`, `.2brain/**` and `.work/**`. Tool configs and CLI scripts are not ignored. They are linted by scoped blocks that switch off the type-aware program.
- **Presets**: `js.configs.recommended`, `tseslint.configs.strictTypeChecked` and `stylisticTypeChecked`. A block then turns off `@typescript-eslint/no-unsafe-class-instance-assignment`, because it flags Mongoose schema-option literals and structural stand-ins for classes.
- **Imported plugins**: unicorn, boundaries, jsdoc, regexp, jest, `@stylistic`, eslint-comments configs, `globals`, `eslint-config-prettier`, and the local rules from `./scripts/eslint`.
- **`TOP_LEVEL_DECLARATION`, `TOP_LEVEL_STATEMENT`, `TOP_LEVEL_OVERLOAD`**: selectors for the blank-line rule (`padding-line-between-statements`). They are scoped with `Program > …`, so the rule applies only at file top level. Imports are excluded, and so are bare `export { a }` and `export * from`. Overload signatures are exempt from blank-line padding.
- **`bannedDoubleCasts`**: `no-restricted-syntax` entries banning `as unknown as T` and `as any as T`. The message points to `asStub<T>()` for test stubs.
- **`bannedEnvironmentWrites`**: bans assigning to, replacing, deleting from, or `Object.assign`-ing onto `process.env` in tests. The message points to `setEnvironment` / `withEnvironment` from `@tests/environment`.
- **`bannedTryCatch`**: bans `TryStatement` in production code, unless the rule is disabled on the line with a description.
- **`factoriesImportPattern`**: a `no-restricted-imports` regex, `(^|/)factories$`. The production image does not ship `src/**/factories.ts`.
- **`sideEffectMessage(what)`**: builds the lint message for side-effect imports banned outside the service layer.

## Relationships
- `scripts/eslint/index.ts`: imported as `localRules`, the repo's local ESLint rules or plugin. The visible part of this file does not show how they are wired into the config.

## Notes
- `no-restricted-syntax` and `no-restricted-imports` do not merge across config blocks. The nearest matching block replaces the list. Every block that configures them must spread or list `bannedDoubleCasts`, `bannedEnvironmentWrites`, `bannedTryCatch` and `factoriesImportPattern`. Otherwise the ban silently lifts for those files.
- Type-aware linting depends on `parserOptions.project`. Files outside the `tsconfig` project, such as Stryker sandboxes under `tmp/` and git worktrees under `.claude/`, would fail typed rules. They are ignored for that reason.
- The ignore list is used instead of `includeIgnoreFile`, so gitignored `*.generated.ts` files under `src/` and `scenarios/` are still linted.
- The prompt shows only the start of this file. It covers the constants, ignores and base presets. The later scoped blocks, including those for tests, tool configs and layer boundaries, are not documented here.
