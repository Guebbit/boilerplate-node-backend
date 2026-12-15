---
source: scripts/audit/code-shape/scripts/generate-shallow-candidates.ts
source_sha256: d9b559b9dafcb76de2c2bbccae0b9813cf31db2c00aa9abecbf07858328a1f8d
context_sha256: d86066d1569fb789289fadfc934ca4c3f7d6a8a70b8ff31de5add3c8e1abf7fe
generated_at: 2026-12-14T09:56:17.439760+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/code-shape/scripts/generate-shallow-candidates.ts

## Purpose
A CLI entry script (`npm run audit:shallow -- --out <dir> [path...]`) that builds a TypeScript program for the whole repo, runs `findShallowCandidates` over a chosen scope, and writes the result to `<out>/shallow.json` in the audit's report folder. It is kept separate from `./shallow-candidates.ts` so that module's unit test can import the counting logic without triggering this script's side effects.

## Key elements
- `DEFAULT_SCOPE`: `['src', 'scripts', 'scenarios', 'tests/support']`, used when no path arguments are given.
- `--out` parsing: reads the value after `--out` from `process.argv`. If the flag is missing or has no value, the script throws a usage error.
- `scopeArguments`: the remaining CLI arguments (with `--out <dir>` removed), treated as repo-relative path prefixes.
- `OUTPUT`: `<REPO_ROOT>/<out>/shallow.json`.
- TypeScript program setup: reads `tsconfig.json` via `ts.readConfigFile`, expands it with `ts.parseJsonConfigFileContent`, and creates one program (`program`) with `ts.createProgram` so the checker can resolve every import.
- `report`: the result of `findShallowCandidates(program, REPO_ROOT, scope)`.
- Output: creates the output directory if needed, writes `{ scope, ...report }` as pretty-printed JSON, and logs the count for each list (`smallAndRare`, `passThroughs`, `optionalNeverPassed`, `lazyFiles`) plus the relative output path.

## Relationships
- `scripts/audit/code-shape/scripts/shallow-candidates.ts`: provides `findShallowCandidates`, which does the actual analysis. This script only supplies the program, root, and scope, then serializes the result.
- `scripts/modules-on-disk.ts`: provides `REPO_ROOT`, used to locate the TypeScript config file, resolve the output path, and make the logged path relative.

## Notes
- All work runs at module top level, so importing this file executes the audit.
- Per the file's comments, the audit writes only to the `--out` report folder (`scripts/audit/RULES.md` rules 1 and 4).
- The output directory is resolved against `REPO_ROOT`, so a relative `--out` is relative to the repo root, not the current working directory.
- A value-less `--out` (the last argument) throws the usage error. A `--out` followed by another flag would instead use that flag as the directory name.
