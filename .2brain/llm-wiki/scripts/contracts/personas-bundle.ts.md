---
source: scripts/contracts/personas-bundle.ts
source_sha256: 2cb55994cd9f0da3a2ea9cfec4c8b0d37e446c6f47b8b5a4f0f64a56e3d85670
context_sha256: 0e0ff0cc33ba64b41992c15e0617163c531051c7eaf43415ac335c8bf194e3e6
generated_at: 2026-12-14T10:04:01.136281+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/personas-bundle.ts

## Purpose
A `tsx` script, run via `npm run regenerate`, that builds two generated artifacts from the root personas file plus per-module fragments: `shared/scenarios/personas.generated.yaml` and a generated persona-names TypeScript file (located at `PERSONA_NAMES_FILE`, written beside it under `scenarios/`). With `--check` it asserts that both files are up to date instead of writing them.

## Key elements
- `asList(name, entries)`: renders an exported `as const` string array as source text. It uses a single line if that fits in 100 columns, or if the list is empty. Otherwise it writes one name per line, matching Prettier's formatting.
- Top-level `assemblePersonas({ rootFile, modulesRoot })` call: reads `shared/scenarios/personas.root.yaml` and the modules under `MODULES_ROOT`. It returns `text` (the merged YAML), `names` (all account names in order), and `moduleNames` (the accounts a module declares).
- First `writeOrCheck` call: writes or checks `personas.generated.yaml` with `text`.
- Second `writeOrCheck` call: writes or checks the file at `PERSONA_NAMES_FILE`. It contains a "GENERATED, do not edit" header and two exports, `PERSONA_NAMES` (every demo account, in seeding order) and `MODULE_PERSONA_NAMES` (accounts declared by modules, in file order, i.e. those the root file does not list).

## Relationships
- `./personas-assembly`: provides `assemblePersonas` (the merge logic) and the `PERSONA_NAMES_FILE` path constant.
- `../modules-on-disk`: provides `REPO_ROOT` and `MODULES_ROOT`, used to locate the input and output files.
- `./generated-file`: provides `writeOrCheck`, which implements write-or-verify behavior. Its arguments are the path, the content, a description of the source (`'its fragments'`) and the regenerate command (`'npm run regenerate'`).

## Notes
- `PERSONA_NAMES` is both a type and a list, so it cannot be read at run time. It is emitted as code from the same assembly pass instead. The header comment says `scenarios/personas-schema.ts` imports it.
- The script runs its work at module top level, with no exported API. Importing it triggers the write or check.
- Both outputs come from a single `assemblePersonas` call, so the YAML and the names file cannot drift apart.
