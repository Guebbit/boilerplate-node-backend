---
source: scripts/docs/generate-module-registry.ts
source_sha256: a7c25b26090c4e041eb74add187ab654d44edf123edc1d646d4925c2ead9a455
context_sha256: 874fd645cb897f1bf849b05ec37d4426515be94b7779190d600628e076e70594
generated_at: 2026-12-24T23:32:17.272391+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/generate-module-registry.ts

## Purpose
A small `tsx` CLI entry point behind `npm run regenerate`. It writes a generated module registry file, `modules.generated.ts`, built from the module folders on disk. With `--check`, it reports drift instead of writing, so it can verify the generated file is up to date.

## Key elements
- **Top-level call to `writeOrCheck(...)`**: the file's only logic. It has no exports or functions of its own.
  - Target path: `path.join(MODULES_ROOT, '..', 'modules.generated.ts')`. This is a sibling of the modules root directory (one level up from `MODULES_ROOT`).
  - Content: `moduleRegistryFor(MODULES_ROOT)`.
  - Description label: `'the module folders'`.
  - Regenerate command shown to users: `'npm run regenerate'`.

## Relationships
- **`scripts/contracts/generated-file.ts`**: provides `writeOrCheck`, which does the writing or drift checking. The `--check` handling is presumably there, since this file does not parse arguments itself.
- **`scripts/docs/module-registry.ts`**: provides `moduleRegistryFor`, which produces the generated file's contents from the modules root.
- **`scripts/modules-on-disk.ts`**: provides `MODULES_ROOT`, the directory of module folders. It is used both as the scan input and to locate the output path.

## Notes
- The output location is derived from `MODULES_ROOT`, so moving the modules directory moves the generated file with it.
- Don't edit the generated file by hand. Rerun `npm run regenerate`, or use `--check` to detect drift.
