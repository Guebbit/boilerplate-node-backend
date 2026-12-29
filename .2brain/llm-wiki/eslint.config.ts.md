---
source: eslint.config.ts
source_sha256: 4598c463285db3857dfffdec05941a00823f692a523ae7e18354a95dd40ab102
context_sha256: baf65e8ef624d919a5c5011280aad1d0465d89eaa8f78e9f871f86855c29c327
generated_at: 2026-12-29T05:49:35.543500+00:00
model: claude-code:claude-sonnet-5-5
---

# eslint.config.ts

## Purpose
The project's ESLint flat-config entry point. It exports a single `defineConfig(...)` array that holds the ignore list, the shared typescript-eslint rule set and scoped blocks that adjust it. Prettier's off-switch comes last. It also defines the shared "banned syntax" selector constants that those blocks reuse.

## Key elements
- **Default export (`defineConfig(...)`)**: the whole lint configuration. `defineConfig` replaces the deprecated `tseslint.config`.
- **`globalIgnores([...])`**: excludes generated or foreign files only. The entries are:
  - k6 scenarios (`tests/load/**`) and `docker/mongo-init.js`.
  - `node_modules` and `dist`.
  - The built VitePress docs output and cache.
  - `tmp/**`, which covers Stryker sandboxes, coverage and in-memory Mongo data.
  - Generated output: `api.generated/**` (orval) and `src/types/asyncapi.generated.ts`.
  - `.prism`, `.dev`, `.claude` (git worktrees), `.2brain` and `.work`.
- **`TOP_LEVEL_DECLARATION`, `TOP_LEVEL_STATEMENT`, `TOP_LEVEL_OVERLOAD`**: selectors for the blank-line rule. They apply only to the file's own top-level declarations, not imports, bare re-exports or function overloads.
- **`bannedDoubleCasts`**: `no-restricted-syntax` entries banning `as unknown as T` and `as any as T`. They apply everywhere, tests included. The message points to `asStub<T>()` from `tests/support/stub.ts` for test stubs.
- **`bannedEnvironmentWrites`**: bans assigning, replacing, deleting or `Object.assign`-ing `process.env` in tests. The message points to `setEnvironment` / `withEnvironment` from `@tests/environment`.
- **`bannedTryCatch`**: bans `TryStatement` in production code. A line-level disable with a description is the escape hatch.
- **`bannedNeverCast`**: bans `as never` in production code and scripts, but not in tests.
- **`bannedModuleExports`**: bans `module.exports` in TypeScript files.
- **`factoriesImportPattern`**: a `no-restricted-imports` regex, `(^|/)factories$`. Production code may not import `factories.ts` builders, because the production image deletes them.
- **`sideEffectMessage(what)`**: builds the lint message for side-effect imports banned outside the service layer. It points to `docs/understand/layers.md`.
- **Imported plugins**: `@eslint/js`, `typescript-eslint`, `globals`, `eslint-config-prettier`, and the unicorn, boundaries, jsdoc, regexp, jest, `@stylistic` and eslint-comments plugins.

## Relationships
- It imports `localRules` from `./scripts/eslint` (`scripts/eslint/index.ts`). That module supplies the project's own custom ESLint rules to this config.

## Notes
- `no-restricted-syntax` and `no-restricted-imports` do not merge across config blocks, because the nearest match replaces the list. Every block that sets either rule must spread or list the relevant `banned*` constants again. Otherwise the ban is silently lifted for those files.
- `bannedModuleExports` is not listed in blocks that reach the `.js` and `.cjs` tool configs, which stay CommonJS.
- Tool configs and CLI scripts sit outside the `tsconfig` project. They are linted through scoped blocks near the bottom that disable the type-aware program, not through the ignore list.
- `.claude/**`, `tmp/**`, `.2brain/**` and `.work/**` are ignored because typed rules throw on copies of the code outside the `tsconfig` project. The config uses an explicit ignore list rather than `includeIgnoreFile`, which would also stop linting gitignored `*.generated.ts` files under `src/` and `scenarios/`.
