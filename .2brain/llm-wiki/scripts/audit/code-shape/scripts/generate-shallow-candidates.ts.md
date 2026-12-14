---
source: scripts/audit/code-shape/scripts/generate-shallow-candidates.ts
source_sha256: d9b559b9dafcb76de2c2bbccae0b9813cf31db2c00aa9abecbf07858328a1f8d
context_sha256: d86066d1569fb789289fadfc934ca4c3f7d6a8a70b8ff31de5add3c8e1abf7fe
generated_at: 2026-12-14T07:07:03.503818+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/code-shape/scripts/generate-shallow-candidates.ts

## Purpose
A CLI entry script (`tsx`) that runs the `code-shape` audit's shallow-candidate analysis over the repo's TypeScript project and writes the result as a JSON report into `<out>`, the run's report folder. It is run through `npm run audit:shallow -- --out <dir> [path...]`. It is kept separate from the file that holds the counting logic so that logic can be unit-tested without triggering this script's side effects.

## Key elements
- `DEFAULT_SCOPE`: `['src', 'scripts', 'scenarios', 'tests/support']`, scanned when no path arguments are given.
- `outDirectory`: parsed from `--out <dir>`. The script throws a usage error if `--out` is missing.
- `scopeArguments`: the remaining command-line arguments once `--out` and its value are removed. They are repo-relative path prefixes.
- `OUTPUT`: the report file path inside `outDirectory`, resolved against `REPO_ROOT`.
- TypeScript program setup: reads the repo's TypeScript config from `REPO_ROOT`, parses it with `ts.parseJsonConfigFileContent`, and builds one program (`program`) for the whole project so the checker can resolve every import.
- `report`: the result of `findShallowCandidates(program, REPO_ROOT, scope)`.
- Output: creates the output directory if needed and writes `{ scope, ...report }` as pretty-printed JSON. It then logs the count in each list (`smallAndRare`, `passThroughs`, `optionalNeverPassed`, `lazyFiles`) and the output path relative to the repo root.

## Relationships
- `scripts/audit/code-shape/scripts/shallow-candidates.ts`: supplies `findShallowCandidates`, which does the analysis. This script only handles the CLI, program creation, and file output.
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT`, used to locate the TypeScript config, resolve the output path, and compute the relative path in the log line.

## Notes
- All work happens at module top level, so importing this file runs it.
- The audit writes only to the `--out` folder (per `scripts/audit/RULES.md` rules 1 and 4, as cited in the comments).
- `--out` is looked up with `process.argv.indexOf`, so it can appear anywhere in the argument list.
