---
source: tests/unit/scripts/mutation/check-baseline.test.ts
source_sha256: b760804278b30a03614d77c08beac2fde842a5e9cbca23b522fceffccded2040
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:43:59.316114+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/check-baseline.test.ts

## Purpose
Tests the `new file` message printed by the `check-baseline` script (`scripts/mutation/check-baseline.ts`). A plain check must not claim it recorded a file that is missing from the baseline, and it must not write that file to the baseline. Only `--update` may claim the recording and actually write it. The tests run the real CLI as a subprocess in a temporary directory, so the repo is never modified.

## Key elements
- `root`: the repo root, resolved four levels up from `__dirname`. The script under test and the repo's installed `tsx` executable are found from here.
- `scratch` / `afterEach`: track every temp directory created and delete them after each test.
- `runCheck(...flags)`: the test helper. It does the following:
  - Creates a temp directory under `os.tmpdir()`.
  - Writes a mutation report at `tmp/reports/mutation/mutation.json` inside that directory. The report has two entries, `src/old.ts` and `src/fresh.ts`, each with one `Killed` mutant.
  - Writes a baseline file, `mutation-baseline.json`, in that directory. It records only `src/old.ts` at 100.
  - Runs `tsx` on the check-baseline script with the given flags and that directory as `cwd`.
  - Returns `{ output, baseline }`: stdout and stderr combined, plus the baseline file contents after the run.
- Test `does not claim a recording on a plain check, and writes nothing`: runs with no flags. It expects the output not to contain `new file recorded` and the baseline not to contain `src/fresh.ts`.
- Test `claims the recording under --update, and the file is in the baseline`: runs with `--update`. It expects the output to contain `new file recorded: src/fresh.ts` and the baseline to contain `src/fresh.ts`.

## Relationships
No graph neighbors. The test does not import the script. It spawns it as a subprocess, together with the repo's `tsx`.

## Notes
- The script reads and writes paths relative to the working directory. That is why each test needs its own `cwd`.
- The report and baseline paths and the file names (`src/old.ts`, `src/fresh.ts`) exist only inside the scratch directories created by the test.
- The tests assert on the output text and baseline contents. They do not check the exit code.
- The tests need `tsx` to be installed in the repo's dependencies. They use the Jest/Vitest-style globals `describe`, `it`, `expect` and `afterEach` without importing them.
