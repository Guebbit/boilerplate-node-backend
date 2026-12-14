---
source: scripts/docs/generate-module-registry.ts
generated_at: 2026-12-14T07:17:17.408570+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/generate-module-registry.ts

## Purpose
Executable script (`#!/usr/bin/env tsx`) behind `npm run regenerate`. It writes a generated module registry file (named `modules.generated.ts`, per the header comment), derived from the module folders on disk. With `--check`, it reports drift instead of writing.

## Key elements
- **Single top-level call to `writeOrCheck(...)`**: the file exports nothing and has no functions of its own. The call is made with:
  - Target path: `path.join(MODULES_ROOT, '..', 'modules.generated.ts')`, i.e. a `modules.generated.ts` file one directory above `MODULES_ROOT`.
  - Content: `moduleRegistryFor(MODULES_ROOT)`.
  - Description string: `'the module folders'`.
  - Regenerate command string: `'npm run regenerate'`.

## Relationships
- `scripts/contracts/generated-file.ts`: provides `writeOrCheck`, which handles writing the file or checking for drift.
- `scripts/docs/module-registry.ts`: provides `moduleRegistryFor`, which produces the generated file's contents from a modules root.
- `scripts/modules-on-disk.ts`: provides `MODULES_ROOT`, the modules directory. It is used both as the input to `moduleRegistryFor` and to locate the output file.

## Notes
- The `--check` flag is documented in the header comment. This file does not parse it, so presumably `writeOrCheck` handles it. That is not visible here.
- The last two arguments (`'the module folders'`, `'npm run regenerate'`) are presumably used in drift messages. That is inferred from their form, not shown in this file.
