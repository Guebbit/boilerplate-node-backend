---
source: tests/unit/scripts/mutation/check-baseline.test.ts
generated_at: 2026-12-14T09:28:39.077662+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/check-baseline.test.ts

## Purpose
Tests the `new file` message of the mutation baseline check script. The tests check that a plain check run does not claim to have recorded a file that is missing from the baseline. Only `--update` should claim that and actually write the file. The tests run the real CLI end to end in a scratch directory, so the repo is never modified.

## Key elements
- `root`: the repo root, resolved four levels up from `__dirname`. It locates the script under test and the repo's own `tsx` binary.
- `scratch` and `afterEach`: track every temp directory created and delete them after each test.
- `runCheck(...flags)`: the test helper.
  - It creates a temp directory in the OS temp dir.
  - It writes a mutation report under `tmp/reports/mutation/` in which two files (`src/old.ts` and `src/fresh.ts`) each have one `Killed` mutant.
  - It writes a baseline JSON file in the temp directory that records only `src/old.ts` at 100.
  - It spawns `tsx` on the check-baseline script with that directory as `cwd`, passing the given flags.
  - It returns the combined stdout and stderr as `output`, plus the baseline file contents read back afterwards as `baseline`.
- `describe('check-baseline new-file line')` has two cases:
  - **Plain check:** the output must not contain `new file recorded`, and the baseline must not contain `src/fresh.ts`.
  - **`--update`:** the output must contain `new file recorded: src/fresh.ts`, and the baseline must contain `src/fresh.ts`.

## Relationships
It has no graph neighbors. It spawns the `check-baseline` script in the repo's `scripts/mutation` directory as a child process through `tsx` rather than importing it.

## Notes
- The script reads and writes paths relative to the working directory (the report under `tmp/reports/mutation/` and the baseline file). That is why the tests set `cwd` to a temp directory.
- The file names `src/old.ts` and `src/fresh.ts` exist only inside the scratch fixtures.
- The assertions are substring checks on the output and the baseline file, not parsed JSON.
- `describe`, `it`, `expect` and `afterEach` are used without imports, so they come from the test runner's globals.
