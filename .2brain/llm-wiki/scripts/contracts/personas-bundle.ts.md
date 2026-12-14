---
source: scripts/contracts/personas-bundle.ts
generated_at: 2026-12-14T07:14:20.466369+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/personas-bundle.ts

## Purpose
A `tsx` script, run via `npm run regenerate`, that builds two generated files from the root persona file plus one fragment per module: `shared/scenarios/personas.generated.yaml` and `scenarios/persona-names.generated.ts` (written beside it). The names file exists because `PERSONA_NAMES` is both a type and a list, so it can't be read at run time. It is written out as code, and `scenarios/personas-schema.ts` imports it. With `--check`, it asserts that both files are not stale instead of writing them.

## Key elements
- `asList(name, entries)` formats an exported `as const` string array the way Prettier would. It uses one line if the line is 100 columns or less (or the list is empty), and otherwise one entry per line.
- Top-level `assemblePersonas({ rootFile, modulesRoot })` call. `rootFile` is `shared/scenarios/personas.root.yaml`. It returns `text` (the merged YAML), `names` (all account names in order) and `moduleNames` (the accounts a module brought).
- First `writeOrCheck(...)` call writes or checks `shared/scenarios/personas.generated.yaml` with `text`.
- Second `writeOrCheck(...)` call writes or checks the file at `PERSONA_NAMES_FILE`. It contains a `@module` header marking the file as generated, plus two exports:
  - `PERSONA_NAMES` lists every demo account in seeding order.
  - `MODULE_PERSONA_NAMES` lists the module-declared accounts in file order. These are the ones the root file does not list.

## Relationships
- `./personas-assembly` provides `assemblePersonas` (the merge logic) and `PERSONA_NAMES_FILE` (the output path of the names file).
- `./generated-file` provides `writeOrCheck`. Both outputs go through it, with the hint `'its fragments'` and the command `'npm run regenerate'`.
- `../modules-on-disk` provides `REPO_ROOT` and `MODULES_ROOT`, which locate the root file, the module fragments and the output files.

## Notes
- The script has no exported API. It does all its work when it is run or imported.
- The generated `.ts` file says "do not edit it" and points back to `npm run regenerate`.
- The `--check` handling is not visible in this file. It is presumably implemented inside `writeOrCheck`.
