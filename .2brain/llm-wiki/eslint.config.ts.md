---
source: eslint.config.ts
source_sha256: de892a30aa0eb3839711bef956066b010396e1e6aa99b8e1523f266a96fb0da8
context_sha256: baf65e8ef624d919a5c5011280aad1d0465d89eaa8f78e9f871f86855c29c327
generated_at: 2026-12-19T04:21:31.630259+00:00
model: claude-code:claude-sonnet-5-5
---

# eslint.config.ts

## Purpose
The project's ESLint flat configuration. It builds one `defineConfig(...)` array: global ignores first, then the shared typescript-eslint type-checked rule set, then scoped blocks that adjust it, and Prettier's off-switch last. It also holds the shared restricted-syntax and restricted-import rule fragments, which are defined as constants because those rules don't merge across config blocks.

## Key elements
- **Default export (`defineConfig(...)`)**: the full lint config. It uses `defineConfig` rather than the deprecated `tseslint.config`.
- **`globalIgnores([...])`**: excludes generated or foreign files only:
  - `tests/load/**` (k6 scripts)
  - `docker/mongo-init.js`
  - `node_modules` and `dist`
  - the VitePress dist and cache
  - `tmp/**`
  - `api.generated/**`
  - the asyncapi-generated types file under `src/types/`
  - `.prism`, `.dev`, `.claude`, `.2brain` and `.work`
- **Base presets**: `js.configs.recommended`, `tseslint.configs.strictTypeChecked` and `tseslint.configs.stylisticTypeChecked`. Type information comes from `parserOptions.project`.
- **`@typescript-eslint/no-unsafe-class-instance-assignment` is off**. It flags Mongoose schema-option literals and structural stand-ins for classes.
- **Selector constants** for the blank-line (`padding-line-between-statements`) rule:
  - `TOP_LEVEL_DECLARATION`
  - `TOP_LEVEL_STATEMENT`
  - `TOP_LEVEL_OVERLOAD`
  
  They are scoped with `Program > …` so the rule applies only at file top level. Overload signatures are exempt.
- **`bannedDoubleCasts`**: bans `as unknown as T` and `as any as T`. The message points to the `asStub<T>()` helper for test stubs.
- **`bannedEnvironmentWrites`**: bans assigning to, replacing, deleting from, or `Object.assign`-ing onto `process.env` in tests. It directs tests to `setEnvironment` / `withEnvironment` from `@tests/environment`.
- **`bannedTryCatch`**: restricts `TryStatement` in production code.
- **`factoriesImportPattern`**: a `no-restricted-imports` regex, `(^|/)factories$`. It blocks production imports of `factories.ts` builders, because the production image deletes `src/**/factories.ts`.
- **`sideEffectMessage(what)`**: builds the lint message for side-effect imports banned outside the service layer. It points to `docs/understand/layers.md`.
- **Imported plugins**: unicorn, boundaries, jsdoc, regexp, jest, `@stylistic`, eslint-comments, `globals`, `eslint-config-prettier`, and `localRules` from `./scripts/eslint`.

## Relationships
- Imports `localRules` from `./scripts/eslint` (`scripts/eslint/index.ts`), the project's custom ESLint rules plugin, so they can be enabled in this config.

## Notes
- `no-restricted-syntax` and `no-restricted-imports` do not merge across config blocks. The nearest matching block replaces the list. So every block that configures these rules must spread in `bannedDoubleCasts`, `bannedEnvironmentWrites` (for tests), `bannedTryCatch` and `factoriesImportPattern`. Otherwise the ban silently lifts for those files.
- Tool configs and CLI scripts sit outside the `tsconfig` project. They are linted through scoped blocks near the bottom that switch off the type-aware program, not through the ignore list.
- `tmp/**` and `.claude/**` are ignored because Stryker sandboxes and git worktrees are copies of the project outside the `tsconfig` project. Linting them would throw parser errors on every typed rule. `.prettierignore` and `jest.config.js` carry matching lists.
- An explicit ignore list is used instead of `includeIgnoreFile`, so gitignored `*.generated.ts` files under `src/` and `scenarios/` are still linted.
- Prettier's config (`eslint-config-prettier`) comes last so it can turn off conflicting rules.
