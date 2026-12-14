---
source: scripts/testing/measure-scaffold.ts
source_sha256: 762ae05fdff52cec452ea35928cd5d00f3e62c4745880a91b5ed5d7a60533a47
context_sha256: 32e35cb601dd4b93e730c0e937d416ceca8ea69d7779ed4bf4a002276cff1873
generated_at: 2026-12-14T07:26:29.268749+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/measure-scaffold.ts

## Purpose
Implements `npm run measure:scaffold`, a report-only check of whether a freshly scaffolded module passes the repo's own gate. It copies the checkout to a scratch directory, scaffolds two modules there, runs the checks a developer would run next, and prints a PASS/FAIL summary. It takes minutes, so it is not part of the commit gate. Run it after changing `scripts/scaffold/` or shared files the scaffolder touches (the roles YAML, the conformance fixture). It covers what the scaffolder's unit tests can't: compiling, linting, the generated module's own tests, cross-cutting rules, and the docs build.

## Key elements
- `SCRATCH`: `<os tmpdir>/scaffold-measure`. It sits outside the repo because `fs.cpSync` refuses a destination inside its own source.
- `PROBE` (`measure-probes`): the main scaffolded module. Its hyphenated plural exercises every casing.
- `QUIET` (`quiet-things`): a second module scaffolded with `--no-audit --tier shop --entity QuietThing`, so the `--no-audit` templates are compiled too.
- `FOLDERS`: the `src/modules/<name>` paths of both modules, used by the checks that name paths.
- `Check` interface: `label`, `command`, `args`, and optional `expectFailure`. `expectFailure` is set when a non-zero exit is the passing answer.
- `CHECKS`: the ordered list of steps:
  1. scaffold both modules
  2. `ts-check`
  3. eslint with `--max-warnings 0` on the module folders and `tests/cross-cutting`
  4. prettier `--check` on the module folders and their `docs/modules/*.md`
  5. jest on the module folders
  6. module graph `--check`
  7. `test:cross-cutting`
  8. `docs:build`
  9. a repeat scaffold of `PROBE` with `--no-regenerate`, which must be refused
- `run(check)`: logs the label, runs the command in `SCRATCH` via `runIn`, and returns whether the outcome matches what was expected (`expectFailure` inverts the result).

The module body runs at import time: it assembles the scratch copy, runs every check, prints the summary, and sets the exit code.

## Relationships
- `./scratch-copy`: supplies `assembleScratchCopy(REPO_ROOT, SCRATCH)`, which builds the copy, and `runIn(SCRATCH, command, args)`, which runs each check there and reports success or failure.
- `../modules-on-disk`: supplies `REPO_ROOT`, the source checkout that gets copied.

## Notes
- Every check runs in the scratch copy, never in the real checkout.
- All checks run even if an earlier one fails. Results are collected and then summarized.
- It sets `process.exitCode` (1 on any failure) rather than calling `process.exit()`, so pending output can flush. CI runs it report-only, not as a gate.
- The checks also shell out to the scaffolder and module-graph scripts and to npm scripts inside the scratch copy. Those are runtime invocations, not imports.
