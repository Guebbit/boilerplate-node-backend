---
source: tests/unit/scripts/mutation/check-baseline.test.ts
generated_at: 2026-12-19T06:38:45.235262+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/check-baseline.test.ts

## Purpose
Tests the "new file" message of the mutation baseline check script. A plain check must not claim it recorded a file that is missing from the baseline, and it must not write that file to the baseline. Only `--update` may claim and perform the recording. The tests run the real CLI in a throwaway directory, so the repo is not modified.

## Key elements
- `root`: the repo root, resolved from `__dirname` four levels up. It locates the script under test and the repo's own `tsx` binary.
- `scratch` and `afterEach`: track the temp directories created per case and delete them after each test.
- `runCheck(...flags)`: the test helper.
  - Creates a temp directory (`mutation-check-*`).
  - Writes a mutation report at `tmp/reports/mutation/mutation.json` inside it. The report lists two files, each with one `Killed` mutant: one the baseline knows and one it does not.
  - Writes a `mutation-baseline.json` that records only the known file at 100.
  - Runs the check script through `tsx` with the temp directory as `cwd`.
  - Returns the combined stdout and stderr as `output`, plus the baseline file contents as `baseline`.
- Test "does not claim a recording on a plain check, and writes nothing": with no flags, the output must not contain `new file recorded`, and the baseline must not contain the unrecorded file's name.
- Test "claims the recording under --update, and the file is in the baseline": with `--update`, the output must contain `new file recorded:` followed by the unrecorded file's name, and the baseline must contain that name.

## Relationships
No dependency-graph neighbors. It runs the check script as a subprocess, not by import, using the repo's `tsx` binary. It uses the global `afterEach`, `describe`, `it` and `expect`, so the test runner must provide them.

## Notes
- The script reads and writes paths relative to the working directory, so the test sets `cwd` rather than mocking anything.
- The file names in the fixture report and baseline are placeholders inside the scratch directory, not files in the repo.
- The assertions only check output substrings and baseline contents. They do not check the exit code.
