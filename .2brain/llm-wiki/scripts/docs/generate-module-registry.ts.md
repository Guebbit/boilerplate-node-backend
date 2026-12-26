---
source: scripts/docs/generate-module-registry.ts
source_sha256: a7c25b26090c4e041eb74add187ab654d44edf123edc1d646d4925c2ead9a455
context_sha256: 874fd645cb897f1bf849b05ec37d4426515be94b7779190d600628e076e70594
generated_at: 2026-12-24T23:21:17.792522+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/generate-module-registry.ts

## Purpose
A small `tsx` CLI entry point behind `npm run regenerate`. It produces the generated module registry file, `modules.generated.ts`, from the module folders on disk. With `--check`, it reports drift instead of writing.

## Key elements
- Single top-level call to `writeOrCheck(...)`. The file has no exported functions or classes.
  - Target path: `path.join(MODULES_ROOT, '..', <generated registry file>)`, the parent directory of `MODULES_ROOT`.
  - Content: `moduleRegistryFor(MODULES_ROOT)`.
  - Description string: `'the module folders'`.
  - Regenerate command string: `'npm run regenerate'`.

## Relationships
- `scripts/contracts/generated-file.ts` provides `writeOrCheck`. It handles writing the file or checking it for drift.
- `scripts/docs/module-registry.ts` provides `moduleRegistryFor`. It produces the generated file's content from the module root.
- `scripts/modules-on-disk.ts` provides `MODULES_ROOT`. This is the directory of module folders. The output file sits one level above it.

## Notes
- The `--check` flag is documented in the header comment. It is not parsed here, so presumably `writeOrCheck` handles it. This is not visible in this file.
- Don't edit the generated registry file by hand. Rerun `npm run regenerate` instead.
