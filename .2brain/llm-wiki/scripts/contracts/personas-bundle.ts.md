---
source: scripts/contracts/personas-bundle.ts
source_sha256: 2cb55994cd9f0da3a2ea9cfec4c8b0d37e446c6f47b8b5a4f0f64a56e3d85670
context_sha256: 0e0ff0cc33ba64b41992c15e0617163c531051c7eaf43415ac335c8bf194e3e6
generated_at: 2026-12-19T04:29:19.736276+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/personas-bundle.ts

## Purpose
A `tsx` script, run via `npm run regenerate`, that builds the demo-persona files from a root YAML file plus one fragment per module. It writes `shared/scenarios/personas.generated.yaml` and a generated TypeScript names file located at `PERSONA_NAMES_FILE`. With `--check`, it asserts that both files are not stale instead of writing them.

## Key elements
- `asList(name, entries)` formats an exported `as const` string list the way Prettier would. It uses one line if that fits in 100 columns (or the list is empty), and one name per line otherwise.
- Top-level `assemblePersonas({ rootFile, modulesRoot })` call. The root file is `shared/scenarios/personas.root.yaml` and the modules directory is `MODULES_ROOT`. It returns `text` (the merged YAML), `names` (all account names in order) and `moduleNames` (the accounts a module brought).
- First `writeOrCheck` call writes the merged YAML to `shared/scenarios/personas.generated.yaml`.
- Second `writeOrCheck` call writes the TypeScript file at `PERSONA_NAMES_FILE`. That file has a `@module` header marking it GENERATED, plus two exports:
  - `PERSONA_NAMES`: every demo account, in seeding order.
  - `MODULE_PERSONA_NAMES`: the accounts a module declares, in file order. These are the ones the root file does not list.

## Relationships
- `scripts/contracts/personas-assembly.ts` supplies `assemblePersonas` and the `PERSONA_NAMES_FILE` path.
- `scripts/contracts/generated-file.ts` supplies `writeOrCheck`, which handles both writing and `--check` staleness detection. Both calls pass `'its fragments'` and `'npm run regenerate'` as the source and regenerate-command arguments.
- `scripts/modules-on-disk.ts` supplies `REPO_ROOT` and `MODULES_ROOT`.

## Notes
- `PERSONA_NAMES` is both a type and a list, so it cannot be read at run time. This is why it is emitted as code from the same assembly.
- All work happens at module top level, so importing the file runs the generation.
