---
source: scripts/docs/generate-module-registry.ts
generated_at: 2026-12-14T10:06:56.300507+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/generate-module-registry.ts

## Purpose
Executable script (`#!/usr/bin/env tsx`) behind `npm run regenerate`. It writes a generated module registry file, derived from the module folders on disk, to the location named in its header comment. With `--check`, it reports drift instead of writing.

## Key elements
- **Single top-level call to `writeOrCheck`**, with four arguments:
  - Target path: a `.generated.ts` file named `modules.generated.ts`, placed one directory above `MODULES_ROOT` (`path.join(MODULES_ROOT, '..', ...)`).
  - Content: `moduleRegistryFor(MODULES_ROOT)`.
  - Source label: `'the module folders'`.
  - Regenerate command: `'npm run regenerate'`.
- The file has no exports or functions of its own. Importing it runs the generation.

## Relationships
- `scripts/contracts/generated-file.ts`: provides `writeOrCheck`, which does the write-or-drift-check work. The `--check` handling is presumably inside it, since this file does not parse flags itself.
- `scripts/docs/module-registry.ts`: provides `moduleRegistryFor`, which builds the generated file's content from a modules root.
- `scripts/modules-on-disk.ts`: provides `MODULES_ROOT`, the directory of module folders. It is used both as the input and to locate the output path.

## Notes
- The output file is generated. Edit the module folders and re-run `npm run regenerate` rather than editing it by hand.
- The last two arguments to `writeOrCheck` appear to be message text, naming the source and the command to run to fix drift. That is inferred from the values, not shown in this file.
