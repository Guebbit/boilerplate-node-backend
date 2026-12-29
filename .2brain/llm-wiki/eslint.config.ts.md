---
source: eslint.config.ts
source_sha256: 4598c463285db3857dfffdec05941a00823f692a523ae7e18354a95dd40ab102
context_sha256: baf65e8ef624d919a5c5011280aad1d0465d89eaa8f78e9f871f86855c29c327
generated_at: 2026-12-29T05:02:44.252583+00:00
model: claude-code:claude-sonnet-5-5
---

# eslint.config.ts

## Purpose
The project's ESLint flat-config entry point. It builds the whole lint configuration with `defineConfig`: global ignores first, then the shared rule set, then scoped blocks that adjust it, and finally Prettier's off-switch. The file also defines shared `no-restricted-syntax` and `no-restricted-imports` fragments that the config blocks reuse.

## Key elements
- **Default export** — `defineConfig(globalIgnores([...]), …)`. `defineConfig` only types and flattens its arguments and resolves `extends`. It replaces the deprecated `tseslint.config`.
- **`globalIgnores` list** — for generated or foreign files only. The bar for an entry is that linting it is impossible or meaningless.
  - Entries: `tests/load/**` (k6 scenarios), `docker/mongo-init.js`, `node_modules`, `dist`, the VitePress dist and cache directories, `tmp/**`, `api.generated/**`, `src/types/asyncapi.generated.ts`, `.prism`, `.dev`, `.claude/**` (git worktrees), `.2brain/**` and `.work/**`.
  - Tool configs and CLI scripts are not ignored. They are linted through scoped blocks that switch off the type-aware program.
- **Selector constants** for the blank-line (`padding-line-between-statements`) rule:
  - `TOP_LEVEL_DECLARATION` matches top-level const, function, class, type, interface, enum, module and export declarations, and excludes imports and bare re-exports.
  - `TOP_LEVEL_STATEMENT` is `Program > *`.
  - `TOP_LEVEL_OVERLOAD` matches function overload signatures, which are exempt from the blank-line requirement.
- **Reusable `no-restricted-syntax` entries:**
  - `bannedDoubleCasts` bans `as unknown as T` and `as any as T`. It points to `asStub<T>()` from `tests/support/stub.ts` for test stubs.
  - `bannedEnvironmentWrites` bans assigning to, replacing, deleting from, or `Object.assign`-ing onto `process.env` in tests. It points to `setEnvironment` / `withEnvironment` from `@tests/environment`.
  - `bannedTryCatch` bans `TryStatement` in production code.
  - `bannedNeverCast` bans `as never` in production code and scripts, but not in tests.
  - `bannedModuleExports` bans `module.exports` in TypeScript files.
- **`factoriesImportPattern`** — a `no-restricted-imports` regex, `(^|/)factories$`. It bans importing `factories.ts` builders from production code, because the production image deletes `src/**/factories.ts`.
- **`sideEffectMessage(what)`** — builds the lint message for side-effect imports banned outside the service layer. It refers to `docs/understand/layers.md`.
- **Imports** — plugins and presets: `@eslint/js`, `typescript-eslint`, `globals`, `eslint-config-prettier`, and the unicorn, boundaries, jsdoc, regexp, jest, `@stylistic` and eslint-comments plugins. `node:path` is also imported.

## Relationships
- Imports `localRules` from `./scripts/eslint` (`scripts/eslint/index.ts`), which supplies the project's custom ESLint rules or plugin to this config.

## Notes
- `no-restricted-syntax` and `no-restricted-imports` do not merge across config blocks. The nearest matching block replaces the list. Every block that configures these rules must spread or list the shared constants above, or the ban silently lifts for those files.
- `bannedModuleExports` is listed only in TypeScript blocks, because the `.js` and `.cjs` tool configs stay CommonJS.
- `tmp/**` and `.claude/**` are ignored because Stryker sandboxes and worktrees sit outside the `tsconfig` project that `parserOptions.project` resolves against. Typed rules would otherwise throw on them. `jest.config.js` and `.prettierignore` carry matching lists.
- The config uses an explicit ignore list rather than `includeIgnoreFile`, which would also stop linting gitignored `*.generated.ts` files under `src/` and `scenarios/`.
- Only the first part of the file was visible, so this page does not cover the rule blocks that follow the ignores.
