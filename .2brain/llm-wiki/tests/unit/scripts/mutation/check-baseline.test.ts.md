---
source: tests/unit/scripts/mutation/check-baseline.test.ts
generated_at: 2026-12-19T04:49:03.879026+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/check-baseline.test.ts

## Purpose
Tests the `new-file` output line of the `check-baseline` script. A plain check must not claim it recorded a file missing from the baseline, while `--update` must claim it and actually record it. The test runs the real CLI in a scratch directory, so the repo is never modified.

## Key elements
- `root`: repo root, resolved four levels up from `__dirname`. It locates the script under test and the repo's own `tsx` binary.
- `scratch` and `afterEach`: track every temp directory and delete them after each case.
- `runCheck(...flags)`: the test helper. It does the following:
  - Creates a temp dir under the OS tmpdir, prefixed `mutation-check-`.
  - Writes a mutation report into the temp dir. The report contains two `Killed` files, `src/old.ts` and `src/fresh.ts`.
  - Writes a baseline file into the temp dir that records only `src/old.ts` at `100`.
  - Spawns `tsx` on the `check-baseline` script with the temp dir as `cwd`, passing the flags.
  - Returns the combined stdout and stderr as `output`, plus the baseline file contents re-read after the run as `baseline`.
- Test "does not claim a recording on a plain check, and writes nothing": with no flags, the output must not contain `new file recorded`, and the baseline must not contain `src/fresh.ts`.
- Test "claims the recording under --update, and the file is in the baseline": with `--update`, the output must contain `new file recorded: src/fresh.ts`, and the baseline must contain `src/fresh.ts`.

## Relationships
No graph neighbors are listed. The test exercises the `check-baseline` script as a subprocess rather than importing it. It depends on the script reading its report and baseline files relative to the working directory.

## Notes
- The tests rely on global `describe`, `it`, `expect` and `afterEach`, which are not imported.
- Failures of the spawned process are not checked directly. The tests assert only on the combined output and the baseline file contents.
