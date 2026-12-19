---
source: scripts/docs/generate-module-registry.ts
generated_at: 2026-12-19T04:30:14.494055+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/generate-module-registry.ts

## Purpose
CLI entry script (run via `tsx`, wired to `npm run regenerate`) that generates a `modules.generated.ts` file from the module folders on disk. With `--check`, it reports drift between the generated file and what is on disk instead of writing.

## Key elements
- **Top-level call to `writeOrCheck(...)`**: the script's only action. It has no exported functions or classes.
  - Target path: `path.join(MODULES_ROOT, '..', 'modules.generated.ts')`, i.e. the file sits next to the modules root directory.
  - Content: `moduleRegistryFor(MODULES_ROOT)`.
  - Label `'the module folders'` (the source of the content) and command hint `'npm run regenerate'` (the command to run to fix drift).

## Relationships
- `scripts/contracts/generated-file.ts`: provides `writeOrCheck`, which does the write-or-check-drift work. The `--check` handling is presumably inside it, since this script does not parse flags itself.
- `scripts/docs/module-registry.ts`: provides `moduleRegistryFor`, which produces the generated file's contents for a given modules root.
- `scripts/modules-on-disk.ts`: provides `MODULES_ROOT`, the directory of module folders. It is used both as the registry input and to locate the output path.

## Notes
- Never hand-edit the generated `modules.generated.ts`. Rerun `npm run regenerate`, or use `--check` to detect drift.
