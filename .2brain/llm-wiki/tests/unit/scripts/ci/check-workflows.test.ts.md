---
source: tests/unit/scripts/ci/check-workflows.test.ts
source_sha256: d93fe5b222677ecd89db2675f13657cff6f76592b19692ebc7df9c1195d2145e
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-24T04:38:11.030228+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/ci/check-workflows.test.ts

## Purpose
Unit test for `scripts/ci/check-workflows.mts`, specifically its Dependabot rule. It runs the real script (the way `check:workflows` does) against a temporary scratch `.github` folder and checks the exit status and stderr. The rule it verifies: an entry that belongs to a `multi-ecosystem-group` must not set `commit-message`.

## Key elements
- `MISPLACED`: the expected error text, ``the docker entry sets `commit-message` ``.
- `COMMIT_MESSAGE`: a `commit-message` YAML block (`prefix: build`), indented for an update entry.
- `dependabot(extra)`: builds a `dependabot.yml` with an ungrouped `npm` entry (which sets `commit-message`) and a grouped `docker` entry (`multi-ecosystem-group: infrastructure`). `extra` is appended to the grouped entry.
- `write(file, content)`: writes a file into the scratch folder and creates parent directories as needed.
- `run()`: uses `spawnSync` to run the `tsx` binary (under `REPO_ROOT`'s `node_modules`) on `scripts/ci/check-workflows.mts` with the scratch `.github` folder as its argument, and returns the result with UTF-8 output.
- `beforeEach`: creates a temp dir (`check-workflows-` prefix under the OS temp dir) and seeds it with a minimal valid composite action (`actions/noop/action.yml`) and a minimal workflow (`workflows/noop.yml`). These keep the other checks quiet.
- `afterEach`: removes the temp dir.
- Test cases:
  - A grouped entry that sets `commit-message` fails. stderr contains `MISPLACED` and the status is 1.
  - When only the ungrouped entry sets it, the check passes. stderr is empty and the status is 0.

## Relationships
- `tests/support/paths.ts`: supplies `REPO_ROOT`, which this test uses to locate both the `tsx` binary and the script under test.

## Notes
- The test depends on `tsx` being installed under `REPO_ROOT`'s `node_modules`.
- The script under test is run as a subprocess, not imported.
- The scratch folder passed as the script's argument replaces the repo's real `.github`, so the test doesn't read the repo's actual workflow files.
- The tests use `describe`, `it`, `expect`, `beforeEach` and `afterEach` without importing them, so they must come from the test runner's globals.
