---
source: tests/unit/scripts/mutation/check-baseline.test.ts
generated_at: 2026-12-14T14:14:05.583578+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/check-baseline.test.ts

## Purpose
Tests the new-file output of the `check-baseline` CLI script. The tests check that a plain check does not claim to have recorded a file that is missing from the baseline, and that `--update` does record it. The tests run the real CLI as a subprocess in a scratch directory, so the repo is never modified.

## Key elements
- `root`: the repo root, resolved four levels up from `__dirname`. It locates the script under test and the repo's own `tsx` binary.
- `scratch` / `afterEach`: tracks the temp directories that were created and removes them after each case.
- `runCheck(...flags)`: the test helper.
  - It creates a temp directory under the OS tmpdir.
  - It writes a mutation report under `tmp/reports/mutation/` in that directory, with two fully killed files: `src/old.ts` and `src/fresh.ts`.
  - It writes a baseline JSON file in the scratch directory that records only `src/old.ts` at 100.
  - It runs the `check-baseline` script through `tsx` with that directory as `cwd`, passing the flags.
  - It returns the combined stdout and stderr as `output`, plus the baseline file contents read back afterwards as `baseline`.
- `describe('check-baseline new-file line')` contains two cases:
  - A plain check: the output must not contain `new file recorded`, and the baseline must not contain `src/fresh.ts`.
  - `--update`: the output must contain `new file recorded: src/fresh.ts`, and the baseline must contain `src/fresh.ts`.

## Relationships
The test has no graph neighbors and imports only Node built-ins. It exercises the `check-baseline` script by spawning it as a separate process. The script reads and writes its report and baseline files relative to the working directory, which is why the tests can redirect it to a scratch directory.

## Notes
- The tests spawn a real process, so they are slower than pure unit tests. They need the repo's `tsx` binary to be installed.
- The assertions are substring checks on combined stdout and stderr, so they are sensitive to the exact `new file recorded` wording.
- `describe`, `it`, `expect` and `afterEach` are not imported, so they come from the test runner's globals.
