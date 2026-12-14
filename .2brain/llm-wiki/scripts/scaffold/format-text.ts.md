---
source: scripts/scaffold/format-text.ts
source_sha256: bb373360ebb6fab8a32c93ecaa898ec63d23525020bda4b879a370da3a3bf539
context_sha256: 706ff93b8ca36e08dc04caf0efaae000bc19b0006eb312e369f20e9883940aae
generated_at: 2026-12-14T07:23:44.666959+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/scaffold/format-text.ts

## Purpose
Provides the text-formatting step for scaffolding scripts, placed behind a seam. The real implementation uses Prettier, while a unit test can pass an identity formatter instead. Prettier cannot load under Jest because its dynamic imports need a Node flag that Jest does not set.

## Key elements
- `FormatText`: the type `(root, file, content) => Promise<string>`. It turns raw text into what `prettier:check` accepts for `file`.
- `formatWithRepoConfig`: the real `FormatText` implementation.
  - It first calls `getFileInfo` with `<root>/.prettierignore`. If the file is ignored, it returns the content unchanged.
  - Otherwise it calls Prettier's `format` with the options from `resolveConfig(file, { editorconfig: true })` plus `filepath: file`. `filepath` selects the parser (ts, yaml, md) and `file` selects the config.

## Relationships
The neighbor files are the likely consumers of this seam. Only the following is visible from this file itself:
- `tests/unit/scripts/scaffold/apply.test.ts` is the unit test the seam exists for. It passes an identity formatter in place of `formatWithRepoConfig`.
- `scripts/scaffold/apply.ts`, `scaffold-module.ts` and `scenario-registry.ts`, together with the generator scripts in `scripts/contracts/` and `scripts/docs/`, are graph neighbors. This file doesn't import any of them, so the actual call sites are not shown here.

## Notes
- `editorconfig: true` is set explicitly because the Prettier API, unlike the CLI, does not read `.editorconfig` on its own.
- Honoring `.prettierignore` keeps a hand-formatted shared file that the repo excludes from being reflowed wholesale around a one-line edit.
- `file` must be an absolute path. `root` is the repo root, where `.prettierignore` sits.
