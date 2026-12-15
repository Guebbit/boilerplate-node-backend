---
source: knip.config.ts
source_sha256: 743443e80c0cd4dd6675ec594ebf4a5b7f2afea6c9cbc98521b3fc1bf38d5388
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T09:48:51.202879+00:00
model: claude-code:claude-sonnet-5-5
---

# knip.config.ts

## Purpose
Configuration for [knip](https://knip.dev), which reports unused files, exports and dependencies by walking imports from entry points. It is read by the `code-shape` audit (`scripts/audit/code-shape/SKILL.md`), never by a gate. Knip's output is treated as candidates for the audit to judge, not verdicts. The file only declares what knip cannot discover by itself.

## Key elements
- **`config` (default export, `KnipConfig`)**: the single exported configuration object.
- **`entry`**: extra entry points added to those knip's plugins find from `package.json`, jest and eslint. They cover:
  - module barrels `src/modules/*/index.ts`, which are public surface and unused on purpose;
  - files loaded by directory scan or dynamic import: `src/modules/*/probes.ts`, `scenarios/values/*.ts`, `src/modules/*/rules.schema.ts`;
  - scripts spawned rather than imported: `scripts/docs/generate-*.ts`, `docker/*.{js,mjs}`, `tests/load/*.js`;
  - gitignored generated files: `scenarios/**/*.generated.ts`;
  - jest configs named outside knip's view: `jest.config.mutation.js` and `jest.config.replicas.js`;
  - VitePress files: `docs/.vitepress/config.mts`, `docs/.vitepress/theme/index.ts` and `docs/.vitepress/theme/mermaid-options.ts`.
- **`ignoreExportsUsedInFile`**: `{ interface: true, type: true }`. Interfaces and types used only inside their own file's exported shape are not reported as unused.
- **`ignoreDependencies`**: dependencies used in ways an import walk cannot see:
  - `mermaid`, imported from `.vue` files;
  - `@redocly/cli`, spawned by path;
  - `k6`, built into the k6 runtime;
  - `@swc/jest` and `@swc/core`, used by the mutation jest config;
  - `@stryker-mutator/jest-runner`, loaded by name from `stryker.json`;
  - `@stoplight/spectral-rulesets`, which provides rulesets to `shared/contracts/spectral*.yaml`.
- **`ignoreBinaries`**: `openssl`, shelled out to by `scenarios/tools/generate-webhook-sink-tls.ts`.

## Relationships
No graph neighbors: the file has no import-graph dependencies beyond the `KnipConfig` type from `knip`, and nothing in the graph is linked to it. It only describes other files by path pattern, and those files are not tied to it through the dependency graph.

## Notes
- Every `entry` glob is anchored to a repo folder. A leading `**/` would match the worktrees and the stryker sandboxes.
- Knip globs `entry` patterns without applying `.gitignore`, which is why the gitignored `*.generated.ts` files can be listed as entries and their imports get read.
- Knip cannot read `.vue` files, so modules imported only from them (`mermaid-options.ts`, `mermaid`) must be declared here.
