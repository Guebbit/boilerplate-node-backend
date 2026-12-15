---
source: scripts/scaffold/format-text.ts
source_sha256: bb373360ebb6fab8a32c93ecaa898ec63d23525020bda4b879a370da3a3bf539
context_sha256: 706ff93b8ca36e08dc04caf0efaae000bc19b0006eb312e369f20e9883940aae
generated_at: 2026-12-14T10:13:10.066253+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/scaffold/format-text.ts

## Purpose
Provides text formatting for scaffolded output behind a small seam. The real implementation wraps Prettier and applies the repo's config. Tests, where Prettier can't load (its dynamic imports need a Node flag Jest doesn't set), can pass an identity formatter instead.

## Key elements
- `FormatText` (type): `(root, file, content) => Promise<string>`. It turns raw text into what `prettier:check` accepts for `file`.
- `formatWithRepoConfig` (const, `FormatText`): the production formatter.
  - It first calls `getFileInfo` with `ignorePath` set to `<root>/.prettierignore`. If the file is ignored, it returns `content` unchanged.
  - Otherwise it calls Prettier's `format` with the options from `resolveConfig(file, { editorconfig: true })`, plus `filepath: file`. `filepath` selects the parser.

## Relationships
- The neighbors are the scaffold and generator scripts (`apply.ts`, `scaffold-module.ts`, `scenario-registry.ts`, `generate-shared-rule-schemas.ts`, `generate-scenario-registries.ts`). They are the likely consumers of the `FormatText` seam and of `formatWithRepoConfig`. The import direction isn't visible in this file.
- `tests/unit/scripts/scaffold/apply.test.ts` is the test case the seam exists for. Per the module comment, it injects an identity formatter instead of loading Prettier.

## Notes
- `editorconfig: true` is set explicitly because the Prettier API, unlike the CLI, doesn't read `.editorconfig` on its own.
- Files matched by `.prettierignore` are returned untouched. This stops a hand-formatted shared file from being reflowed wholesale around a one-line edit.
- `file` must be an absolute path. `root` is the repo root where `.prettierignore` sits.
