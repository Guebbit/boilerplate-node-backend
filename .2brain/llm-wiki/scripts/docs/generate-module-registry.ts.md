---
source: scripts/docs/generate-module-registry.ts
generated_at: 2026-12-19T06:04:57.653651+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/generate-module-registry.ts

## Purpose
A small CLI entry script (run with `tsx`, invoked via `npm run regenerate`) that writes a generated module registry file, `modules.generated.ts`, built from the module folders. With `--check`, it reports drift instead of writing.

## Key elements
- **Top-level `writeOrCheck(...)` call**: the file's only logic. It has no exports.
  - Target path: `path.join(MODULES_ROOT, '..', 'modules.generated.ts')`, i.e. a `modules.generated.ts` file in the parent directory of `MODULES_ROOT`.
  - Content: `moduleRegistryFor(MODULES_ROOT)`.
  - Description label: `'the module folders'`.
  - Regenerate command: `'npm run regenerate'`.

## Relationships
- **`scripts/docs/module-registry.ts`**: supplies `moduleRegistryFor`, which produces the generated file's contents from the module root.
- **`scripts/modules-on-disk.ts`**: supplies `MODULES_ROOT`. This is both the scan root and the anchor for the output path.
- **`scripts/contracts/generated-file.ts`**: supplies `writeOrCheck`. It does the writing, or the drift check when `--check` is passed.

## Notes
- The script only wires the pieces together. Generation logic lives in `module-registry.ts`, and write/check behavior lives in `generated-file.ts`.
- The file's code doesn't parse `--check`. The header comment says `--check` is supported, so presumably `writeOrCheck` handles it.
- The output file is generated, so it shouldn't be edited by hand.
