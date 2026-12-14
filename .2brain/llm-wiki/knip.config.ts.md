---
source: knip.config.ts
source_sha256: 743443e80c0cd4dd6675ec594ebf4a5b7f2afea6c9cbc98521b3fc1bf38d5388
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T07:01:25.081016+00:00
model: claude-code:claude-sonnet-5-5
---

# knip.config.ts

## Purpose
Configuration for [knip](https://knip.dev), the tool that finds unused files, exports and dependencies by walking imports from entry points. It is read by the `code-shape` audit (`scripts/audit/code-shape/SKILL.md`), not by a gate. It only declares what knip can't discover on its own, so its output is a list of candidates for the audit to judge, not a verdict.

## Key elements
- **`entry`**: extra entry points on top of those knip's plugins infer from package.json, jest and eslint. They cover files that are loaded but never imported:
  - Module barrels (`src/modules/*/index.ts`). These are public surface and intentionally unused.
  - `src/modules/*/probes.ts` and `scenarios/values/*.ts`. Both are loaded by directory scan in `scripts/contracts/client-collections-bundle.ts`.
  - `src/modules/*/rules.schema.ts`. It is loaded by dynamic import in `scripts/contracts/generate-shared-rule-schemas.ts`.
  - `scripts/docs/generate-*.ts`. These are spawned by `scripts/regenerate-artifacts.ts`.
  - `scenarios/**/*.generated.ts`. These files are gitignored, and knip globs `entry` patterns without the `.gitignore`.
  - `docker/*.{js,mjs}` and `tests/load/*.js`. They run in containers or under the load-test tool.
  - `jest.config.mutation.js` and `jest.config.replicas.js`. The first is named by `stryker.json`. The second is named by the `--config` flag of `npm run test:replicas`.
  - VitePress files: `docs/.vitepress/config.mts`, `docs/.vitepress/theme/index.ts` and `docs/.vitepress/theme/mermaid-options.ts`.
- **`ignoreExportsUsedInFile`**: `{ interface: true, type: true }`. An interface or type used only inside its own file's exported shape is not reported as unused.
- **`ignoreDependencies`**: dependencies used in ways an import walk can't see:
  - `mermaid`: imported from the VitePress theme's `.vue` files.
  - `@redocly/cli`: spawned by file path in `scripts/contracts/openapi-bundle.ts`.
  - `k6`: built into the k6 runtime, not an npm package.
  - `@swc/jest` and `@swc/core`: the mutation-run transform and its peer.
  - `@stryker-mutator/jest-runner`: loaded by name from `stryker.json`.
  - `@stoplight/spectral-rulesets`: provides rulesets to `shared/contracts/spectral*.yaml`.
- **`ignoreBinaries`**: `openssl`, which `scenarios/tools/generate-webhook-sink-tls.ts` shells out to.
- **default export**: the config object, typed as `KnipConfig`.

## Relationships
No dependency-graph neighbors. It imports only the `KnipConfig` type from `knip`. Other files are mentioned only in comments, as the reason an entry or ignore exists; this config does not import them.

## Notes
- Every entry glob is anchored to a repo folder. A leading `**/` would also match the worktrees and the stryker sandboxes.
- Each entry and ignore has a comment giving the reason knip can't see its usage. Keep that convention when adding new ones.
- Module barrels are intentionally unused. See `CLAUDE.md` § Module barrels.
