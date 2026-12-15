---
source: scripts/testing/measure-scaffold.ts
source_sha256: 762ae05fdff52cec452ea35928cd5d00f3e62c4745880a91b5ed5d7a60533a47
context_sha256: 32e35cb601dd4b93e730c0e937d416ceca8ea69d7779ed4bf4a002276cff1873
generated_at: 2026-12-14T10:16:11.913293+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/measure-scaffold.ts

## Purpose
Backs `npm run measure:scaffold`. It checks whether a freshly scaffolded module passes the repo's own gate. It copies the checkout to a scratch directory, runs the module scaffolder there, then runs the commands a developer would run next and reports PASS/FAIL for each. It is report-only and takes minutes, so it is not in the commit gate. Run it after changing `scripts/scaffold/` or a shared file the scaffolder touches (the roles YAML, the conformance fixture).

## Key elements
- `SCRATCH`: `scaffold-measure` under the OS temp directory. The copy has to live outside the source tree because `fs.cpSync` refuses a destination inside its own source.
- `PROBE` (`measure-probes`) and `QUIET` (`quiet-things`): the two modules scaffolded. The first has a hyphenated plural to exercise every casing. The second uses other switches so the `--no-audit` templates compile too.
- `FOLDERS`: the `src/modules/<name>` paths of both modules, used by checks that name paths.
- `Check`: interface with `label`, `command`, `args` and optional `expectFailure`. When `expectFailure` is true, a non-zero exit counts as passing.
- `CHECKS`: the ordered list of steps:
  - Scaffold `PROBE`.
  - Scaffold `QUIET` with `--no-audit --tier shop --entity QuietThing`.
  - `ts-check`.
  - ESLint with `--max-warnings 0` on the module folders and `tests/cross-cutting`.
  - Prettier `--check` on the folders and the two `docs/modules/*.md` files.
  - Jest on the module folders.
  - The module graph generator's `--check` mode.
  - `test:cross-cutting`.
  - `docs:build`.
  - A repeat scaffold of `PROBE` with `--no-regenerate`, which must be refused (`expectFailure`).
- `run(check)`: logs the label, runs the command in `SCRATCH` via `runIn`, and returns whether the result matched the expected outcome.
- Top-level flow: assemble the scratch copy, run all checks, print a summary with one `PASS`/`FAIL` line per check and a verdict, then set `process.exitCode` to 0 or 1.

## Relationships
- `scripts/testing/scratch-copy.ts`: supplies `assembleScratchCopy(REPO_ROOT, SCRATCH)`, which builds the copy, and `runIn(SCRATCH, command, args)`, which runs each check there.
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT`, the checkout that gets copied.

## Notes
- All checks run in the scratch copy, never in the real checkout.
- Every check runs even if an earlier one fails. The results are collected first and summarized afterwards.
- It uses `process.exitCode` rather than `process.exit()` so pending output can flush.
- The exit code is non-zero when any check fails. The code comments say CI runs this report-only, not as a gate.
- Unit tests under `tests/unit/scripts/scaffold/` cover the pure half of the scaffolder. This script covers what only a whole checkout can show.
- Besides the neighbors above, the checks invoke the scaffold script, the module graph generator and several npm scripts as child processes inside the scratch copy.
